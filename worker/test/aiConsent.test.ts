import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../src/app.js';
import { LocalJsonStorageAdapter } from '../src/db.js';

const TOPIC = 'วิธีดูแลกระบองเพชรในห้องแอร์';
const SUMMARY = 'จะรดน้ำกระบองเพชรสองสัปดาห์ครั้งและวางไว้ริมหน้าต่างที่มีแดด';

function setup() {
  const storage = new LocalJsonStorageAdapter(':memory:');
  const outside: string[] = [];
  const app = createApp({
    storage,
    env: { GROQ_API_KEY: 'test', GEMINI_API_KEY: 'test' },
    rateLimitMax: 1000,
    fetchImpl: async (input) => {
      outside.push(String(input));
      return new Response('{}', { status: 500 });
    }
  });
  const post = async (path: string, body: unknown) => {
    const res = await app.request(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    assert.equal(res.status, 200, path);
    return (await res.json()) as Record<string, any>;
  };
  const line = (userId: string, event: Record<string, unknown>) =>
    post('/api/webhook', { events: [{ replyToken: 'tok', source: { userId }, ...event }] });
  return {
    storage,
    outside,
    post,
    tap: (u: string, data: string) => line(u, { type: 'postback', postback: { data } }),
    say: (u: string, text: string) => line(u, { type: 'message', message: { type: 'text', text } })
  };
}

for (const [label, userHash, consentAi] of [
  ['declined', 'u_demo_ai_no', false],
  ['no profile', 'u_demo_ai_none', undefined],
  ['agreed', 'u_demo_ai_yes', true]
] as const) {
  test(`web: topic, plan and summary reach AI only with consent (${label})`, async () => {
    const { storage, outside, post } = setup();
    if (consentAi !== undefined) {
      await storage.upsertUser({ userHash, varkMode: 'R', consentCore: true, consentAi });
    }
    const steps: Array<[string, () => Promise<Record<string, any>>]> = [
      ['lesson', () => post('/api/mission/generate', { userHash, customTopic: TOPIC })],
      ['plan', () => post('/api/roadmap/generate', { userHash, topicTitle: TOPIC })],
      ['summary', () => post('/api/proof/submit', { userHash, missionId: 'm', topicTitle: TOPIC, summaryText: SUMMARY })]
    ];
    for (const [name, run] of steps) {
      outside.length = 0;
      const result = await run();
      assert.equal(outside.length > 0, consentAi === true, `${name}: ${outside.join(' ')}`);
      // The learner still gets a lesson, a plan and a pass.
      if (name === 'lesson') assert.equal(result.source, 'fallback_cache');
      if (name === 'plan') assert.ok(result.roadmap.steps.length >= 3);
      if (name === 'summary') assert.equal(result.passed, true);
    }
  });
}

test('LINE: AI is off until the learner agrees, and can be turned off again', async () => {
  const { storage, outside, tap, say } = setup();
  const user = 'u_demo_line_ai';
  await tap(user, 'action=pdpa_accept');
  const asked = await tap(user, 'action=skip_vark_quiz');
  assert.ok(JSON.stringify(asked.lineReplies).includes('action=set_ai&on=1'));
  assert.equal((await storage.getUser(user))?.consentAi, false);

  // Typing a topic instead of answering still teaches, without AI.
  await say(user, TOPIC);
  await say(user, SUMMARY);
  assert.deepEqual(outside, []);
  assert.equal((await storage.listProofsByUser(user)).length, 1);

  await tap(user, 'action=set_ai&on=1');
  await say(user, TOPIC);
  assert.ok(outside.length > 0);

  // Retaking the quiz keeps the answer.
  await tap(user, 'action=quiz&q=3&ans=K');
  assert.equal((await storage.getUser(user))?.consentAi, true);

  await tap(user, 'action=set_ai&on=0');
  assert.equal((await storage.getUser(user))?.streakCount, 1);
  outside.length = 0;
  await say(user, TOPIC);
  await say(user, SUMMARY);
  await tap(user, 'action=next_level');
  assert.deepEqual(outside, []);
});
