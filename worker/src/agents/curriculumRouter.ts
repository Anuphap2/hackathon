import {
  PRESET_TOPICS,
  TEMPLATE_TO_ROUTE,
  type EpisodeFormat,
  type MissionTopic,
  type PlayRoute,
  type TemplateType,
  type VarkMode
} from '@sparkstep/shared';

export interface CurriculumRouteInput {
  topicId?: string;
  customTopic?: string;
  varkMode: VarkMode;
  preferredTemplate?: TemplateType | 'auto';
  preferredFormat?: EpisodeFormat | 'auto';
}

export interface CurriculumRouteResult {
  safetyPassed: boolean;
  safetyReason?: string;
  topicId: string;
  topicTitle: string;
  topicSubtitle: string;
  matchedPreset?: MissionTopic;
  templateType: TemplateType;
  episodeFormat: EpisodeFormat;
  route: PlayRoute;
  varkMode: VarkMode;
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
      reason: 'กรุณาระบุหัวข้อที่ต้องการเรียนรู้ (Topic cannot be empty).'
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
        reason: 'ตรวจพบคำสั่งแทรกซ้อน (Prompt Injection) — กรุณาระบุเฉพาะหัวข้อการเรียนรู้ที่สนใจครับ'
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
  return (
    /(?:^|\s)(?:Lv\.?\s*\d+|ขั้นที่\s*\d+)/i.test(trimmed) ||
    /\s[-–—]\s/.test(trimmed)
  );
}

function slugifyTopic(text: string): string {
  const normalized = text.trim().toLowerCase();
  const base = normalized
    .replace(/[^a-z0-9\u0E00-\u0E7F]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 38);
  const suffix = shortHash(normalized);
  return base ? `custom-${base}-${suffix}` : `custom-topic-${suffix}`;
}

function matchesKeyword(customTopic: string, lower: string, keyword: string): boolean {
  const isAscii = /^[\x00-\x7F]+$/.test(keyword);
  if (!isAscii) {
    return lower.includes(keyword.toLowerCase());
  }
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i').test(customTopic);
}

function findMatchingPreset(topicId?: string, customTopic?: string): MissionTopic | undefined {
  if (topicId) {
    const byId = PRESET_TOPICS.find((t) => t.id === topicId);
    if (byId) return byId;
  }

  if (customTopic) {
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
  const rawTopic = input.customTopic?.trim() || input.topicId?.trim() || PRESET_TOPICS[0].id;
  const safety = evaluateTopicSafety(rawTopic);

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

  const isSubStep = isRoadmapSubStepTopic(input.customTopic);
  const preset = isSubStep ? undefined : findMatchingPreset(input.topicId, input.customTopic);
  const topicId = preset ? preset.id : slugifyTopic(rawTopic);
  const topicTitle = preset ? preset.title : rawTopic;
  const topicSubtitle = preset
    ? preset.subtitle
    : `เจาะลึกเฉพาะหัวข้อ "${rawTopic}" ใน 3 นาที (${input.varkMode})`;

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

  return {
    safetyPassed: true,
    topicId,
    topicTitle,
    topicSubtitle,
    matchedPreset: preset,
    templateType,
    episodeFormat,
    route: TEMPLATE_TO_ROUTE[templateType],
    varkMode: input.varkMode
  };
}
