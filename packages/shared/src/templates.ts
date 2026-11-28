import type { MissionTopic, PlayRoute, TemplateType } from './types.js';

export const PRESET_TOPICS: MissionTopic[] = [
  {
    id: 'personal-finance-503020',
    title: 'การเงินส่วนบุคคล 50/30/20: แบ่งเงินให้เหลือเก็บ',
    subtitle: 'สูตรรายจ่ายจำเป็น 50% ความสุข 30% และเงินออม 20% ที่ปรับใช้ได้จริงทุกวัย',
    category: 'การเงินและชีวิต',
    estimatedMin: 3,
    recommendedTemplates: ['visual', 'read', 'matching'],
    keywords: ['finance', 'money', '50/30/20', 'ออมเงิน', 'การเงิน', 'เงินเดือน', 'budget']
  },
  {
    id: 'sleep-quality-101',
    title: 'นอนหลับให้มีคุณภาพ: สูตรตื่นสดชื่นใน 3 นาที',
    subtitle: 'เข้าใจวงจรการนอน แสงสีฟ้า คาเฟอีน และนิสัยก่อนนอนที่ทำได้คืนนี้เลย',
    category: 'สุขภาพและร่างกาย',
    estimatedMin: 3,
    recommendedTemplates: ['visual', 'audio', 'matching'],
    keywords: ['sleep', 'นอน', 'หลับ', 'นอนไม่หลับ', 'พักผ่อน', 'สุขภาพการนอน', 'คาเฟอีน']
  },
  {
    id: 'active-listening',
    title: 'ศิลปะการฟังและสื่อสาร: คุยยังไงให้คนอยากเปิดใจ',
    subtitle: 'ทวนความเข้าใจ ตั้งคำถามปลายเปิด และฟังโดยไม่ด่วนตัดสินใน 3 นาที',
    category: 'การสื่อสารและความสัมพันธ์',
    estimatedMin: 3,
    recommendedTemplates: ['matching', 'audio', 'read'],
    keywords: ['listen', 'สื่อสาร', 'การฟัง', 'คุย', 'ความสัมพันธ์', 'active listening', 'เข้าใจกัน']
  },
  {
    id: 'focus-pomodoro',
    title: 'เทคนิคโฟกัสและจำแม่น: สูตร 25 นาทีไม่วอกแวก',
    subtitle: 'ใช้ Pomodoro + การทวนความจำแบบ Active Recall ให้ทำเสร็จไวโดยไม่ล้า',
    category: 'การเรียนรู้และเวลา',
    estimatedMin: 3,
    recommendedTemplates: ['read', 'matching', 'visual'],
    keywords: ['pomodoro', 'โฟกัส', 'สมาธิ', 'จำแม่น', 'อ่านหนังสือ', 'บริหารเวลา', 'active recall']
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
