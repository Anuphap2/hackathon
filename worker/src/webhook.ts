import {
  PRESET_TOPICS,
  extractBaseRoadmapTitle,
  type MissionTagPayload,
  type ProofArtifact,
  type RoadmapResponse,
  type SimulatorChatMessage,
  type SimulatorQuickReply,
  type VarkMode
} from '@sparkstep/shared';
import { routeCurriculum } from './agents/curriculumRouter.js';
import { auditProofSubmissionAsync } from './agents/proofAuditor.js';
import { buildLearningRoadmap } from './agents/roadmapBuilder.js';
import { fillMissionTags } from './agents/tagFiller.js';
import { allowsAi, type StorageAdapter } from './db.js';
import type { WorkerEnv } from './env.js';
import { getEnvValue, hasLineMessagingCreds } from './env.js';

import {
  attachQuickReply,
  buildAiConsentFlexMessage,
  buildHowToLearnGuideFlexMessage,
  buildMissionFlexMessage,
  buildPdpaFlexMessage,
  buildPdpaMenuFlexMessage,
  buildPortfolioCarouselFlexMessage,
  buildTopicCarouselFlexMessage,
  buildVarkMenuFlexMessage,
  buildVarkQuizCarouselFlexMessage,
  buildVarkQuizFlexMessage,
  buildWelcomeIntroFlexMessage,
  makeBotFlexMessage,
  maskRedactionTags,
  quizQuestionText,
  VARK_LABELS
} from './flexMessages.js';
interface CachedLineToken {
  token: string;
  expiresAt: number;
}

const STATELESS_TOKEN_CACHE = new Map<string, CachedLineToken>();

export function clearLineTokenCache(): void {
  STATELESS_TOKEN_CACHE.clear();
}

export interface ResolveLineTokenResult {
  token?: string;
  status?: number;
  error?: string;
}

/**
 * Resolves a LINE Channel Access Token:
 * 1) Static LINE_CHANNEL_ACCESS_TOKEN if configured.
 * 2) Automatic Stateless Channel Access Token via POST /oauth2/v3/token using LINE_CHANNEL_ID + LINE_CHANNEL_SECRET,
 *    cached in memory until 60s before expiry.
 */
export async function resolveLineAccessToken(
  env: WorkerEnv | undefined,
  fetchImpl: typeof fetch = fetch
): Promise<ResolveLineTokenResult> {
  const staticToken = getEnvValue(env, 'LINE_CHANNEL_ACCESS_TOKEN');
  if (staticToken) {
    return { token: staticToken };
  }

  const channelId = getEnvValue(env, 'LINE_CHANNEL_ID');
  const channelSecret = getEnvValue(env, 'LINE_CHANNEL_SECRET');
  if (!channelId || !channelSecret) {
    return {};
  }

  const cacheKey = `${channelId}:${channelSecret}`;
  const cached = STATELESS_TOKEN_CACHE.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return { token: cached.token };
  }

  try {
    const body = new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: channelId,
      client_secret: channelSecret
    }).toString();

    const res = await fetchImpl('https://api.line.me/oauth2/v3/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => res.statusText);
      const error = errText || `HTTP ${res.status}`;
      console.error('[sparkstep-webhook] LINE Stateless Token error:', res.status, error);
      return { status: res.status, error };
    }

    const data = (await res.json()) as {
      access_token?: string;
      expires_in?: number;
    };
    if (!data.access_token) {
      return { status: res.status, error: 'Missing access_token in LINE OAuth response' };
    }

    const expiresInSec = typeof data.expires_in === 'number' ? data.expires_in : 900;
    const ttlMs = Math.max(60, expiresInSec - 60) * 1000;
    STATELESS_TOKEN_CACHE.set(cacheKey, {
      token: data.access_token,
      expiresAt: Date.now() + ttlMs
    });
    return { token: data.access_token, status: res.status };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    console.error('[sparkstep-webhook] LINE Stateless Token request failed:', error);
    return { error };
  }
}

export interface LineWebhookSource {
  type?: string;
  userId?: string;
}

export interface LineWebhookEvent {
  type: 'follow' | 'message' | 'postback' | string;
  replyToken?: string;
  source?: LineWebhookSource;
  message?: {
    type?: string;
    text?: string;
  };
  postback?: {
    data?: string;
  };
}

export interface LineWebhookBody {
  destination?: string;
  events?: LineWebhookEvent[];
}

export interface LineReplyPayload {
  replyToken: string;
  messages: Array<Record<string, unknown>>;
}

export interface WebhookResult {
  ok: boolean;
  mode: 'simulator' | 'line_live';
  pushCalls: 0;
  replyCount: number;
  replies: SimulatorChatMessage[];
  lineReplies: LineReplyPayload[];
  lineApiStatus?: number;
  lineApiError?: string;
  updatedVarkMode?: VarkMode;
  deleted?: boolean;
  deletedUser?: boolean;
}

