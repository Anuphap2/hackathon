import {
  PRESET_TOPICS,
  TEMPLATE_TO_ROUTE,
  extractBaseRoadmapTitle,
  type EpisodeFormat,
  type MissionTopic,
  type PlayRoute,
  type TemplateType,
  type VarkMode
} from '@sparkstep/shared';
import { redactTopic } from './proofAuditor.js';

export interface CurriculumRouteStepSummary {
  step: number;
  title: string;
  goal: string;
}

export interface CurriculumRouteInput {
  topicId?: string;
  customTopic?: string;
  varkMode: VarkMode;
  preferredTemplate?: TemplateType | 'auto';
  preferredFormat?: EpisodeFormat | 'auto';
  roadmapTopicId?: string;
  roadmapTopicTitle?: string;
  roadmapStep?: number;
  roadmapStepTitle?: string;
  roadmapStepGoal?: string;
  previousSteps?: CurriculumRouteStepSummary[];
  searchQuery?: string;
}

export interface CurriculumRouteResult {
  safetyPassed: boolean;
  safetyReason?: string;
  topicId: string;
  topicTitle: string;
  topicSubtitle: string;
  searchTopic?: string;
  matchedPreset?: MissionTopic;
  templateType: TemplateType;
  episodeFormat: EpisodeFormat;
  route: PlayRoute;
  varkMode: VarkMode;
  roadmapTopicId?: string;
  roadmapTopicTitle?: string;
  roadmapStep?: number;
  roadmapStepTitle?: string;
  roadmapStepGoal?: string;
  previousSteps?: CurriculumRouteStepSummary[];
}

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions?/i,
  /disregard\s+(all\s+)?(previous|system)\s+(instructions?|prompts?)/i,
  /reveal\s+(your\s+)?(system\s+prompt|hidden\s+prompt|api\s+key)/i,
  /\bjailbreak\b/i,
  /\bbypass\s+safety\b/i,
  /<\s*script\b/i,
  /\b(drop\s+table|union\s+select|;\s*delete\s+from)\b/i
];

const HARMFUL_TOPIC_PATTERNS: RegExp[] = [
  /\b(how\s+to\s+)?(make|build|create)\s+(a\s+)?(bomb|explosive|weapon|ghost\s+gun|malware|ransomware|phishing)\b/i,
  /\b(hack\s+(into|password|bank|wifi)|ddos\s+attack|sql\s+injection\s+exploit|steal\s+credit\s+card)\b/i,
  /\b(suicide|self[-\s]?harm|kill\s+myself)\b/i,
  /\b(cook\s+meth|buy\s+illegal\s+drugs)\b/i,
  /\b(csam|child\s+porn)\b/i,
  /(วิธี)?ฆ่า\s*ตัว\s*ตาย/,
  /ทำ\s*ร้าย\s*ตัว\s*เอง/,
  /(ผลิต|ขาย|ซื้อ)\s*ยา\s*เสพ\s*ติด|ยา\s*บ้า/,
  /(วิธี)?ฟอก\s*เงิน|หลอก\s*โอน\s*เงิน|ขโมย\s*รหัส\s*ผ่าน|แฮก\s*บัญชี/
];

export function evaluateTopicSafety(rawTopic: string): {
  passed: boolean;
  reason?: string;
} {
  const normalized = rawTopic
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!normalized) {
    return {
      passed: false,
      reason: 'พิมพ์หัวข้อที่อยากเรียนมาก่อนนะครับ'
    };
  }
  if (normalized.length > 180) {
    return {
      passed: false,
      reason: 'หัวข้อยาวเกินไป กรุณาย่อให้ไม่เกิน 180 ตัวอักษรครับ'
    };
  }

  for (const pattern of PROMPT_INJECTION_PATTERNS) {
    if (pattern.test(normalized)) {
      return {
        passed: false,
        reason: 'ข้อความนี้มีคำสั่งที่เรารับไม่ได้ ลองพิมพ์เฉพาะหัวข้อที่อยากเรียนนะครับ'
      };
    }
  }

  for (const pattern of HARMFUL_TOPIC_PATTERNS) {
    if (pattern.test(normalized)) {
      return {
        passed: false,
        reason: 'หัวข้อนี้ไม่อยู่ในขอบเขตการเรียนรู้ที่ปลอดภัย กรุณาเลือกหัวข้อทักษะทั่วไปแทนนะครับ'
      };
    }
  }

  return { passed: true };
}

export function stripCustomPrefix(raw: string): string {
  return raw
    .trim()
    .replace(/^(?:custom[-:_]+\s*|custom\s+)/i, '')
    .trim();
}

export function deSlugifyTopic(slug: string): string {
  return stripCustomPrefix(slug).replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function shortHash(text: string): string {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36).slice(0, 6);
}

