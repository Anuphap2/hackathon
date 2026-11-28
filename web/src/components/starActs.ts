// Shared (server + client safe) mascot mood/act definitions.
export type StarMood = 'idle' | 'celebrate' | 'thinking' | 'encourage' | 'sleepy';
export type StarAct = 1 | 2 | 3;

/**
 * Every mood has 3 acts (see globals.css):
 *   idle:      1 breathe + glance, 2 wave hello, 3 side-to-side hops
 *   celebrate: 1 big jump, 2 spin, 3 fist pumps
 *   thinking:  1 tap chin, 2 look up + scratch head, 3 pace left/right
 *   encourage: 1 tilt head + nod, 2 thumbs up, 3 "su su" fists (wrong answer, errors)
 *   sleepy:    1 yawn + rub eye, 2 doze off, 3 wake up + wave (streak lost, empty states)
 * Acts switch at a loop boundary of #character-root after LOOPS_PER_ACT loops,
 * so the hand-off is seamless (every act starts and ends on the mood's base pose).
 */
export const STAR_ACT_NAMES: Record<StarMood, [string, string, string]> = {
  idle: ['หายใจ + มองรอบๆ', 'โบกมือทักทาย', 'กระโดดซ้าย-ขวา'],
  celebrate: ['กระโดดสุดตัว', 'หมุนตัว', 'ชูกำปั้น'],
  thinking: ['แตะคาง', 'มองขึ้น + เกาหัว', 'เดินไปมา'],
  encourage: ['เอียงหัว + พยักหน้า', 'ชูนิ้วโป้ง', 'กำมือสู้ๆ'],
  sleepy: ['หาว + ขยี้ตา', 'สัปหงก', 'สะดุ้งตื่น + โบกมือ'],
};