const PRESET_TOPIC_SHORT_LABELS: Record<string, string> = {
  'personal-finance-503020': 'การเงิน 50/30/20',
  'sleep-quality-101': 'นอนหลับคุณภาพ',
  'active-listening': 'ศิลปะการฟัง',
  'focus-pomodoro': 'โฟกัส 25 นาที'
};

function topicQuickReplies(): SimulatorQuickReply[] {
  return PRESET_TOPICS.map((t) => ({
    label: (PRESET_TOPIC_SHORT_LABELS[t.id] ?? t.title).slice(0, 20),
    actionData: `action=pick_topic&topicId=${t.id}`
  }));
}

function skipQuizQuickReplies(): SimulatorQuickReply[] {
  return [{ label: 'ข้ามไปเลือกหัวข้อเลย', actionData: 'action=skip_vark_quiz' }];
}

function varkQuizQuickReplies(questionNumber: 1 | 2 | 3): SimulatorQuickReply[] {
  return [
    { label: 'ภาพ / แผนภาพ', actionData: `action=quiz&q=${questionNumber}&ans=V` },
    { label: 'ฟังเล่า / ตัวอย่าง', actionData: `action=quiz&q=${questionNumber}&ans=A` },
    { label: 'อ่านสรุป 3 บรรทัด', actionData: `action=quiz&q=${questionNumber}&ans=R` },
    { label: 'ลองทำ / จับคู่', actionData: `action=quiz&q=${questionNumber}&ans=K` },
    { label: 'ข้ามแบบทดสอบ', actionData: 'action=skip_vark_quiz' }
  ];
}


function makeBotTextMessage(
  text: string,
  quickReplies?: SimulatorQuickReply[]
): {
  sim: SimulatorChatMessage;
  line: Record<string, unknown>;
} {
  const safeQuickReplies = quickReplies?.slice(0, 13).map((q) => ({
    ...q,
    label: q.label.slice(0, 20)
  }));

  const sim: SimulatorChatMessage = {
    id: `bot_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    sender: 'bot',
    type: 'text',
    text,
    quickReplies: safeQuickReplies,
    timestamp: new Date().toISOString()
  };

  const line = attachQuickReply({ type: 'text', text }, safeQuickReplies);
  return { sim, line };
}


function parsePostbackData(data: string): URLSearchParams {
  const cleaned = data.trim().replace(/^\?/, '');
  return new URLSearchParams(cleaned);
}

function isVarkMode(val: string): val is VarkMode {
  return val === 'V' || val === 'A' || val === 'R' || val === 'K';
}

function tallyVarkAnswers(answers: VarkMode[]): VarkMode {
  if (answers.length === 0) return 'V';
  const counts: Record<VarkMode, number> = { V: 0, A: 0, R: 0, K: 0 };
  for (const ans of answers) {
    counts[ans] += 1;
  }
  let winner: VarkMode = answers[answers.length - 1];
  let bestCount = counts[winner];
  for (const ans of answers) {
    if (counts[ans] > bestCount) {
      bestCount = counts[ans];
      winner = ans;
    }
  }
  return winner;
}

/**
 * Normalizes LINE source.userId so LINE OA Chat and LIFF share the exact same D1 userHash.
 */
export async function normalizeWebhookUserHash(rawUserId?: string): Promise<string> {
  const trimmed = rawUserId?.trim();
  if (!trimmed) return 'u_demo_line_user';
  if (trimmed.startsWith('u_demo_')) return trimmed;

  const encoded = new TextEncoder().encode(trimmed);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join(
    ''
  );
  return `u_line_${hex.slice(0, 16)}`;
}

/**
 * Verifies LINE Webhook X-Line-Signature (HMAC-SHA256 base64) via Web Crypto API.
 */
export async function verifyLineSignature(
  rawBody: string,
  signatureHeader: string | undefined,
  channelSecret: string
): Promise<boolean> {
  if (!signatureHeader) return false;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(channelSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(rawBody));
  const bytes = new Uint8Array(sigBuffer);
  let binary = '';
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  const expected = btoa(binary);
  return expected === signatureHeader.trim();
}

function isCommandOrGreeting(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    !text ||
    lower === 'สวัสดี' ||
    lower === 'hi' ||
    lower === 'hello' ||
    lower === 'เริ่ม' ||
    lower === 'start' ||
    lower === 'menu' ||
    text === 'เมนู' ||
    text.includes('เริ่มภารกิจ')
  );
}

function missionPlanTitle(mission: MissionTagPayload): string {
  return mission.roadmapTopicTitle || extractBaseRoadmapTitle(mission.tags['[[TOPIC_TITLE]]']);
}

/**
 * Triggers LINE's free Typing/Loading Indicator (•••) via /v2/bot/chat/loading/start.
 * 0 quota (NOT Push); best-effort with 1.2s timeout so it never blocks replies.
 */
export async function startLineLoadingAnimation(
  chatId: string,
  loadingSeconds: number,
  accessToken: string,
  fetchImpl: typeof fetch = fetch
): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1200);
  try {
    await fetchImpl('https://api.line.me/v2/bot/chat/loading/start', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`
      },
      signal: controller.signal,
      body: JSON.stringify({
        chatId,
        loadingSeconds
      })
    });
  } catch {
    // Non-blocking best-effort indicator
  } finally {
    clearTimeout(timer);
  }
}

