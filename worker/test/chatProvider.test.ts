import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveChatProvider } from '../src/agents/chatProvider.js';
import { routeCurriculum } from '../src/agents/curriculumRouter.js';
import { auditProofSubmissionAsync } from '../src/agents/proofAuditor.js';
import { fillMissionTags } from '../src/agents/tagFiller.js';

test('Chat provider: OpenRouter key wins over Groq; Groq still works alone; none -> null', () => {
  const both = resolveChatProvider({ OPENROUTER_API_KEY: 'or-key', GROQ_API_KEY: 'groq-key' });
  assert.equal(both?.name, 'openrouter');
  assert.equal(both?.url, 'https://openrouter.ai/api/v1/chat/completions');
  assert.equal(both?.model, 'meta/muse-spark-1.3-contributor', 'OpenRouter defaults to Muse Spark');

  const free = resolveChatProvider({ OPENROUTER_API_KEY: 'or-key', OPENROUTER_MODEL: 'openai/gpt-oss-20b:free' });
  assert.equal(free?.model, 'openai/gpt-oss-20b:free');

  const freeGuarded = resolveChatProvider({
    OPENROUTER_API_KEY: 'or-key',
    OPENROUTER_MODEL: 'meta/muse-spark-1.3-contributor',
    OPENROUTER_ALLOW_PAID: 'false'
  });
  assert.equal(
    freeGuarded?.model,
    'nvidia/nemotron-3.5-super-vl:free',
    'paid slug is replaced by free model when OPENROUTER_ALLOW_PAID=false'
  );

  const explicitPaid = resolveChatProvider({ OPENROUTER_API_KEY: 'or-key', OPENROUTER_MODEL: 'openai/gpt-oss-20b' });
  assert.equal(explicitPaid?.model, 'openai/gpt-oss-20b');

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
  assert.ok(calls[0].body.includes('"model":"meta/muse-spark-1.3-contributor"'));
  assert.ok(!calls[0].body.includes('0812345678'), 'raw phone must never reach OpenRouter');
  assert.ok(artifact.auditorFeedback.includes('สรุปได้ตรงประเด็นดีมาก'));
});

test('Agent 2 with OpenRouter: missing/partial template tags are backfilled and keep openrouter: label', async () => {
  // Visual missing [[VISUAL_PRESET]], Matching missing id & pair 4, Audio missing [[CHEAT_SHEET]]
  const responses: Record<string, Record<string, unknown>> = {
    visual: {
      '[[TOPIC_TITLE]]': 'Visual Test Title',
      '[[TOPIC_SUBTITLE]]': 'Visual subtitle',
      '[[QUIZ_PROMPT]]': 'Visual quiz?',
      '[[CHARACTER_CHEER]]': 'Visual cheer!'
    },
    matching: {
      '[[TOPIC_TITLE]]': 'Matching Test Title',
      '[[TOPIC_SUBTITLE]]': 'Matching subtitle',
      '[[MATCH_PAIR_1]]': { term: 'Term 1', meaning: 'Meaning 1' },
      '[[MATCH_PAIR_2]]': { term: 'Term 2', meaning: 'Meaning 2' },
      '[[QUIZ_PROMPT]]': 'Matching quiz?',
      '[[CHARACTER_CHEER]]': 'Matching cheer!'
    },
    audio: {
      '[[TOPIC_TITLE]]': 'Audio Test Title',
      '[[TOPIC_SUBTITLE]]': 'Audio subtitle',
      '[[AUDIO_SCRIPT]]': {
        intro: 'สวัสดีครับ',
        segments: [
          { speaker: 'เพื่อนคู่เรียน', text: 'วันนี้อยากรู้เรื่องการนอนครับ', keyWord: 'การนอน' },
          { speaker: 'ผู้เชี่ยวชาญ', text: 'เริ่มจากวางมือถือก่อนนอน 30 นาทีครับ', keyWord: 'วางมือถือ' }
        ],
        outro: 'ลองทำคืนนี้นะครับ'
      },
      '[[QUIZ_PROMPT]]': 'Audio quiz?',
      '[[CHARACTER_CHEER]]': 'Audio cheer!'
    }
  };

  for (const mode of ['V', 'K', 'A'] as const) {
    const route = routeCurriculum({ topicId: 'personal-finance-503020', varkMode: mode });
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes('openrouter.ai')) {
        return new Response(
          JSON.stringify({ choices: [{ message: { content: JSON.stringify(responses[route.templateType]) } }] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('{}', { status: 404 });
    };

    const mission = await fillMissionTags(route, {
      env: { OPENROUTER_API_KEY: 'test-or-key' },
      fetchImpl: mockFetch
    });

    assert.ok(
      mission.crewTrace?.some((t) => t.includes('openrouter:meta/muse-spark-1.3-contributor')),
      `mode ${mode} should keep openrouter synthesizer label`
    );
    assert.ok(mission.tags['[[TOPIC_TITLE]]'].includes('Test Title'));
    if (route.templateType === 'visual') {
      assert.ok(mission.tags['[[VISUAL_PRESET]]']?.takeaways.length === 3);
    } else if (route.templateType === 'matching') {
      assert.equal(mission.tags['[[MATCH_PAIR_1]]']?.id, 'p1');
      assert.equal(mission.tags['[[MATCH_PAIR_1]]']?.term, 'Term 1');
      assert.ok(mission.tags['[[MATCH_PAIR_4]]']?.term, 'missing pair 4 should be backfilled');
    } else if (route.templateType === 'audio') {
      assert.ok(mission.tags['[[CHEAT_SHEET]]']?.line1, 'missing cheat sheet in audio mode should be backfilled');
    }
  }
});

test('Agent 2 with OpenRouter: deadline exceeded falls back cleanly without throwing', async () => {
  const route = routeCurriculum({ topicId: 'sleep-quality-101', varkMode: 'V' });
  const slowFetch: typeof fetch = (_input, init) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => resolve(new Response('{}', { status: 200 })), 5000);
      init?.signal?.addEventListener('abort', () => {
        clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      });
    });

  const start = Date.now();
  const mission = await fillMissionTags(route, {
    env: { OPENROUTER_API_KEY: 'test-or-key', GEMINI_API_KEY: 'test-gem-key' },
    totalBudgetMs: 60,
    fetchImpl: slowFetch
  });
  const elapsed = Date.now() - start;

  assert.equal(mission.source, 'fallback_cache');
  assert.ok(mission.tags['[[VISUAL_PRESET]]']);
  assert.ok(elapsed < 1000, `expected quick deadline fallback, took ${elapsed}ms`);
});