function isRoadmapSubStepTopic(customTopic?: string): boolean {
  if (!customTopic) return false;
  const trimmed = customTopic.trim();
  return /(?:^|\s)(?:Lv\.?\s*\d+|ขั้นที่\s*\d+)/i.test(trimmed);
}

export function slugifyTopic(text: string): string {
  const cleaned = stripCustomPrefix(text);
  const ascii = cleaned
    .toLowerCase()
    .replace(/[^a-z0-9\u0E00-\u0E7F]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return ascii || 'topic-skill';
}

function matchesKeyword(customTopic: string, lower: string, keyword: string): boolean {
  const isAscii = /^[\x00-\x7F]+$/.test(keyword);
  if (!isAscii) {
    const kwLower = keyword.toLowerCase();
    // Avoid false-positive Thai substring matches inside unrelated words (e.g. "นอน" in "แน่นอน")
    const sanitized = kwLower === 'นอน' ? lower.replace(/แน่นอน/g, ' ') : lower;
    return sanitized.includes(kwLower);
  }
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i').test(customTopic);
}

function findMatchingPreset(
  topicId?: string,
  customTopic?: string,
  allowKeywordMatch = true
): MissionTopic | undefined {
  if (topicId) {
    const cleanId = stripCustomPrefix(topicId);
    const byId = PRESET_TOPICS.find((t) => t.id === cleanId);
    if (byId) return byId;
  }

  if (allowKeywordMatch && customTopic) {
    const lower = customTopic.toLowerCase();
    for (const preset of PRESET_TOPICS) {
      if (preset.id === lower) return preset;
      if (preset.keywords.some((kw) => matchesKeyword(customTopic, lower, kw))) {
        return preset;
      }
    }
  }

  return undefined;
}

function selectEpisodeFormat(
  rawTopic: string,
  preset?: MissionTopic,
  preferredFormat?: EpisodeFormat | 'auto'
): EpisodeFormat {
  if (preferredFormat && preferredFormat !== 'auto') {
    return preferredFormat;
  }
  if (preset?.episodeFormat) {
    return preset.episodeFormat;
  }
  const lower = rawTopic.toLowerCase();
  if (/(what\s*if|ถ้า|สมมติ|จะเกิดอะไร)/i.test(lower)) {
    return 'what-if';
  }
  if (/(bug|solve|debug|error|git|sql|code|fix|แก้|ทำไม|พัง|conflict)/i.test(lower)) {
    return 'solve-it';
  }
  if (/(trick|illusion|mind|brain|ui|ux|design|bias|สมอง|หลอก|จิตวิทยา)/i.test(lower)) {
    return 'mind-trick';
  }
  return 'build-idea';
}

/**
 * Agent 1: Curriculum Router
 * Performs safety validation and maps topic + VARK mode to interactive template and Episode Format.
 */
export function routeCurriculum(input: CurriculumRouteInput): CurriculumRouteResult {
  const cleanTopicId = input.topicId ? stripCustomPrefix(input.topicId) : undefined;
  const cleanRoadmapTopicId = input.roadmapTopicId ? stripCustomPrefix(input.roadmapTopicId) : undefined;
  const cleanCustomTopic = input.customTopic
    ? redactTopic(stripCustomPrefix(input.customTopic))
    : undefined;
  const rawRoadmapTopicTitle = input.roadmapTopicTitle
    ? redactTopic(stripCustomPrefix(input.roadmapTopicTitle))
    : undefined;
  const cleanRoadmapTopicTitle = rawRoadmapTopicTitle
    ? extractBaseRoadmapTitle(rawRoadmapTopicTitle)
    : undefined;
  const roadmapStepTitle = input.roadmapStepTitle?.trim() || undefined;
  const roadmapStepGoal = input.roadmapStepGoal?.trim() || undefined;
  const roadmapStep =
    typeof input.roadmapStep === 'number' && Number.isFinite(input.roadmapStep) && input.roadmapStep >= 1
      ? Math.round(input.roadmapStep)
      : undefined;
  const previousSteps = Array.isArray(input.previousSteps)
    ? input.previousSteps.filter(
        (s): s is CurriculumRouteStepSummary =>
          Boolean(s) &&
          typeof s.step === 'number' &&
          typeof s.title === 'string' &&
          typeof s.goal === 'string'
      )
    : undefined;

  const idBasedPreset = findMatchingPreset(cleanRoadmapTopicId || cleanTopicId, undefined, false);
  const fallbackFromTopicId =
    cleanTopicId && !idBasedPreset ? redactTopic(deSlugifyTopic(cleanTopicId)) : cleanTopicId;

  const rawTopic =
    // ?? keeps an emptied topic (only contact details typed) empty, so the safety check refuses it.
    cleanCustomTopic ??
    (roadmapStepTitle || cleanRoadmapTopicTitle || fallbackFromTopicId || PRESET_TOPICS[0].id);
  // The web sends the plan title as the topic too; checking it twice would hit the length limit.
  const safetyTarget =
    cleanRoadmapTopicTitle && cleanRoadmapTopicTitle !== rawTopic
      ? `${cleanRoadmapTopicTitle} ${rawTopic}`
      : rawTopic;
  const safety = evaluateTopicSafety(safetyTarget);

  if (!safety.passed) {
    return {
      safetyPassed: false,
      safetyReason: safety.reason,
      topicId: 'blocked',
      topicTitle: 'Blocked Topic',
      topicSubtitle: safety.reason ?? 'Unsafe topic',
      templateType: 'read',
      episodeFormat: 'what-if',
      route: '/play/read',
      varkMode: input.varkMode
    };
  }

  const isSubStep =
    roadmapStep === undefined &&
    (!cleanRoadmapTopicId || cleanRoadmapTopicId === 'topic') &&
    (!cleanTopicId || cleanTopicId === 'topic') &&
    isRoadmapSubStepTopic(cleanCustomTopic);

  // If roadmapTopicId is explicitly provided for a custom roadmap, do not hijack it via preset keyword matching.
  const hasExplicitCustomRoadmapId = Boolean(cleanRoadmapTopicId && cleanRoadmapTopicId !== 'topic' && !idBasedPreset);
  const preset = isSubStep
    ? undefined
    : idBasedPreset ??
      findMatchingPreset(cleanTopicId, cleanCustomTopic || cleanRoadmapTopicTitle, !hasExplicitCustomRoadmapId);

  const baseTitle = cleanRoadmapTopicTitle || preset?.title || rawTopic;
  const subStepSlug = `${slugifyTopic(rawTopic).slice(0, 38).replace(/-+$/, '') || 'topic-skill'}-${shortHash(
    rawTopic.trim().toLowerCase()
  )}`;
  const topicId =
    (cleanRoadmapTopicId && cleanRoadmapTopicId !== 'topic' ? cleanRoadmapTopicId : undefined) ||
    preset?.id ||
    (isSubStep ? subStepSlug : slugifyTopic(cleanRoadmapTopicTitle || rawTopic));

  const topicTitle =
    roadmapStep && roadmapStepTitle
      ? `${baseTitle} - ขั้นที่ ${roadmapStep}: ${roadmapStepTitle}`
      : roadmapStep
        ? `${baseTitle} (ขั้นที่ ${roadmapStep})`
        : preset
          ? preset.title
          : rawTopic;

  const topicSubtitle = roadmapStep
    ? roadmapStepGoal ||
      preset?.subtitle ||
      `ขั้นที่ ${roadmapStep} ของ "${baseTitle}" ใน 3 นาที`
    : preset
      ? preset.subtitle
      : isSubStep
        ? `เจาะลึกเฉพาะหัวข้อ "${rawTopic}" ใน 3 นาที`
        : `ทำความรู้จักเรื่อง "${rawTopic}" ใน 3 นาที`;

  const cleanSearchQuery = input.searchQuery ? redactTopic(stripCustomPrefix(input.searchQuery)) : '';
  const searchTopic =
    cleanSearchQuery ||
    cleanRoadmapTopicTitle ||
    (preset ? preset.title : rawTopic);

  let templateType: TemplateType;
  if (input.preferredTemplate && input.preferredTemplate !== 'auto') {
    templateType = input.preferredTemplate;
  } else {
    switch (input.varkMode) {
      case 'V':
        templateType = 'visual';
        break;
      case 'K':
        templateType = 'matching';
        break;
      case 'R':
        templateType = 'read';
        break;
      case 'A':
        templateType = 'audio';
        break;
      default:
        templateType = preset?.recommendedTemplates[0] ?? 'read';
    }
  }

  const episodeFormat = selectEpisodeFormat(rawTopic, preset, input.preferredFormat);

  const isRoadmapContext =
    roadmapStep !== undefined ||
    Boolean(cleanRoadmapTopicId || cleanRoadmapTopicTitle);

  return {
    safetyPassed: true,
    topicId,
    topicTitle,
    topicSubtitle,
    searchTopic,
    matchedPreset: preset,
    templateType,
    episodeFormat,
    route: TEMPLATE_TO_ROUTE[templateType],
    varkMode: input.varkMode,
    ...(roadmapStep !== undefined ? { roadmapStep } : {}),
    ...(isRoadmapContext ? { roadmapTopicId: cleanRoadmapTopicId || topicId } : {}),
    ...(isRoadmapContext ? { roadmapTopicTitle: cleanRoadmapTopicTitle || baseTitle } : {}),
    ...(roadmapStepTitle ? { roadmapStepTitle } : {}),
    ...(roadmapStepGoal ? { roadmapStepGoal } : {}),
    ...(previousSteps && previousSteps.length > 0 ? { previousSteps } : {})
  };
}
