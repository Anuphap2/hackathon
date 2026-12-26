// Shared (server + client safe) mascot mood/act definitions.
export type StarMood = 'idle' | 'celebrate' | 'thinking' | 'encourage' | 'sleepy' | 'listening';
export type StarAct = 1 | 2 | 3;

/**
 * Every mood has 3 acts, except listening with 1 (see starMotion.ts):
 *   idle:      1 breathe + glance, 2 wave hello, 3 side-to-side hops
 *   celebrate: 1 big jump, 2 flip, 3 fist pumps
 *   thinking:  1 tap chin, 2 look up + tap chin, 3 pace left/right
 *   encourage: 1 tilt head + nod, 2 thumbs up, 3 "su su" fists (wrong answer, errors)
 *   sleepy:    1 yawn + rub eye, 2 doze off, 3 wake up + wave (streak lost, empty states)
 *   listening: 1 headphones on, eyes closed, sway (audio lesson)
 * An act starts and ends on the mood's resting pose. A tap plays another one at random.
 */
export const STAR_ACT_NAMES: Record<StarMood, string[]> = {
  idle: ['หายใจ + มองรอบๆ', 'โบกมือทักทาย', 'กระโดดซ้าย-ขวา'],
  celebrate: ['กระโดดสุดตัว', 'ตีลังกา', 'ชูกำปั้น'],
  thinking: ['แตะคาง', 'มองขึ้น + เคาะคาง', 'เดินไปมา'],
  encourage: ['เอียงหัว + พยักหน้า', 'ชูนิ้วโป้ง', 'กำมือสู้ๆ'],
  sleepy: ['หาว + ขยี้ตา', 'สัปหงก', 'สะดุ้งตื่น + โบกมือ'],
  listening: ['ใส่หูฟัง + โยกหัว'],
};
