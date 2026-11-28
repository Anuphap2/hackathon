import {
  PRESET_TOPICS,
  type MissionTagPayload,
  type ProofArtifact,
  type SimulatorChatMessage,
  type SimulatorQuickReply,
  type VarkMode
} from '@sparkstep/shared';
import { routeCurriculum } from './agents/curriculumRouter.js';
import { auditProofSubmissionAsync } from './agents/proofAuditor.js';
import { fillMissionTags } from './agents/tagFiller.js';
import type { StorageAdapter } from './db.js';
import type { WorkerEnv } from './env.js';
import { getEnvValue, hasLineMessagingCreds } from './env.js';

import {
  attachQuickReply,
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
  quizQuestionText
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

const VARK_LABELS: Record<VarkMode, string> = {
  V: 'สายดูภาพ (V)',
  A: 'สายฟังเล่า (A)',
  R: 'สายอ่านสรุป (R)',
  K: 'สายลองทำจริง (K)'
};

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
    { label: 'V · ภาพ/แผนภาพ', actionData: `action=quiz&q=${questionNumber}&ans=V` },
    { label: 'A · ฟังเล่า/ตัวอย่าง', actionData: `action=quiz&q=${questionNumber}&ans=A` },
    { label: 'R · อ่านสรุป 3 บรรทัด', actionData: `action=quiz&q=${questionNumber}&ans=R` },
    { label: 'K · ลองทำ/จับคู่', actionData: `action=quiz&q=${questionNumber}&ans=K` },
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
        'เริ่มเรียนต่อยังไง? ทำตาม 3 ขั้นตอนนี้ได้เลย! · 1st-ep',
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

  const dispatchTopicMission = async (paramsMission: {
    userHash: string;
    varkMode: VarkMode;
    topicId?: string;
    customTopic?: string;
    eventBundles: Array<{ sim: SimulatorChatMessage; line: Record<string, unknown> }>;
  }) => {
    const route = routeCurriculum({
      topicId: paramsMission.topicId,
      customTopic: paramsMission.customTopic,
      varkMode: paramsMission.varkMode
    });

    if (!route.safetyPassed) {
      await params.storage.upsertChatSession({
        userHash: paramsMission.userHash,
        state: 'choosing_topic',
        quizAnswers: [],
        activeMission: null
      });
      paramsMission.eventBundles.push(
        makeBotTextMessage(
          route.safetyReason || 'หัวข้อนี้ไม่เหมาะสม กรุณาเลือกหัวข้อใหม่ครับ',
          topicQuickReplies()
        )
      );
      return;
    }

    const mission = await fillMissionTags(route, {
      env: params.env,
      storage: params.storage,
      fetchImpl: params.fetchImpl,
      forceFallback: params.forceFallback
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
            'ความคุ้มครองข้อมูลของคุณ: 1) เก็บข้อมูลเท่าที่จำเป็นเพียง 90 วัน 2) ซ่อนข้อมูลส่วนตัวให้อัตโนมัติ (เช่น เบอร์โทร/อีเมล) ก่อนบันทึก 3) ไม่นำข้อมูลของคุณไปใช้ฝึกสอนระบบ 4) ลบข้อมูลทั้งหมดของคุณได้ทันทีทุกเมื่อ',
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
            `แบบทดสอบ VARK (1/3): ${quizQuestionText(1)}`,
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
            consentAi: true,
            consentAnalytics: false
          });
          updatedVarkMode = defaultMode;
        }
        await sendTopicPicker(userHash, defaultMode, '', eventBundles);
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
              `แบบทดสอบ VARK (2/3): ${quizQuestionText(2)}`,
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
              `แบบทดสอบ VARK (3/3): ${quizQuestionText(3)}`,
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
            consentAi: true,
            consentAnalytics: false
          });
          updatedVarkMode = varkMode;
          await sendTopicPicker(
            userHash,
            varkMode,
            `รู้สไตล์การเรียนของคุณแล้ว! คุณคือ ${VARK_LABELS[varkMode]}\nเลือกบทเรียน 3 นาทีจากการ์ดด้านล่าง หรือพิมพ์เรื่องที่อยากเรียนส่งมาได้เลย`,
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
          topicId,
          eventBundles
        });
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
              `เปลี่ยนเป็น ${VARK_LABELS[rawMode]} เรียบร้อย! บทเรียนถัดไปจะปรับรูปแบบให้เข้ากับคุณทันที`,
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
            'ลบข้อมูลทั้งหมดของคุณได้ทันทีเรียบร้อยแล้ว (ทั้งโปรไฟล์ ประวัติแชท และคลังสรุปการเรียน) หากต้องการเริ่มต้นใหม่สามารถกดยินยอมอีกครั้งได้ทุกเมื่อ',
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
            activeMission: mission
          }
        );
        await params.storage.saveProof(artifact);
        await params.storage.incrementUserStreak(userHash);
        await params.storage.upsertChatSession({
          userHash,
          state: 'idle',
          quizAnswers: [],
          activeMission: null
        });

        const piiNote =
          artifact.redactedPiiTypes.length > 0
            ? `ซ่อนข้อมูลส่วนตัวให้อัตโนมัติ (${artifact.redactedPiiTypes.join(', ')}) เรียบร้อยแล้ว\n`
            : '';

        eventBundles.push(makeBotTextMessage(`${piiNote}${artifact.auditorFeedback}`));
        eventBundles.push(
          makeBotFlexMessage(
            `การ์ดสรุปการเรียน: ${artifact.topicTitle}`,
            artifact.flexMessage,
            [
              { label: 'เรียนเรื่องถัดไป', actionData: 'action=start_mission' },
              { label: 'คลังสรุปการเรียน', actionData: 'action=open_portfolio' },
              { label: 'เปลี่ยนสไตล์เรียน', actionData: 'action=vark_menu' }
            ]
          )
        );
      } else if (isCommandOrGreeting(text)) {
        await sendTopicPicker(userHash, existingUser.varkMode, '', eventBundles);
      } else {
        await dispatchTopicMission({
          userHash,
          varkMode: existingUser.varkMode,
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

  let lineApiStatus: number | undefined;
  let lineApiError: string | undefined;

  const deliverableReplies = lineReplies.filter(
    (payload) => payload.replyToken && payload.replyToken !== 'sim_reply_token'
  );

  if (shouldCallLineApi && deliverableReplies.length > 0) {
    if (!resolvedToken) {
      const tokenRes = await resolveLineAccessToken(params.env, fetchImpl);
      resolvedToken = tokenRes.token;
      tokenErrorStatus = tokenRes.status;
      tokenErrorMsg = tokenRes.error;
    }
    if (!resolvedToken) {
      lineApiStatus = tokenErrorStatus;
      lineApiError = tokenErrorMsg ?? 'Failed to resolve LINE access token';
    } else {
      for (const payload of deliverableReplies) {
        // STRICT REPLY-ONLY ARCHITECTURE: ONLY /v2/bot/message/reply is allowed.
        try {
          const res = await fetchImpl('https://api.line.me/v2/bot/message/reply', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${resolvedToken}`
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
    }
  }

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
