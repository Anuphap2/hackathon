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
    id: 'ai-prompting',
    title: 'AI Prompting 101: สูตรสั่ง AI ให้แม่นในครั้งเดียว',
    subtitle: 'Role + Context + Task + Format เพื่อลดการแก้คำตอบซ้ำ',
    category: 'AI & Productivity',
    estimatedMin: 3,
    recommendedTemplates: ['matching', 'read', 'visual'],
    keywords: ['ai', 'prompt', 'chatgpt', 'gemini', 'เขียนพรอมต์', 'สั่งเอไอ'],
    episodeFormat: 'build-idea',
    hookQuestion: 'ทำไมสั่ง AI ด้วยประโยคยาวกว่าเดิมไม่กี่คำ ถึงเปลี่ยนคำตอบธรรมดาให้ใช้ได้จริงในรอบเดียว?'
  },
  {
    id: 'personal-finance-503020',
    title: 'Personal Finance 50/30/20: แบ่งเงินเดือนให้เหลือเก็บ',
    subtitle: 'สูตร Need 50% / Want 30% / Savings 20% ที่ปรับตามรายได้จริงได้',
    category: 'Money & Life',
    estimatedMin: 3,
    recommendedTemplates: ['visual', 'read', 'matching'],
    keywords: ['finance', 'money', '50/30/20', 'ออมเงิน', 'การเงิน', 'เงินเดือน', 'budget'],
    episodeFormat: 'what-if',
    hookQuestion: 'จะเกิดอะไรขึ้นถ้าวันเงินเดือนออก คุณแยกเงินเก็บออกก่อนใช้แค่ 20% แทนการรอเหลือปลายเดือน?'
  },
  {
    id: 'git-branching',
    title: 'Git Branching & PR Flow: แยกโค้ดทำงานแบบไม่พัง',
    subtitle: 'เข้าใจ main, feature branch, commit และ Pull Request ใน 3 นาที',
    category: 'Software Craft',
    estimatedMin: 3,
    recommendedTemplates: ['matching', 'visual', 'read'],
    keywords: ['git', 'branch', 'github', 'pr', 'commit', 'merge', 'โค้ด'],
    episodeFormat: 'solve-it',
    hookQuestion: 'ทำไม Git ถึงย้อนเวลากลับไปก่อนโค้ดพังได้ — แล้วถ้า 2 คนแก้ไฟล์เดียวกันพร้อมกันล่ะ?'
  },
  {
    id: 'ui-visual-hierarchy',
    title: 'UI Visual Hierarchy: จัดลำดับสายตาให้หน้าจออ่านง่าย',
    subtitle: 'ใช้ Size, Contrast และ Whitespace นำสายตาผู้ใช้สู่ปุ่มสำคัญ',
    category: 'Design & UX',
    estimatedMin: 3,
    recommendedTemplates: ['visual', 'matching', 'read'],
    keywords: ['ui', 'ux', 'design', 'hierarchy', 'contrast', 'ออกแบบ', 'หน้าจอ'],
    episodeFormat: 'mind-trick',
    hookQuestion: 'ทำไมหน้าจอที่วางปุ่มขนาดเท่ากันหมด ถึงหลอกให้สมองคุณหาปุ่มสำคัญไม่เจอใน 3 วิ?'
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
