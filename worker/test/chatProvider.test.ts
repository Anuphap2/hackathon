import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveChatProvider } from '../src/agents/chatProvider.js';
import { auditProofSubmissionAsync } from '../src/agents/proofAuditor.js';

test('Chat provider: OpenRouter key wins over Groq; Groq still works alone; none -> null', () => {
  const both = resolveChatProvider({ OPENROUTER_API_KEY: 'or-key', GROQ_API_KEY: 'groq-key' });
  assert.equal(both?.name, 'openrouter');
  assert.equal(both?.url, 'https://openrouter.ai/api/v1/chat/completions');
  assert.equal(both?.model, 'nvidia/nemotron-3-ultra-550b-a55b:free', 'OpenRouter defaults to a free model');

  const free = resolveChatProvider({ OPENROUTER_API_KEY: 'or-key', OPENROUTER_MODEL: 'openai/gpt-oss-20b:free' });
  assert.equal(free?.model, 'openai/gpt-oss-20b:free');

  const paid = resolveChatProvider({ OPENROUTER_API_KEY: 'or-key', OPENROUTER_MODEL: 'nvidia/nemotron-3-ultra-550b-a55b' });
  assert.equal(paid?.model, 'nvidia/nemotron-3-ultra-550b-a55b:free', 'paid slug is replaced by the free model');

  const allowed = resolveChatProvider({ OPENROUTER_API_KEY: 'or-key', OPENROUTER_MODEL: 'openai/gpt-oss-20b', OPENROUTER_ALLOW_PAID: 'true' });
  assert.equal(allowed?.model, 'openai/gpt-oss-20b');

  const groq = resolveChatProvider({ GROQ_API_KEY: 'groq-key' });
  assert.equal(groq?.name, 'groq');
  assert.equal(groq?.url, 'https://api.groq.com/openai/v1/chat/completions');

  assert.equal(resolveChatProvider({}), null);
});

test('Agent 3 with OPENROUTER_API_KEY: calls OpenRouter with bearer + attribution headers, PII still redacted', async () => {
  const calls: Array<{ url: string; headers: Record<string, string>; body: string }> = [];
  const mockFetch: typeof fetch = async (input, init) => {
    calls.push({
      url: String(input),
      headers: (init?.headers ?? {}) as Record<string, string>,
      body: String(init?.body ?? '')
    });
    return new Response(
      JSON.stringify({ choices: [{ message: { content: 'สรุปได้ตรงประเด็นดีมาก ลองเพิ่มตัวอย่างจริงอีกหนึ่งข้อนะ' } }] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const artifact = await auditProofSubmissionAsync(
    {
      userHash: 'u_demo_or',
      missionId: 'm_or_1',
      topicTitle: 'AI Prompting 101',
      templateType: 'read',
      varkMode: 'R',
      summaryText: 'prompt ที่ดีต้องบอกบทบาท บริบท งาน และรูปแบบ โทร 0812345678'
    },
    {
      env: { OPENROUTER_API_KEY: 'test-or-key', GROQ_API_KEY: 'unused' },
      fetchImpl: mockFetch
    }
  );

  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://openrouter.ai/api/v1/chat/completions');
  assert.equal(calls[0].headers.Authorization, 'Bearer test-or-key');
  assert.equal(calls[0].headers['X-Title'], '1st-ep');
  assert.ok(calls[0].headers['HTTP-Referer']);
  assert.ok(calls[0].body.includes('"model":"nvidia/nemotron-3-ultra-550b-a55b:free"'));
  assert.ok(!calls[0].body.includes('0812345678'), 'raw phone must never reach OpenRouter');
  assert.ok(artifact.auditorFeedback.includes('สรุปได้ตรงประเด็นดีมาก'));
});
