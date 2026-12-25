import { extractBaseRoadmapTitle, type EpisodeFormat, type TemplateType, type VarkMode } from '@sparkstep/shared';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { routeCurriculum, stripCustomPrefix } from './agents/curriculumRouter.js';
import { auditProofSubmissionAsync } from './agents/proofAuditor.js';
import { buildLearningRoadmap, findRoadmapStep } from './agents/roadmapBuilder.js';
import { fillMissionTags } from './agents/tagFiller.js';
import { resolveAuthenticatedUserHash } from './auth.js';
import { allowsAi, createStorageAdapter, type StorageAdapter } from './db.js';
import type { WorkerEnv } from './env.js';
import { getEnvValue, hasLineMessagingCreds } from './env.js';
import { maskFlexRedactionTags } from './flexMessages.js';
import {
  synthesizeDialogueAudioWithReason,
  synthesizeSpeechAudioWithReason,
  type DialogueTurn,
  type EdgeTtsSynthesizer
} from './tts.js';
import { StorageError } from './storageError.js';
import {
  handleLineWebhook,
  handleStorageOutage,
  verifyLineSignature,
  type LineWebhookBody
} from './webhook.js';

export interface CreateAppOptions {
  storage?: StorageAdapter;
  env?: WorkerEnv;
  fetchImpl?: typeof fetch;
  edgeTtsSynthesize?: EdgeTtsSynthesizer;
  forceFallback?: boolean;
  rateLimitMax?: number;
}

function isValidVark(val: unknown): val is VarkMode {
  return val === 'V' || val === 'A' || val === 'R' || val === 'K';
}

function isValidTemplate(val: unknown): val is TemplateType | 'auto' {
  return (
    val === 'auto' ||
    val === 'matching' ||
    val === 'visual' ||
    val === 'read' ||
    val === 'audio'
  );
}

function isValidEpisodeFormat(val: unknown): val is EpisodeFormat | 'auto' {
  return (
    val === 'auto' ||
    val === 'what-if' ||
    val === 'solve-it' ||
    val === 'mind-trick' ||
    val === 'build-idea'
  );
}

function isAllowedCorsOrigin(origin: string, env?: WorkerEnv): string | null {
  if (!origin) return null;
  const custom = getEnvValue(env, 'ALLOWED_ORIGINS');
  if (custom) {
    const allowed = custom.split(',').map((s) => s.trim()).filter(Boolean);
    if (allowed.includes(origin)) return origin;
  }
  if (
    origin === 'https://liff.line.me' ||
    origin === 'https://sparkstep-1st-ep.vercel.app' ||
    origin === 'http://localhost:3000' ||
    origin === 'http://127.0.0.1:3000' ||
    /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)
  ) {
    return origin;
  }
  return null;
}