test('OpenRouter mandatory-reasoning models (meta/muse-*) use minimal effort and retry 400 cleanly', async () => {
  const bodies: string[] = [];
  const mockFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    const bodyStr = String(init?.body ?? '');
    bodies.push(bodyStr);
    if (url.includes('openrouter.ai')) {
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  '[[TOPIC_TITLE]]': 'Muse Test Title',
                  '[[TOPIC_SUBTITLE]]': 'Muse subtitle',
                  '[[QUIZ_PROMPT]]': 'Muse quiz?',
                  '[[CHARACTER_CHEER]]': 'Muse cheer!'
                })
              }
            }
          ]
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response('{}', { status: 404 });
  };

  const route = routeCurriculum({ topicId: 'sleep-quality-101', varkMode: 'R' });
  const mission = await fillMissionTags(route, {
    env: {
      OPENROUTER_API_KEY: 'test-or-key',
      OPENROUTER_MODEL: 'meta/muse-spark-1.3-contributor',
      OPENROUTER_ALLOW_PAID: 'true'
    },
    fetchImpl: mockFetch
  });

  assert.ok(mission.crewTrace?.some((t) => t.includes('openrouter:meta/muse-spark-1.3-contributor')));
  const orBody = bodies.find((b) => b.includes('meta/muse-spark-1.3-contributor')) ?? '';
  assert.ok(orBody.includes('"effort":"minimal"'), 'meta/muse-* should default to minimal reasoning effort');
});

test('OPENROUTER_PROVIDER pins every OpenRouter call to those hosts, and is absent when unset', async () => {
  const bodies: Array<Record<string, unknown>> = [];
  const mockFetch: typeof fetch = async (input, init) => {
    if (String(input).includes('openrouter.ai')) bodies.push(JSON.parse(String(init?.body)));
    return new Response('{}', { status: 500 });
  };
  const run = async (hosts?: string) => {
    bodies.length = 0;
    const env = {
      OPENROUTER_API_KEY: 'or-key',
      OPENROUTER_MODEL: 'deepseek/deepseek-v4.1-flash-1214',
      ...(hosts ? { OPENROUTER_PROVIDER: hosts } : {})
    };
    const route = routeCurriculum({ topicId: 'sleep-quality-101', varkMode: 'R' });
    await fillMissionTags(route, { env, fetchImpl: mockFetch });
    await auditProofSubmissionAsync(
      {
        userHash: 'u_pin',
        missionId: 'm_pin',
        topicTitle: 'การนอน',
        templateType: 'read',
        varkMode: 'R',
        summaryText: 'จะวางจอก่อนนอน 30 นาที เพราะแสงสีฟ้าทำให้หลับยาก'
      },
      { env, fetchImpl: mockFetch }
    );
    return bodies.map((body) => body.provider);
  };

  const pinned = await run(' deepinfra/fp8 , fireworks ');
  assert.ok(pinned.length >= 2);
  for (const provider of pinned) {
    assert.deepEqual(provider, { order: ['deepinfra/fp8', 'fireworks'], allow_fallbacks: false });
  }
  assert.ok((await run()).every((provider) => provider === undefined));
});