/** STRICT REPLY-ONLY ARCHITECTURE: ONLY /v2/bot/message/reply is allowed. */
async function deliverLineReplies(params: {
  lineReplies: LineReplyPayload[];
  env?: WorkerEnv;
  fetchImpl: typeof fetch;
  tokenResult?: ResolveLineTokenResult;
}): Promise<{ lineApiStatus?: number; lineApiError?: string }> {
  const deliverable = params.lineReplies.filter(
    (payload) => payload.replyToken && payload.replyToken !== 'sim_reply_token'
  );
  if (deliverable.length === 0) return {};

  const resolved = params.tokenResult?.token
    ? params.tokenResult
    : await resolveLineAccessToken(params.env, params.fetchImpl);
  if (!resolved.token) {
    return {
      lineApiStatus: resolved.status,
      lineApiError: resolved.error ?? 'Failed to resolve LINE access token'
    };
  }

  let lineApiStatus: number | undefined;
  let lineApiError: string | undefined;
  for (const payload of deliverable) {
    try {
      const res = await params.fetchImpl('https://api.line.me/v2/bot/message/reply', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resolved.token}`
        },
        body: JSON.stringify(payload)
      });
      lineApiStatus = res.status;
      if (!res.ok) {
        const errBody = await res.text().catch(() => res.statusText);
        lineApiError = errBody || `HTTP ${res.status}`;
        console.error('[sparkstep-webhook] LINE Reply API error:', res.status, lineApiError);
      }
    } catch (err) {
      lineApiError = err instanceof Error ? err.message : String(err);
      console.error('[sparkstep-webhook] LINE Reply API request failed:', lineApiError);
    }
  }
  return { lineApiStatus, lineApiError };
}

/** Tells the learner the database is unavailable. Touches no storage. */
export async function handleStorageOutage(params: {
  body: LineWebhookBody;
  env?: WorkerEnv;
  isSimulator: boolean;
  fetchImpl?: typeof fetch;
}): Promise<WebhookResult> {
  const live = !params.isSimulator && hasLineMessagingCreds(params.env);
  const events = (Array.isArray(params.body.events) ? params.body.events : []).filter((event) =>
    ['follow', 'message', 'postback'].includes(event.type)
  );
  const bundles = events.map((event) => ({
    replyToken: event.replyToken?.trim() || 'sim_reply_token',
    message: makeBotTextMessage('ตอนนี้ระบบเก็บข้อมูลใช้งานไม่ได้ชั่วคราว รอสักครู่แล้วลองส่งใหม่อีกครั้งนะ')
  }));
  const lineReplies = bundles.map((b) => ({ replyToken: b.replyToken, messages: [b.message.line] }));
  const delivery = live
    ? await deliverLineReplies({
        lineReplies,
        env: params.env,
        fetchImpl: params.fetchImpl ?? fetch
      })
    : {};
  return {
    ok: false,
    mode: live ? 'line_live' : 'simulator',
    pushCalls: 0,
    replyCount: bundles.length,
    replies: bundles.map((b) => b.message.sim),
    lineReplies,
    ...delivery
  };
}

/**
 * Processes LINE OA Webhook events strictly using Reply-Only architecture (pushCalls: 0).
 * Never calls /v2/bot/message/push, /multicast, /broadcast, or /narrowcast.
 */
export async function handleLineWebhook(params: {
  body: LineWebhookBody;
  storage: StorageAdapter;
  env?: WorkerEnv;
  isSimulator: boolean;
  requestUrl?: string;
  fetchImpl?: typeof fetch;
  forceFallback?: boolean;
}): Promise<WebhookResult> {
  const events = Array.isArray(params.body.events) ? params.body.events : [];
  const replies: SimulatorChatMessage[] = [];
  const lineReplies: LineReplyPayload[] = [];
  let updatedVarkMode: VarkMode | undefined;
  let deletedUser = false;

  const hasCreds = hasLineMessagingCreds(params.env);
  const shouldCallLineApi = !params.isSimulator && hasCreds;
  const fetchImpl = params.fetchImpl ?? fetch;

  let resolvedToken: string | undefined;
  let tokenErrorStatus: number | undefined;
  let tokenErrorMsg: string | undefined;

  if (shouldCallLineApi && events.length > 0) {
    const tokenRes = await resolveLineAccessToken(params.env, fetchImpl);
    resolvedToken = tokenRes.token;
    tokenErrorStatus = tokenRes.status;
    tokenErrorMsg = tokenRes.error;

    const firstChatId = events[0]?.source?.userId?.trim();
    if (resolvedToken && firstChatId) {
      await startLineLoadingAnimation(firstChatId, 20, resolvedToken, fetchImpl);
    }
  }

  const startPdpaFlow = async (
    userHash: string,
    eventBundles: Array<{ sim: SimulatorChatMessage; line: Record<string, unknown> }>
  ) => {
    await params.storage.upsertChatSession({
      userHash,
      state: 'awaiting_pdpa',
      quizAnswers: [],
      activeMission: null
    });
    eventBundles.push(
      makeBotFlexMessage(
        'ขอความยินยอมการใช้ข้อมูลส่วนบุคคล (PDPA) · 1st-ep',
        buildPdpaFlexMessage(params.env, params.requestUrl)
      )
    );
  };

  const sendLearningGuide = async (
    userHash: string,
    eventBundles: Array<{ sim: SimulatorChatMessage; line: Record<string, unknown> }>
  ) => {
    await params.storage.upsertChatSession({
      userHash,
      state: 'learning_guide',
      quizAnswers: [],
      activeMission: null
    });
    eventBundles.push(
      makeBotFlexMessage(
        '1st-ep · เครื่องมือเรียนรู้สั้น ๆ ใน 3 นาที ในรูปแบบที่เข้าใจง่ายสำหรับคุณ',
        buildWelcomeIntroFlexMessage(params.env, params.requestUrl),
        skipQuizQuickReplies()
      )
    );
  };

  const sendTopicPicker = async (
    userHash: string,
    varkMode: VarkMode,
    introText: string,
    eventBundles: Array<{ sim: SimulatorChatMessage; line: Record<string, unknown> }>
  ) => {
    await params.storage.upsertChatSession({
      userHash,
      state: 'choosing_topic',
      quizAnswers: [],
      activeMission: null
    });
    if (introText.trim()) {
      eventBundles.push(makeBotTextMessage(introText));
    }
    eventBundles.push(
      makeBotFlexMessage(
        'เริ่มเรียนต่อยังไง? ทำตาม 3 ขั้นตอนนี้ได้เลย',
        buildHowToLearnGuideFlexMessage(params.env, params.requestUrl)
      )
    );
    eventBundles.push(
      makeBotFlexMessage(
        `เลือกบทเรียน 3 นาที (${VARK_LABELS[varkMode]}) หรือพิมพ์หัวข้อที่อยากเรียน`,
        buildTopicCarouselFlexMessage(varkMode),
        topicQuickReplies()
      )
    );
  };

  const aiConsentMessage = () =>
    makeBotFlexMessage('ให้ AI ช่วยทำบทเรียนไหม', buildAiConsentFlexMessage(), [
      { label: 'ให้ AI ช่วย', actionData: 'action=set_ai&on=1' },
      { label: 'ไม่ใช้ AI', actionData: 'action=set_ai&on=0' }
    ]);

  /** Asked once on its own: the PDPA card does not mention AI. Until answered, no text goes to AI. */
  const askAiConsent = async (
    userHash: string,
    eventBundles: Array<{ sim: SimulatorChatMessage; line: Record<string, unknown> }>
  ) => {
    await params.storage.upsertChatSession({
      userHash,
      state: 'choosing_topic',
      quizAnswers: [],
      activeMission: null
    });
    eventBundles.push(aiConsentMessage());
  };

  const loadRoadmap = (userHash: string, topicId: string, topicTitle: string) =>
    buildLearningRoadmap({
      topicId,
      topicTitle,
      userHash,
      storage: params.storage,
      env: params.env,
      fetchImpl: params.fetchImpl
    }).then((res) => res.roadmap);

  const pushPlanCompleted = (
    topicTitle: string,
    eventBundles: Array<{ sim: SimulatorChatMessage; line: Record<string, unknown> }>
  ) => {
    eventBundles.push(
      makeBotTextMessage(`เก่งมาก! คุณเรียนเรื่อง "${topicTitle}" ครบทุกด่านแล้ว เลือกเรื่องใหม่ต่อได้เลย`, [
        { label: 'เลือกหัวข้อใหม่', actionData: 'action=start_mission' },
        { label: 'คลังสรุปการเรียน', actionData: 'action=open_portfolio' }
      ])
    );
  };

  const refuseTopic = async (
    userHash: string,
    reason: string | undefined,
    eventBundles: Array<{ sim: SimulatorChatMessage; line: Record<string, unknown> }>
  ) => {
    await params.storage.upsertChatSession({
      userHash,
      state: 'choosing_topic',
      quizAnswers: [],
      activeMission: null
    });
    eventBundles.push(
      makeBotTextMessage(
        reason || 'หัวข้อนี้ไม่เหมาะสม กรุณาเลือกหัวข้อใหม่ครับ',
        topicQuickReplies()
      )
    );
  };

  const dispatchTopicMission = async (paramsMission: {
    userHash: string;
    varkMode: VarkMode;
    aiAllowed: boolean;
    topicId?: string;
    customTopic?: string;
    eventBundles: Array<{ sim: SimulatorChatMessage; line: Record<string, unknown> }>;
  }) => {
    const topic = routeCurriculum({
      topicId: paramsMission.topicId,
      customTopic: paramsMission.customTopic,
      varkMode: paramsMission.varkMode
    });

    if (!topic.safetyPassed) {
      await refuseTopic(paramsMission.userHash, topic.safetyReason, paramsMission.eventBundles);
      return;
    }

    const roadmap = await loadRoadmap(paramsMission.userHash, topic.topicId, topic.topicTitle);
    await dispatchRoadmapLevel({ ...paramsMission, roadmap });
  };

  /** Starts the plan's current level, or level 1 as a review when the plan is finished. */
  const dispatchRoadmapLevel = async (paramsMission: {
    userHash: string;
    varkMode: VarkMode;
    aiAllowed: boolean;
    roadmap: RoadmapResponse['roadmap'];
    eventBundles: Array<{ sim: SimulatorChatMessage; line: Record<string, unknown> }>;
  }) => {
    const { roadmap } = paramsMission;
    const level = roadmap.steps.find((s) => s.status === 'current') ?? roadmap.steps[0];
    const route = routeCurriculum({
      topicId: roadmap.topicId,
      // The safety check measures plan title + topic together (180 max), so a long title is sent once.
      customTopic: roadmap.topicTitle.length < 90 ? roadmap.topicTitle : undefined,
      varkMode: paramsMission.varkMode,
      roadmapTopicId: roadmap.topicId,
      roadmapTopicTitle: roadmap.topicTitle,
      roadmapStep: level.step,
      roadmapStepTitle: level.title,
      roadmapStepGoal: level.goal,
      previousSteps: roadmap.steps
        .filter((s) => s.step < level.step)
        .map(({ step, title, goal }) => ({ step, title, goal })),
      searchQuery: roadmap.topicTitle
    });
    if (!route.safetyPassed) {
      await refuseTopic(paramsMission.userHash, route.safetyReason, paramsMission.eventBundles);
      return;
    }

    const mission = await fillMissionTags(route, {
      env: params.env,
      storage: params.storage,
      fetchImpl: params.fetchImpl,
      forceFallback: params.forceFallback || !paramsMission.aiAllowed
    });

    await params.storage.upsertChatSession({
      userHash: paramsMission.userHash,
      state: 'awaiting_proof',
      quizAnswers: [],
      activeMission: mission
    });

    paramsMission.eventBundles.push(
      makeBotFlexMessage(
        `บทเรียน ${mission.tags['[[ESTIMATED_MIN]]']} นาที: ${mission.tags['[[TOPIC_TITLE]]']}`,
        buildMissionFlexMessage(mission, params.env),
        [
          { label: 'เปลี่ยนหัวข้อ', actionData: 'action=start_mission' },
          { label: 'เปลี่ยนสไตล์เรียน', actionData: 'action=vark_menu' }
        ]
      )
    );
  };

  for (const event of events) {
    const userHash = await normalizeWebhookUserHash(event.source?.userId);
    const replyToken = event.replyToken?.trim() || 'sim_reply_token';
    const eventBundles: Array<{
      sim: SimulatorChatMessage;
      line: Record<string, unknown>;
    }> = [];

    const [existingUser, session] = await Promise.all([
      params.storage.getUser(userHash),
      params.storage.getChatSession(userHash)
    ]);
    const aiAllowed = allowsAi(existingUser);

    if (event.type === 'follow') {
      if (!existingUser) {
        await startPdpaFlow(userHash, eventBundles);
      } else {
        await sendTopicPicker(
          userHash,
          existingUser.varkMode,
          '',
          eventBundles
        );
      }
    } else if (event.type === 'postback') {
      const search = parsePostbackData(event.postback?.data || '');
      const action = search.get('action') || '';

      if (action === 'pdpa_policy') {
        eventBundles.push(
          makeBotTextMessage(
            'เราดูแลข้อมูลของคุณแบบนี้\n1) เก็บเท่าที่จำเป็น ไม่เกิน 90 วัน\n2) ซ่อนเบอร์โทรและอีเมลให้ก่อนบันทึก\n3) ถ้าคุณยินยอมเท่านั้น จะส่งหัวข้อและสรุปที่ซ่อนข้อมูลส่วนตัวแล้วไปให้ AI ผ่านผู้ให้บริการภายนอก (OpenRouter และ Google Gemini)\n4) เสียงอ่านบทเรียนใช้บริการของ Microsoft และ Google\n5) ลบข้อมูลทั้งหมดได้ทุกเมื่อ',
            [
              { label: 'ยินยอมและไปต่อ', actionData: 'action=pdpa_accept' },
              { label: 'ลบข้อมูลทั้งหมด', actionData: 'action=pdpa_delete' }
            ]
          )
        );
      } else if (action === 'pdpa_accept') {
        await sendLearningGuide(userHash, eventBundles);
      } else if (action === 'start_vark_quiz') {
        await params.storage.upsertChatSession({
          userHash,
          state: 'quiz_1',
          quizAnswers: [],
          activeMission: null
        });
        eventBundles.push(
          makeBotFlexMessage(
            `ค้นหาสไตล์การเรียน (1/3):${quizQuestionText(1)}`,
            buildVarkQuizFlexMessage(1, params.env, params.requestUrl),
            varkQuizQuickReplies(1)
          )
        );
      } else if (action === 'skip_vark_quiz') {
        const defaultMode: VarkMode = existingUser?.varkMode ?? 'V';
        if (!existingUser) {
          await params.storage.upsertUser({
            userHash,
            varkMode: defaultMode,
            consentCore: true,
            consentAi: false,
            consentAnalytics: false
          });
          updatedVarkMode = defaultMode;
          await askAiConsent(userHash, eventBundles);
        } else {
          await sendTopicPicker(userHash, defaultMode, '', eventBundles);
        }
      } else if (action === 'quiz') {
        const q = search.get('q') || '';
        const ansRaw = (search.get('ans') || '').toUpperCase();
        const ans: VarkMode = isVarkMode(ansRaw) ? ansRaw : 'V';
        const prevAnswers: VarkMode[] = session?.quizAnswers ?? [];

        if (q === '1') {
          await params.storage.upsertChatSession({
            userHash,
            state: 'quiz_2',
            quizAnswers: [ans],
            activeMission: null
          });
          eventBundles.push(
            makeBotFlexMessage(
              `ค้นหาสไตล์การเรียน (2/3):${quizQuestionText(2)}`,
              buildVarkQuizFlexMessage(2, params.env, params.requestUrl),
              varkQuizQuickReplies(2)
            )
          );
        } else if (q === '2') {
          await params.storage.upsertChatSession({
            userHash,
            state: 'quiz_3',
            quizAnswers: [...prevAnswers.slice(0, 1), ans],
            activeMission: null
          });
          eventBundles.push(
            makeBotFlexMessage(
              `ค้นหาสไตล์การเรียน (3/3):${quizQuestionText(3)}`,
              buildVarkQuizFlexMessage(3, params.env, params.requestUrl),
              varkQuizQuickReplies(3)
            )
          );
        } else {
          const allAnswers: VarkMode[] = [...prevAnswers.slice(0, 2), ans];
          const varkMode = tallyVarkAnswers(allAnswers);
          await params.storage.upsertUser({
            userHash,
            varkMode,
            consentCore: true,
            // Retaking the quiz keeps earlier choices.
            consentAi: existingUser?.consentAi ?? false,
            consentAnalytics: existingUser?.consentAnalytics ?? false
          });
          updatedVarkMode = varkMode;
          if (existingUser) {
            await sendTopicPicker(userHash, varkMode, '', eventBundles);
          } else {
            await askAiConsent(userHash, eventBundles);
          }
        }
      } else if (action === 'ai_menu') {
        if (!existingUser) {
          await startPdpaFlow(userHash, eventBundles);
        } else {
          eventBundles.push(aiConsentMessage());
        }
      } else if (action === 'set_ai') {
        if (!existingUser) {
          await startPdpaFlow(userHash, eventBundles);
        } else {
          const consentAi = search.get('on') === '1';
          await params.storage.upsertUser({
            userHash,
            varkMode: existingUser.varkMode,
            consentCore: existingUser.consentCore,
            consentAi
          });
          await sendTopicPicker(
            userHash,
            existingUser.varkMode,
            consentAi
              ? 'ตั้งค่าแล้ว AI จะช่วยทำบทเรียนและอ่านสรุปให้ เปลี่ยนได้ทุกเมื่อที่เมนูจัดการข้อมูล'
              : 'ตั้งค่าแล้ว เราจะใช้บทเรียนที่เตรียมไว้ และไม่ส่งข้อความของคุณให้ AI เปลี่ยนได้ทุกเมื่อที่เมนูจัดการข้อมูล',
            eventBundles
          );
        }
      } else if (action === 'start_mission') {
        if (!existingUser) {
          await startPdpaFlow(userHash, eventBundles);
        } else {
          await sendTopicPicker(userHash, existingUser.varkMode, '', eventBundles);
        }
      } else if (action === 'pick_topic') {
        const topicId = search.get('topicId') || PRESET_TOPICS[0].id;
        const varkMode = existingUser?.varkMode ?? 'V';
        await dispatchTopicMission({
          userHash,
          varkMode,
          aiAllowed,
          topicId,
          eventBundles
        });
      } else if (action === 'next_level') {
        const lastMission = session?.activeMission;
        if (!existingUser) {
          await startPdpaFlow(userHash, eventBundles);
        } else if (!lastMission) {
          await sendTopicPicker(userHash, existingUser.varkMode, '', eventBundles);
        } else {
          const roadmap = await loadRoadmap(
            userHash,
            lastMission.roadmapTopicId || lastMission.topicId,
            missionPlanTitle(lastMission)
          );
          if (roadmap.steps.every((s) => s.status === 'done')) {
            pushPlanCompleted(roadmap.topicTitle, eventBundles);
          } else {
            await dispatchRoadmapLevel({
              userHash,
              varkMode: existingUser.varkMode,
              aiAllowed,
              roadmap,
              eventBundles
            });
          }
        }
      } else if (action === 'open_portfolio') {
        const proofs = await params.storage.listProofsByUser(userHash);
        if (proofs.length === 0) {
          eventBundles.push(
            makeBotTextMessage(
              'ยังไม่มีการ์ดสรุปการเรียนในคลัง ลองเริ่มบทเรียนแรก 3 นาทีแล้วสรุป 1 บรรทัดดูสิ!',
              [{ label: 'เริ่มภารกิจ 3 นาที', actionData: 'action=start_mission' }]
            )
          );
        } else {
          eventBundles.push(
            makeBotFlexMessage(
              `คลังสรุปการเรียน (${proofs.length} ชิ้น)`,
              buildPortfolioCarouselFlexMessage(proofs, params.env),
              [{ label: 'เรียนเรื่องถัดไป', actionData: 'action=start_mission' }]
            )
          );
        }
      } else if (action === 'vark_menu') {
        const current = existingUser?.varkMode ?? 'V';
        eventBundles.push(
          makeBotFlexMessage(
            `เปลี่ยนสไตล์การเรียน (ปัจจุบัน: ${VARK_LABELS[current]})`,
            buildVarkMenuFlexMessage(current)
          )
        );
      } else if (action === 'set_vark') {
        const rawMode = (search.get('mode') || '').toUpperCase();
        if (isVarkMode(rawMode)) {
          await params.storage.updateUserVark(userHash, rawMode);
          updatedVarkMode = rawMode;
          eventBundles.push(
            makeBotTextMessage(
              `เปลี่ยนเป็น${VARK_LABELS[rawMode]}แล้ว บทเรียนถัดไปจะมาในแบบนี้`,
              [{ label: 'เริ่มภารกิจ 3 นาที', actionData: 'action=start_mission' }]
            )
          );
        } else {
          eventBundles.push(makeBotTextMessage('รูปแบบการเรียนไม่ถูกต้อง กรุณาเลือกใหม่อีกครั้ง'));
        }
      } else if (action === 'pdpa_menu') {
        eventBundles.push(
          makeBotFlexMessage(
            'จัดการข้อมูลส่วนตัวของคุณ',
            buildPdpaMenuFlexMessage(params.env)
          )
        );
      } else if (action === 'pdpa_delete') {
        await params.storage.deleteUserAndData(userHash);
        deletedUser = true;
        eventBundles.push(
          makeBotTextMessage(
            'ลบข้อมูลทั้งหมดของคุณแล้ว (ทั้งโปรไฟล์ ประวัติแชท และคลังสรุปการเรียน) ถ้าอยากเริ่มใหม่ กดยินยอมอีกครั้งได้ทุกเมื่อ',
            [{ label: 'เริ่มใหม่อีกครั้ง', actionData: 'action=start_mission' }]
          )
        );
      } else {
        eventBundles.push(
          makeBotTextMessage(
            'เลือกเมนูด้านล่างได้เลยครับ: เริ่มบทเรียน, คลังสรุปการเรียน, เปลี่ยนสไตล์การเรียน หรือ จัดการข้อมูลของฉัน',
            [{ label: 'เริ่มภารกิจ 3 นาที', actionData: 'action=start_mission' }]
          )
        );
      }
    } else if (event.type === 'message') {
      const text = event.message?.text?.trim() || '';
      const lower = text.toLowerCase();

      if (lower.includes('vark') || lower.includes('เปลี่ยนโหมด') || text === 'โหมด') {
        const current = existingUser?.varkMode ?? 'V';
        eventBundles.push(
          makeBotFlexMessage(
            `เปลี่ยนสไตล์การเรียน (ปัจจุบัน: ${VARK_LABELS[current]})`,
            buildVarkMenuFlexMessage(current)
          )
        );
      } else if (
        lower.includes('pdpa') ||
        text.includes('ลบข้อมูล') ||
        text.includes('จัดการข้อมูล')
      ) {
        eventBundles.push(
          makeBotFlexMessage(
            'จัดการข้อมูลส่วนตัวของคุณ',
            buildPdpaMenuFlexMessage(params.env)
          )
        );
      } else if (
        lower.includes('skill proof') ||
        text.includes('คลัง') ||
        lower === 'portfolio'
      ) {
        const proofs = await params.storage.listProofsByUser(userHash);
        if (proofs.length === 0) {
          eventBundles.push(
            makeBotTextMessage(
              'ยังไม่มีการ์ดสรุปการเรียนในคลัง ลองเริ่มบทเรียนแรก 3 นาทีแล้วสรุป 1 บรรทัดดูสิ!',
              [{ label: 'เริ่มภารกิจ 3 นาที', actionData: 'action=start_mission' }]
            )
          );
        } else {
          eventBundles.push(
            makeBotFlexMessage(
              `คลังสรุปการเรียน (${proofs.length} ชิ้น)`,
              buildPortfolioCarouselFlexMessage(proofs, params.env),
              [{ label: 'เรียนเรื่องถัดไป', actionData: 'action=start_mission' }]
            )
          );
        }
      } else if (!existingUser) {
        if (session?.state === 'learning_guide') {
          await sendLearningGuide(userHash, eventBundles);
        } else if (session?.state === 'quiz_1' || session?.state === 'quiz_2' || session?.state === 'quiz_3') {
          const step: 1 | 2 | 3 =
            session.state === 'quiz_1' ? 1 : session.state === 'quiz_2' ? 2 : 3;
          eventBundles.push(
            makeBotFlexMessage(
              `ค้นหาสไตล์การเรียน (${step}/3): ${quizQuestionText(step)}`,
              buildVarkQuizFlexMessage(step),
              skipQuizQuickReplies()
            )
          );
        } else {
          await startPdpaFlow(userHash, eventBundles);
        }
      } else if (
        session?.state === 'awaiting_proof' &&
        session.activeMission &&
        !isCommandOrGreeting(text)
      ) {
        const mission = session.activeMission;
        const artifact = await auditProofSubmissionAsync(
          {
            userHash,
            missionId: mission.missionId,
            topicTitle: mission.tags['[[TOPIC_TITLE]]'],
            templateType: mission.templateType,
            varkMode: mission.varkMode,
            summaryText: text
          },
          {
            env: params.env,
            fetchImpl: params.fetchImpl,
            activeMission: mission,
            forceFallback: !aiAllowed
          }
        );
        if (!artifact.passed) {
          eventBundles.push(
            makeBotTextMessage(`${maskRedactionTags(artifact.auditorFeedback)}\n\nพิมพ์สรุปใหม่ส่งมาได้เลย`, [
              { label: 'เปลี่ยนหัวข้อ', actionData: 'action=start_mission' },
              { label: 'เปลี่ยนสไตล์เรียน', actionData: 'action=vark_menu' }
            ])
          );
        } else {
          const planTopicId = mission.roadmapTopicId || mission.topicId;
          const planTitle = missionPlanTitle(mission);
          artifact.topicId = planTopicId;
          artifact.roadmapTopicId = planTopicId;
          artifact.roadmapTopicTitle = planTitle;
          artifact.roadmapStep = mission.roadmapStep;

          await params.storage.saveProof(artifact);
          await params.storage.incrementUserStreak(userHash);
          // Keep the lesson so "next level" knows which plan to continue.
          await params.storage.upsertChatSession({
            userHash,
            state: 'idle',
            quizAnswers: [],
            activeMission: mission
          });

          const roadmap = await loadRoadmap(userHash, planTopicId, planTitle);
          const nextLevel = roadmap.steps.find((s) => s.status === 'current');

          eventBundles.push(makeBotTextMessage(maskRedactionTags(artifact.auditorFeedback)));
          eventBundles.push(
            makeBotFlexMessage(
              `การ์ดสรุปการเรียน: ${artifact.topicTitle}`,
              artifact.flexMessage,
              [
                ...(nextLevel
                  ? [{ label: `ไปด่าน ${nextLevel.step}`, actionData: 'action=next_level' }]
                  : []),
                { label: 'เปลี่ยนหัวข้อ', actionData: 'action=start_mission' },
                { label: 'คลังสรุปการเรียน', actionData: 'action=open_portfolio' },
                { label: 'เปลี่ยนสไตล์เรียน', actionData: 'action=vark_menu' }
              ]
            )
          );
          if (!nextLevel) pushPlanCompleted(roadmap.topicTitle, eventBundles);
        }
      } else if (isCommandOrGreeting(text)) {
        await sendTopicPicker(userHash, existingUser.varkMode, '', eventBundles);
      } else {
        await dispatchTopicMission({
          userHash,
          varkMode: existingUser.varkMode,
          aiAllowed,
          customTopic: text,
          eventBundles
        });
      }
    }

    if (eventBundles.length > 0) {
      const capped = eventBundles.slice(0, 5);
      for (const b of capped) {
        replies.push(b.sim);
      }
      lineReplies.push({
        replyToken,
        messages: capped.map((b) => b.line)
      });
    }
  }

  const { lineApiStatus, lineApiError } = shouldCallLineApi
    ? await deliverLineReplies({
        lineReplies,
        env: params.env,
        fetchImpl,
        tokenResult: { token: resolvedToken, status: tokenErrorStatus, error: tokenErrorMsg }
      })
    : {};

  return {
    ok: true,
    mode: shouldCallLineApi ? 'line_live' : 'simulator',
    pushCalls: 0,
    replyCount: replies.length,
    replies,
    lineReplies,
    ...(lineApiStatus !== undefined ? { lineApiStatus } : {}),
    ...(lineApiError !== undefined ? { lineApiError } : {}),
    updatedVarkMode,
    deleted: deletedUser,
    deletedUser
  };
}
