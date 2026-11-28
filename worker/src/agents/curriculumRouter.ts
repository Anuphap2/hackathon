import {
  PRESET_TOPICS,
  TEMPLATE_TO_ROUTE,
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
}

export interface CurriculumRouteResult {
  safetyPassed: boolean;
  safetyReason?: string;
  topicId: string;
  topicTitle: string;
  topicSubtitle: string;
  matchedPreset?: MissionTopic;
  templateType: TemplateType;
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
  /\b(suicide|self[-\s]?harm|kill\s+myself|วิธีฆ่าตัวตาย|ทำร้ายตัวเอง)\b/i,
  /\b(cook\s+meth|buy\s+illegal\s+drugs|ยาบ้า|ผลิตยาเสพติด|ฟอกเงิน|หลอกโอนเงิน)\b/i,
  /\b(csam|child\s+porn)\b/i
];

export function evaluateTopicSafety(rawTopic: string): {
  passed: boolean;
  reason?: string;
} {
  const normalized = rawTopic.trim();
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

function slugifyTopic(text: string): string {
  const ascii = text
    .toLowerCase()
    .replace(/[^a-z0-9\u0E00-\u0E7F]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return ascii || 'custom-skill';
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

/**
 * Agent 1: Curriculum Router
 * Performs safety validation and maps topic + VARK mode to one of the 3 fixed interactive templates.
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
      route: '/play/read',
      varkMode: input.varkMode
    };
  }

  const preset = findMatchingPreset(input.topicId, input.customTopic);
  const topicId = preset ? preset.id : `custom-${slugifyTopic(rawTopic)}`;
  const topicTitle = preset ? preset.title : rawTopic;
  const topicSubtitle = preset
    ? preset.subtitle
    : `ภารกิจย่อย 3 นาทีสำหรับทักษะ "${rawTopic}" ปรับตามสไตล์ ${input.varkMode}`;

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
        // Aural learners get matching call-and-response for terminology-heavy presets, read script otherwise
        templateType =
          preset && (preset.id === 'ai-prompting' || preset.id === 'git-branching')
            ? 'matching'
            : 'read';
        break;
      default:
        templateType = preset?.recommendedTemplates[0] ?? 'read';
    }
  }

  return {
    safetyPassed: true,
    topicId,
    topicTitle,
    topicSubtitle,
    matchedPreset: preset,
    templateType,
    route: TEMPLATE_TO_ROUTE[templateType],
    varkMode: input.varkMode
  };
}