test('Agent 2 with OpenRouter: the lesson is written in two parallel parts, and a missing part is never cached', async () => {
  const lesson = {
    '[[TOPIC_TITLE]]': 'ทำไมน้ำทะเลเค็ม',
    '[[TOPIC_SUBTITLE]]': 'เกลือมาจากหินบนบก',
    '[[CHEAT_SHEET]]': { line1: 'ฝนกัดหิน', line2: 'แม่น้ำพาเกลือ', line3: 'น้ำระเหยเกลืออยู่', example: 'ต้มน้ำเกลือจนแห้งแล้วเหลือเกลือที่ก้นหม้อ' },
    '[[QUIZ_PROMPT]]': 'เกลือมาจากไหน',
    '[[CHARACTER_CHEER]]': 'ไปต่อกัน'
  };
  const story = {
    '[[AUDIO_SCRIPT]]': {
      intro: 'มาคุยเรื่องทะเลกัน',
      segments: [
        { speaker: 'เพื่อนคู่เรียน', text: 'ทำไมน้ำทะเลถึงเค็มทั้งที่แม่น้ำจืด', keyWord: 'น้ำทะเล' },
        { speaker: 'ผู้เชี่ยวชาญ', text: 'แม่น้ำพาเกลือจากหินมาทีละนิดแล้วสะสม', keyWord: 'เกลือ' },
        { speaker: 'เพื่อนคู่เรียน', text: 'แล้วทำไมเกลือไม่ระเหยไปกับน้ำด้วย', keyWord: 'ระเหย' }
      ],
      outro: 'ลองเล่าให้เพื่อนฟัง'
    }
  };
  const run = async (storyWorks: boolean) => {
    let active = 0;
    let mostActive = 0;
    let saved = 0;
    const prompts: string[] = [];
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.includes('openalex.org')) {
        return Response.json({
          results: [{ title: 'Why the sea is salty', publication_year: 2020, doi: 'https://doi.org/10.1000/sea' }]
        });
      }
      if (!url.includes('openrouter.ai')) return new Response('{}', { status: 404 });
      const prompt = String(JSON.parse(String(init?.body)).messages[1].content);
      prompts.push(prompt);
      mostActive = Math.max(mostActive, ++active);
      await new Promise((resolve) => setTimeout(resolve, 20));
      active -= 1;
      const isStory = !prompt.includes('"[[TOPIC_TITLE]]":');
      if (isStory && !storyWorks) return new Response('{}', { status: 500 });
      return Response.json({ choices: [{ message: { content: JSON.stringify(isStory ? story : lesson) } }] });
    };
    const storage = { getCachedMission: async () => null, saveCachedMission: async () => void saved++ };
    const mission = await fillMissionTags(routeCurriculum({ customTopic: 'ทำไมน้ำทะเลเค็ม', varkMode: 'R' }), {
      env: { OPENROUTER_API_KEY: 'test-or-key' },
      storage: storage as unknown as NonNullable<Parameters<typeof fillMissionTags>[1]>['storage'],
      fetchImpl: mockFetch
    });
    return { mission, prompts, mostActive, saved };
  };

  const whole = await run(true);
  assert.equal(whole.prompts.length, 2);
  assert.equal(whole.mostActive, 2, 'both parts are requested at the same time');
  assert.equal(whole.prompts.filter((p) => p.includes('"[[AUDIO_SCRIPT]]": {')).length, 1);
  assert.equal(whole.mission.tags['[[CHEAT_SHEET]]']?.line1, 'ฝนกัดหิน');
  assert.equal(whole.mission.tags['[[AUDIO_SCRIPT]]']?.intro, 'มาคุยเรื่องทะเลกัน');
  assert.equal(whole.saved, 1);

  const partial = await run(false);
  assert.equal(partial.mission.tags['[[CHEAT_SHEET]]']?.line1, 'ฝนกัดหิน', 'the lesson itself is kept');
  assert.ok(partial.mission.tags['[[AUDIO_SCRIPT]]'], 'the missing part comes from the fallback');
  assert.equal(partial.saved, 0, 'a lesson with fallback parts is not reused');
});
