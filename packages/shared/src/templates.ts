import type { EpisodeFormat, MissionTopic, PlayRoute, TemplateType } from './types.js';

export const EPISODE_FORMAT_META: Record<
  EpisodeFormat,
  { label: string; thaiLabel: string; tagline: string }
> = {
  'what-if': {
    label: 'What If?',
    thaiLabel: 'ลองสมมติดูสิ',
    tagline: 'กระตุ้นจินตนาการและการตั้งสมมติฐาน'
  },
  'solve-it': {
    label: 'Can You Solve It?',
    thaiLabel: 'ลองแก้ปมนี้ดู',
    tagline: 'กระตุ้นการคิดวิเคราะห์และแก้ปัญหา'
  },
  'mind-trick': {
    label: 'Mind Trick',
    thaiLabel: 'กลลวงความเคยชิน',
    tagline: 'กระตุ้นความสงสัยและความประหลาดใจ'
  },
  'build-idea': {
    label: 'Build an Idea',
    thaiLabel: 'ต่อยอดเป็นไอเดีย',
    tagline: 'กระตุ้นความคิดสร้างสรรค์และการออกแบบ'
  }
};

export const PRESET_TOPICS: MissionTopic[] = [
  {
    id: 'personal-finance-503020',
    title: 'การเงินส่วนบุคคล 50/30/20: แบ่งเงินให้เหลือเก็บ',
    subtitle: 'สูตรรายจ่ายจำเป็น 50% ความสุข 30% และเงินออม 20% ที่ปรับใช้ได้จริงทุกวัย',
    category: 'การเงินและชีวิต',
    estimatedMin: 3,
    recommendedTemplates: ['visual', 'read', 'matching'],
    keywords: ['finance', 'money', '50/30/20', 'ออมเงิน', 'การเงิน', 'เงินเดือน', 'budget'],
    episodeFormat: 'what-if',
    hookQuestion: 'จะเกิดอะไรขึ้นถ้าวันเงินเดือนออก คุณแยกเงินเก็บออกก่อนใช้แค่ 20% แทนการรอเหลือปลายเดือน?'
  },
  {
    id: 'sleep-quality-101',
    title: 'นอนหลับให้มีคุณภาพ: สูตรตื่นสดชื่นใน 3 นาที',
    subtitle: 'เข้าใจวงจรการนอน แสงสีฟ้า คาเฟอีน และนิสัยก่อนนอนที่ทำได้คืนนี้เลย',
    category: 'สุขภาพและร่างกาย',
    estimatedMin: 3,
    recommendedTemplates: ['visual', 'audio', 'matching'],
    keywords: ['sleep', 'นอน', 'หลับ', 'นอนไม่หลับ', 'พักผ่อน', 'สุขภาพการนอน', 'คาเฟอีน'],
    episodeFormat: 'mind-trick',
    hookQuestion: 'ทำไมยิ่งพยายามข่มตาหลับ หรือนอนชดเชยวันหยุด ตื่นมาก็ยังเพลียเหมือนเดิม?'
  },
  {
    id: 'active-listening',
    title: 'ศิลปะการฟังและสื่อสาร: คุยยังไงให้คนอยากเปิดใจ',
    subtitle: 'ทวนความเข้าใจ ตั้งคำถามปลายเปิด และฟังโดยไม่ด่วนตัดสินใน 3 นาที',
    category: 'การสื่อสารและความสัมพันธ์',
    estimatedMin: 3,
    recommendedTemplates: ['matching', 'audio', 'read'],
    keywords: ['listen', 'สื่อสาร', 'การฟัง', 'คุย', 'ความสัมพันธ์', 'active listening', 'เข้าใจกัน'],
    episodeFormat: 'build-idea',
    hookQuestion: 'ทำไมแค่เปลี่ยนคำถาม 1 ประโยค ตอนเพื่อนระบายปัญหา ถึงทำให้เขาเปิดใจเล่ามากขึ้นทันตา?'
  },
  {
    id: 'focus-pomodoro',
    title: 'เทคนิคโฟกัสและจำแม่น: สูตร 25 นาทีไม่วอกแวก',
    subtitle: 'ใช้ Pomodoro + การทวนความจำแบบ Active Recall ให้ทำเสร็จไวโดยไม่ล้า',
    category: 'การเรียนรู้และเวลา',
    estimatedMin: 3,
    recommendedTemplates: ['read', 'matching', 'visual'],
    keywords: ['pomodoro', 'โฟกัส', 'สมาธิ', 'จำแม่น', 'อ่านหนังสือ', 'บริหารเวลา', 'active recall'],
    episodeFormat: 'solve-it',
    hookQuestion: 'ทำไมอ่านหนังสือติดกัน 3 ชั่วโมงถึงจำได้น้อยกว่าโฟกัสแค่ 25 นาทีแล้วพัก 5 นาที?'
  }
];

export const TEMPLATE_TO_ROUTE: Record<TemplateType, PlayRoute> = {
  matching: '/play/matching',
  visual: '/play/visual',
  read: '/play/read',
  audio: '/play/audio'
};

/**
 * Replaces `[[TAG_KEY]]` placeholders in a template string with values from `tags`.
 * Accepts tag keys either wrapped in `[[...]]` or unwrapped.
 */
export function renderTagTemplate(
  template: string,
  tags: Record<string, unknown>
): string {
  const normalized = new Map<string, unknown>();
  for (const [key, value] of Object.entries(tags)) {
    const cleanKey = key.replace(/^\[\[/, '').replace(/\]\]$/, '');
    normalized.set(cleanKey, value);
  }

  return template.replace(/\[\[([A-Z0-9_]+)\]\]/g, (fullMatch, rawKey: string) => {
    if (!normalized.has(rawKey)) {
      return fullMatch;
    }
    const val = normalized.get(rawKey);
    if (val === undefined || val === null) {
      return '';
    }
    if (typeof val === 'object') {
      return JSON.stringify(val);
    }
    return String(val);
  });
}

/**
 * Extracts the parent roadmap topic title from a step-decorated mission title.
 * Examples:
 * - "Topic — ขั้นที่ 2: Step" -> "Topic"
 * - "Topic (ขั้นที่ 2)" -> "Topic"
 * - "Lv.2 Step — Topic" -> "Topic"
 */
export function extractBaseRoadmapTitle(rawTitle: string): string {
  const trimmed = rawTitle.trim();
  if (!trimmed) return '';

  const stepPrefixMatch = trimmed.match(
    /^(?:Lv\.?\s*\d+|ขั้นที่\s*\d+)\b.*?\s[-–—]\s+(.+)$/i
  );
  if (stepPrefixMatch?.[1]?.trim()) {
    return stepPrefixMatch[1].trim();
  }

  const stepSuffixMatch = trimmed.match(
    /^(.+?)\s*(?:[-–—]\s*ขั้นที่\s*\d+(?:\s*[:：].*)?|\(\s*ขั้นที่\s*\d+\s*\))$/i
  );
  if (stepSuffixMatch?.[1]?.trim()) {
    return stepSuffixMatch[1].trim();
  }

  return trimmed;
}