export function createApp(options: CreateAppOptions = {}): Hono<{ Bindings: WorkerEnv }> {
  const app = new Hono<{ Bindings: WorkerEnv }>();

  app.use(
    '/api/*',
    cors({
      origin: (origin, c) => isAllowedCorsOrigin(origin, { ...options.env, ...c.env }),
      allowMethods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
      allowHeaders: [
        'Content-Type',
        'Authorization',
        'x-simulator',
        'x-line-signature',
        'x-purge-secret',
        'x-line-access-token'
      ]
    })
  );

  app.onError((err, c) => {
    console.error('[sparkstep-api]', err);
    if (err instanceof StorageError) {
      return c.json(
        { ok: false, error: 'ระบบเก็บข้อมูลใช้งานไม่ได้ชั่วคราว กรุณาลองใหม่อีกครั้ง' },
        503
      );
    }
    return c.json({ ok: false, error: 'ระบบขัดข้องชั่วคราว กรุณาลองใหม่อีกครั้ง' }, 500);
  });

  const rateBuckets = new Map<string, number[]>();
  const rateLimitMax = options.rateLimitMax ?? 30;
  const checkRateLimit = (clientKey: string, maxReq = rateLimitMax, windowMs = 60_000): boolean => {
    const now = Date.now();
    const hits = (rateBuckets.get(clientKey) ?? []).filter((t) => now - t < windowMs);
    if (hits.length >= maxReq) {
      rateBuckets.set(clientKey, hits);
      return false;
    }
    hits.push(now);
    rateBuckets.set(clientKey, hits);
    return true;
  };
  const getClientIp = (c: { req: { header: (name: string) => string | undefined } }): string =>
    c.req.header('cf-connecting-ip') ||
    c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ||
    'local';

  const resolveEnv = (cEnv?: WorkerEnv): WorkerEnv => ({
    ...options.env,
    ...cEnv
  });

  const resolveStorage = (cEnv?: WorkerEnv): StorageAdapter => {
    if (options.storage) return options.storage;
    return createStorageAdapter(resolveEnv(cEnv));
  };

  app.get('/api/health', async (c) => {
    const env = resolveEnv(c.env);
    const storage = resolveStorage(c.env);
    const lineCredsReady = hasLineMessagingCreds(env);
    const databaseOk = await Promise.resolve(storage.checkConnection?.()).then(
      () => true,
      () => false
    );
    return c.json({
      ok: true,
      service: 'sparkstep-worker',
      mode: storage.mode,
      d1Mode: storage.mode,
      databaseOk,
      geminiConfigured: Boolean(getEnvValue(env, 'GEMINI_API_KEY')),
      geminiEnabled: Boolean(getEnvValue(env, 'GEMINI_API_KEY')),
      lineConfigured: lineCredsReady,
      lineEnabled: lineCredsReady,
      pushCalls: 0,
      timestamp: new Date().toISOString()
    });
  });

  app.get('/api/user', async (c) => {
    const env = resolveEnv(c.env);
    const auth = await resolveAuthenticatedUserHash(
      c,
      c.req.query('userHash'),
      env,
      options.fetchImpl
    );
    if (!auth.ok) {
      return c.json({ ok: false, error: auth.error }, auth.status);
    }
    const storage = resolveStorage(c.env);
    const user = await storage.getUser(auth.userHash);
    if (!user) {
      return c.json({ ok: false, error: 'User not found' }, 404);
    }
    return c.json({ ok: true, user });
  });

  app.post('/api/onboarding', async (c) => {
    const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return c.json({ ok: false, error: 'Invalid JSON body' }, 400);
    }
    const env = resolveEnv(c.env);
    const auth = await resolveAuthenticatedUserHash(
      c,
      typeof body.userHash === 'string' ? body.userHash : undefined,
      env,
      options.fetchImpl
    );
    if (!auth.ok) {
      return c.json({ ok: false, error: auth.error }, auth.status);
    }
    if (body.consentCore !== true) {
      return c.json(
        { ok: false, error: 'PDPA core service consent (consentCore) is required' },
        400
      );
    }
    if (!isValidVark(body.varkMode)) {
      return c.json({ ok: false, error: 'varkMode must be V, A, R, or K' }, 400);
    }

    const storage = resolveStorage(c.env);
    const user = await storage.upsertUser({
      userHash: auth.userHash,
      displayName: typeof body.displayName === 'string' ? body.displayName : undefined,
      varkMode: body.varkMode,
      consentCore: true,
      consentAi: Boolean(body.consentAi),
      consentAnalytics: Boolean(body.consentAnalytics),
      dailyMinutes:
        typeof body.dailyMinutes === 'number' && body.dailyMinutes > 0
          ? Math.min(60, Math.round(body.dailyMinutes))
          : 5
    });

    return c.json({ ok: true, user });
  });

  app.post('/api/vark', async (c) => {
    const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return c.json({ ok: false, error: 'Invalid JSON body' }, 400);
    }
    const env = resolveEnv(c.env);
    const auth = await resolveAuthenticatedUserHash(
      c,
      typeof body.userHash === 'string' ? body.userHash : undefined,
      env,
      options.fetchImpl
    );
    if (!auth.ok) {
      return c.json({ ok: false, error: auth.error }, auth.status);
    }
    if (!isValidVark(body.varkMode)) {
      return c.json({ ok: false, error: 'varkMode must be V, A, R, or K' }, 400);
    }

    const storage = resolveStorage(c.env);
    const user = await storage.updateUserVark(auth.userHash, body.varkMode);
    return c.json({ ok: true, user });
  });

  app.post('/api/mission/generate', async (c) => {
    if (!checkRateLimit(`mission:${getClientIp(c)}`)) {
      return c.json({ ok: false, error: 'Rate limit exceeded, please retry shortly' }, 429);
    }

    const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return c.json({ ok: false, error: 'Invalid JSON body' }, 400);
    }

    const storage = resolveStorage(c.env);
    const env = resolveEnv(c.env);
    const channelId = getEnvValue(env, 'LINE_CHANNEL_ID');
    const requestedHash = typeof body.userHash === 'string' ? body.userHash : undefined;
    const hasAuthHeader = Boolean(c.req.header('authorization') || c.req.header('Authorization'));

    let userHash = '';
    if (requestedHash || hasAuthHeader || channelId) {
      const auth = await resolveAuthenticatedUserHash(
        c,
        requestedHash ?? (channelId ? undefined : 'u_demo_anon'),
        env,
        options.fetchImpl
      );
      if (!auth.ok) {
        return c.json({ ok: false, error: auth.error }, auth.status);
      }
      userHash = auth.userHash;
    }
    const existingUser = userHash ? await storage.getUser(userHash) : null;

    const varkMode: VarkMode = isValidVark(body.varkMode)
      ? body.varkMode
      : existingUser?.varkMode ?? 'V';

    const preferredTemplate = isValidTemplate(body.preferredTemplate)
      ? body.preferredTemplate
      : 'auto';

    const preferredFormat = isValidEpisodeFormat(body.preferredFormat)
      ? body.preferredFormat
      : 'auto';

    const previousSteps = Array.isArray(body.previousSteps)
      ? body.previousSteps
          .filter(
            (s): s is { step: number; title: string; goal: string } =>
              Boolean(s) &&
              typeof s === 'object' &&
              typeof (s as { step?: unknown }).step === 'number' &&
              typeof (s as { title?: unknown }).title === 'string' &&
              typeof (s as { goal?: unknown }).goal === 'string'
          )
          .map((s) => ({
            step: Math.round(s.step),
            title: s.title.trim(),
            goal: s.goal.trim()
          }))
      : undefined;

    const roadmapStep =
      typeof body.roadmapStep === 'number' && Number.isFinite(body.roadmapStep)
        ? Math.round(body.roadmapStep)
        : undefined;
    const planTopicId =
      (typeof body.roadmapTopicId === 'string' && body.roadmapTopicId.trim()) ||
      (typeof body.topicId === 'string' && body.topicId.trim());
    // Links carry only the level number, so take its title from the learner's saved plan.
    const savedStep =
      userHash && planTopicId && roadmapStep !== undefined && !body.roadmapStepTitle
        ? await findRoadmapStep(storage, userHash, planTopicId, roadmapStep)
        : undefined;

    const route = routeCurriculum({
      topicId: typeof body.topicId === 'string' ? body.topicId : undefined,
      customTopic: typeof body.customTopic === 'string' ? body.customTopic : undefined,
      varkMode,
      preferredTemplate,
      preferredFormat,
      roadmapTopicId: typeof body.roadmapTopicId === 'string' ? body.roadmapTopicId : undefined,
      roadmapTopicTitle: typeof body.roadmapTopicTitle === 'string' ? body.roadmapTopicTitle : undefined,
      roadmapStep,
      roadmapStepTitle:
        typeof body.roadmapStepTitle === 'string' ? body.roadmapStepTitle : savedStep?.title,
      roadmapStepGoal:
        typeof body.roadmapStepGoal === 'string' ? body.roadmapStepGoal : savedStep?.goal,
      previousSteps,
      searchQuery: typeof body.searchQuery === 'string' ? body.searchQuery : undefined
    });

    if (!route.safetyPassed) {
      return c.json(
        {
          ok: false,
          safetyPassed: false,
          error: route.safetyReason || 'Topic failed safety check'
        },
        400
      );
    }

    const mission = await fillMissionTags(route, {
      env,
      storage,
      fetchImpl: options.fetchImpl,
      forceFallback: options.forceFallback || !allowsAi(existingUser)
    });

    if (userHash) {
      // The proof reviewer and "next level" in LINE both read this lesson.
      const session = await storage.getChatSession(userHash);
      await storage.upsertChatSession({
        userHash,
        state: session?.state ?? 'idle',
        quizAnswers: session?.quizAnswers,
        activeMission: mission
      });
    }

    return c.json(mission);
  });

  app.get('/api/roadmap', async (c) => {
    if (!checkRateLimit(`roadmap:${getClientIp(c)}`)) {
      return c.json({ ok: false, error: 'Rate limit exceeded, please retry shortly' }, 429);
    }
    const topicId = c.req.query('topicId') || undefined;
    const topicTitle = c.req.query('topicTitle') || undefined;
    const requestedHash = c.req.query('userHash') || undefined;
    const env = resolveEnv(c.env);
    const storage = resolveStorage(c.env);
    const channelId = getEnvValue(env, 'LINE_CHANNEL_ID');

    let verifiedHash: string | undefined;
    const hasAuthHeader = Boolean(c.req.header('authorization') || c.req.header('Authorization'));
    if (requestedHash || hasAuthHeader || channelId) {
      const auth = await resolveAuthenticatedUserHash(
        c,
        requestedHash ?? (channelId ? undefined : 'u_demo_anon'),
        env,
        options.fetchImpl
      );
      if (!auth.ok) {
        return c.json({ ok: false, error: auth.error }, auth.status);
      }
      verifiedHash = auth.userHash;
    }

    const response = await buildLearningRoadmap({
      topicId,
      topicTitle,
      userHash: verifiedHash,
      storage,
      env,
      fetchImpl: options.fetchImpl
    });
    return c.json(response);
  });

  app.post('/api/roadmap/generate', async (c) => {
    if (!checkRateLimit(`roadmap:${getClientIp(c)}`)) {
      return c.json({ ok: false, error: 'Rate limit exceeded, please retry shortly' }, 429);
    }
    const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const topicId = typeof body.topicId === 'string' ? body.topicId : undefined;
    const topicTitle = typeof body.topicTitle === 'string' ? body.topicTitle : undefined;
    const requestedHash = typeof body.userHash === 'string' ? body.userHash : undefined;
    const env = resolveEnv(c.env);
    const storage = resolveStorage(c.env);
    const channelId = getEnvValue(env, 'LINE_CHANNEL_ID');

    let verifiedHash: string | undefined;
    const hasAuthHeader = Boolean(c.req.header('authorization') || c.req.header('Authorization'));
    if (requestedHash || hasAuthHeader || channelId) {
      const auth = await resolveAuthenticatedUserHash(
        c,
        requestedHash ?? (channelId ? undefined : 'u_demo_anon'),
        env,
        options.fetchImpl
      );
      if (!auth.ok) {
        return c.json({ ok: false, error: auth.error }, auth.status);
      }
      verifiedHash = auth.userHash;
    }

    const response = await buildLearningRoadmap({
      topicId,
      topicTitle,
      userHash: verifiedHash,
      storage,
      env,
      fetchImpl: options.fetchImpl
    });
    return c.json(response);
  });

  app.get('/api/mission/active', async (c) => {
    const env = resolveEnv(c.env);
    const auth = await resolveAuthenticatedUserHash(
      c,
      c.req.query('userHash'),
      env,
      options.fetchImpl
    );
    if (!auth.ok) {
      return c.json({ ok: false, error: auth.error }, auth.status);
    }
    const storage = resolveStorage(c.env);
    const session = await storage.getChatSession(auth.userHash);
    return c.json({ ok: true, mission: session?.activeMission ?? null });
  });

  app.post('/api/proof/submit', async (c) => {
    const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return c.json({ ok: false, error: 'Invalid JSON body' }, 400);
    }
    const env = resolveEnv(c.env);
    const auth = await resolveAuthenticatedUserHash(
      c,
      typeof body.userHash === 'string' ? body.userHash : undefined,
      env,
      options.fetchImpl
    );
    if (!auth.ok) {
      return c.json({ ok: false, error: auth.error }, auth.status);
    }
    if (typeof body.summaryText !== 'string' || !body.summaryText.trim()) {
      return c.json({ ok: false, error: 'summaryText is required' }, 400);
    }

    const templateType: TemplateType =
      body.templateType === 'matching' ||
      body.templateType === 'visual' ||
      body.templateType === 'read' ||
      body.templateType === 'audio'
        ? body.templateType
        : 'read';

    const varkMode: VarkMode = isValidVark(body.varkMode) ? body.varkMode : 'V';
    const topicTitle =
      typeof body.topicTitle === 'string' && body.topicTitle.trim()
        ? body.topicTitle.trim()
        : '1st-ep Micro-Mission';
    const missionId =
      typeof body.missionId === 'string' && body.missionId.trim()
        ? body.missionId.trim()
        : `m_${Date.now().toString(36)}`;

    const storage = resolveStorage(c.env);
    const [session, learner] = await Promise.all([
      storage.getChatSession(auth.userHash),
      storage.getUser(auth.userHash)
    ]);
    const active = session?.activeMission?.missionId === missionId ? session.activeMission : undefined;

    const rawResolvedTopicId =
      (typeof body.roadmapTopicId === 'string' && body.roadmapTopicId.trim()) ||
      (typeof body.topicId === 'string' && body.topicId.trim()) ||
      active?.roadmapTopicId ||
      active?.topicId;
    const resolvedTopicId = rawResolvedTopicId
      ? stripCustomPrefix(rawResolvedTopicId)
      : undefined;
    const rawResolvedTopicTitle =
      (typeof body.roadmapTopicTitle === 'string' && body.roadmapTopicTitle.trim()) ||
      active?.roadmapTopicTitle ||
      extractBaseRoadmapTitle(topicTitle);
    const resolvedRoadmapTopicTitle = rawResolvedTopicTitle
      ? stripCustomPrefix(extractBaseRoadmapTitle(rawResolvedTopicTitle))
      : undefined;
    const resolvedRoadmapStep =
      typeof body.roadmapStep === 'number' &&
      Number.isFinite(body.roadmapStep) &&
      body.roadmapStep >= 1
        ? Math.round(body.roadmapStep)
        : active?.roadmapStep;

    const artifact = await auditProofSubmissionAsync(
      {
        userHash: auth.userHash,
        missionId,
        topicTitle,
        templateType,
        varkMode,
        summaryText: body.summaryText
      },
      {
        env,
        fetchImpl: options.fetchImpl,
        activeMission: active,
        forceFallback: !allowsAi(learner)
      }
    );

    if (resolvedTopicId) {
      artifact.topicId = resolvedTopicId;
      artifact.roadmapTopicId = resolvedTopicId;
    }
    if (resolvedRoadmapTopicTitle) {
      artifact.roadmapTopicTitle = resolvedRoadmapTopicTitle;
    }
    if (resolvedRoadmapStep !== undefined) {
      artifact.roadmapStep = resolvedRoadmapStep;
    }

    if (!artifact.passed) {
      return c.json(artifact);
    }

    await storage.saveProof(artifact);
    await storage.incrementUserStreak(auth.userHash);
    if (active && session?.state === 'awaiting_proof') {
      await storage.upsertChatSession({
        userHash: auth.userHash,
        state: 'idle',
        activeMission: active
      });
    }
    await storage.purgeExpiredRecords().catch(() => {});

    return c.json(artifact);
  });

  app.get('/api/portfolio', async (c) => {
    const env = resolveEnv(c.env);
    const auth = await resolveAuthenticatedUserHash(
      c,
      c.req.query('userHash'),
      env,
      options.fetchImpl
    );
    if (!auth.ok) {
      return c.json({ ok: false, error: auth.error }, auth.status);
    }

    const storage = resolveStorage(c.env);
    const [user, artifacts] = await Promise.all([
      storage.getUser(auth.userHash),
      storage.listProofsByUser(auth.userHash)
    ]);

    const byTemplate: Record<TemplateType, number> = {
      matching: 0,
      visual: 0,
      read: 0,
      audio: 0
    };
    for (const item of artifacts) {
      byTemplate[item.templateType] = (byTemplate[item.templateType] ?? 0) + 1;
    }

    return c.json({
      ok: true,
      user,
      // The web page forwards this saved card to LINE as is.
      artifacts: artifacts.map((a) => ({ ...a, flexMessage: maskFlexRedactionTags(a.flexMessage) })),
      stats: {
        totalProofs: artifacts.length,
        totalArtifacts: artifacts.length,
        streakCount: user?.streakCount ?? artifacts.length,
        varkMode: user?.varkMode ?? 'V',
        byTemplate
      }
    });
  });

  app.delete('/api/user', async (c) => {
    let requestedHash = c.req.query('userHash')?.trim();
    if (!requestedHash) {
      const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
      if (body && typeof body.userHash === 'string') {
        requestedHash = body.userHash.trim();
      }
    }
    const env = resolveEnv(c.env);
    const auth = await resolveAuthenticatedUserHash(
      c,
      requestedHash,
      env,
      options.fetchImpl
    );
    if (!auth.ok) {
      return c.json({ ok: false, error: auth.error }, auth.status);
    }

    const storage = resolveStorage(c.env);
    const result = await storage.deleteUserAndData(auth.userHash);
    return c.json({
      ok: true,
      deleted: true,
      userHash: auth.userHash,
      ...result
    });
  });

  app.post('/api/pdpa/purge', async (c) => {
    const env = resolveEnv(c.env);
    const purgeSecret = getEnvValue(env, 'ADMIN_PURGE_SECRET');
    const providedHeader =
      c.req.header('x-purge-secret')?.trim() ||
      (c.req.header('authorization')?.toLowerCase().startsWith('bearer ')
        ? c.req.header('authorization')?.slice(7).trim()
        : undefined);

    if (purgeSecret) {
      if (providedHeader !== purgeSecret) {
        return c.json({ ok: false, error: 'Unauthorized purge request' }, 401);
      }
    } else if (getEnvValue(env, 'LINE_CHANNEL_ID')) {
      return c.json(
        { ok: false, error: 'ADMIN_PURGE_SECRET is required in production' },
        403
      );
    }

    const storage = resolveStorage(c.env);
    const purged = await storage.purgeExpiredRecords();
    return c.json({ ok: true, ...purged });
  });

  const handleTts = async (params: {
    text?: string;
    voiceName?: string;
    turns?: DialogueTurn[];
  }) => {
    const { result: audio, error } =
      params.turns && params.turns.length > 0
        ? await synthesizeDialogueAudioWithReason({
            turns: params.turns,
            edgeTtsSynthesize: options.edgeTtsSynthesize,
            fetchImpl: options.fetchImpl
          })
        : await synthesizeSpeechAudioWithReason({
            text: params.text ?? '',
            voiceName: params.voiceName,
            edgeTtsSynthesize: options.edgeTtsSynthesize,
            fetchImpl: options.fetchImpl
          });

    if (!audio) {
      return new Response(
        JSON.stringify({ ok: false, error: 'tts_unavailable', detail: error ?? 'unknown' }),
        {
          status: 503,
          headers: { 'Content-Type': 'application/json' }
        }
      );
    }

    const copy = new Uint8Array(audio.bytes.byteLength);
    copy.set(audio.bytes);
    return new Response(copy.buffer, {
      status: 200,
      headers: {
        'Content-Type': audio.contentType,
        'Content-Length': String(copy.byteLength),
        'X-TTS-Engine': audio.engine,
        'Cache-Control': 'public, max-age=3600'
      }
    });
  };

  app.get('/api/tts', async (c) => {
    const turnsRaw = c.req.query('turns');
    if (turnsRaw) {
      try {
        const parsed = JSON.parse(turnsRaw) as unknown;
        if (Array.isArray(parsed) && parsed.length > 0) {
          const turns = parsed.filter(
            (t): t is DialogueTurn =>
              Boolean(t) && typeof t === 'object' && typeof (t as DialogueTurn).text === 'string'
          );
          if (turns.length > 0) {
            return handleTts({ turns });
          }
        }
      } catch {
        return c.json({ ok: false, error: 'invalid turns JSON' }, 400);
      }
    }

    const text = c.req.query('text');
    if (!text || !text.trim()) {
      return c.json({ ok: false, error: 'text or turns is required' }, 400);
    }
    const voiceName = c.req.query('voiceName');
    return handleTts({ text, voiceName: voiceName || undefined });
  });

  app.post('/api/tts', async (c) => {
    const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return c.json({ ok: false, error: 'Invalid JSON body' }, 400);
    }
    if (Array.isArray(body.turns) && body.turns.length > 0) {
      const turns = body.turns.filter(
        (t): t is DialogueTurn =>
          Boolean(t) && typeof t === 'object' && typeof (t as DialogueTurn).text === 'string'
      );
      if (turns.length > 0) {
        return handleTts({ turns });
      }
    }
    if (typeof body.text !== 'string' || !body.text.trim()) {
      return c.json({ ok: false, error: 'text or turns is required' }, 400);
    }
    return handleTts({
      text: body.text,
      voiceName: typeof body.voiceName === 'string' ? body.voiceName : undefined
    });
  });

  app.get('/api/webhook', (c) => {
    const env = resolveEnv(c.env);
    return c.json({
      ok: true,
      service: 'sparkstep-webhook',
      lineConfigured: hasLineMessagingCreds(env),
      pushCalls: 0,
      note: 'LINE Messaging API posts events here via POST'
    });
  });

  app.post('/api/webhook', async (c) => {
    const env = resolveEnv(c.env);
    const rawBody = await c.req.text();
    const simHeader = c.req.header('x-simulator');
    const channelSecret = getEnvValue(env, 'LINE_CHANNEL_SECRET');
    const lineCredsSet = hasLineMessagingCreds(env);

    if (lineCredsSet && !channelSecret) {
      return c.json(
        { ok: false, error: 'LINE_CHANNEL_SECRET is required when LINE messaging credentials are configured' },
        500
      );
    }

    const allowSimHeader =
      !lineCredsSet &&
      (!channelSecret || getEnvValue(env, 'ALLOW_WEBHOOK_SIMULATOR') === '1');
    const isSimulator =
      !lineCredsSet ||
      (allowSimHeader && (simHeader === '1' || simHeader === 'true'));

    if (!isSimulator && channelSecret) {
      const sig = c.req.header('x-line-signature');
      const valid = await verifyLineSignature(rawBody, sig, channelSecret);
      if (!valid) {
        return c.json({ ok: false, error: 'Invalid LINE signature' }, 401);
      }
    }

    let parsed: LineWebhookBody;
    try {
      parsed = JSON.parse(rawBody || '{}') as LineWebhookBody;
    } catch {
      return c.json({ ok: false, error: 'Invalid webhook JSON' }, 400);
    }

    const context = {
      body: parsed,
      env,
      isSimulator,
      requestUrl: c.req.url,
      fetchImpl: options.fetchImpl,
      forceFallback: options.forceFallback
    };
    try {
      return c.json(await handleLineWebhook({ ...context, storage: resolveStorage(c.env) }));
    } catch (err) {
      if (!(err instanceof StorageError)) throw err;
      console.error('[sparkstep-webhook]', err);
      return c.json(await handleStorageOutage(context));
    }
  });

  return app;
}
