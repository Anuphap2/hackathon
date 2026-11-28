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
import { getEnvValue, getLiffBaseUrl, hasLineMessagingCreds } from './env.js';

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
  V: 'Visual (ภาพและแผนภาพ)',
  A: 'Aural (เสียงและการเล่าเรื่อง)',
  R: 'Read/Write (สรุปสั้นและจดบันทึก)',
  K: 'Kinesthetic (จับคู่และลงมือทำ)'
};

const PRESET_TOPIC_SHORT_LABELS: Record<string, string> = {
  'ai-prompting': 'AI Prompting 101',
  'personal-finance-503020': 'การเงิน 50/30/20',
  'git-branching': 'Git Branch & PR',
  'ui-visual-hierarchy': 'UI Visual Hierarchy'
};

function topicQuickReplies(): SimulatorQuickReply[] {
  return PRESET_TOPICS.map((t) => ({
    label: (PRESET_TOPIC_SHORT_LABELS[t.id] ?? t.title).slice(0, 20),
    actionData: `action=pick_topic&topicId=${t.id}`
  }));
}

function varkQuizQuickReplies(questionNumber: 1 | 2 | 3): SimulatorQuickReply[] {
  return [
    { label: 'ภาพ/แผนภาพ (V)', actionData: `action=quiz&q=${questionNumber}&ans=V` },
    { label: 'ฟังเล่า/เสียง (A)', actionData: `action=quiz&q=${questionNumber}&ans=A` },
    { label: 'อ่านสรุปสั้น (R)', actionData: `action=quiz&q=${questionNumber}&ans=R` },
    { label: 'ลองทำ/จับคู่ (K)', actionData: `action=quiz&q=${questionNumber}&ans=K` }
  ];
}

function varkMenuQuickReplies(): SimulatorQuickReply[] {
  return [
    { label: 'V: Visual ภาพ', actionData: 'action=set_vark&mode=V' },
    { label: 'A: Aural เสียง', actionData: 'action=set_vark&mode=A' },
    { label: 'R: Read อ่าน/เขียน', actionData: 'action=set_vark&mode=R' },
    { label: 'K: Kinesthetic ทำ', actionData: 'action=set_vark&mode=K' }
  ];
}

function postbackButton(
  label: string,
  data: string,
  style: 'primary' | 'secondary' = 'secondary',
  color?: string
): Record<string, unknown> {
  const safeLabel = label.slice(0, 40);
  return {
    type: 'button',
    style,
    height: 'sm',
    ...(color ? { color } : {}),
    action: {
      type: 'postback',
      label: safeLabel,
      data,
      displayText: safeLabel
    }
  };
}

function uriButton(
  label: string,
  uri: string,
  style: 'primary' | 'secondary' = 'primary',
  color?: string
): Record<string, unknown> {
  return {
    type: 'button',
    style,
    height: 'sm',
    ...(color ? { color } : {}),
    action: {
      type: 'uri',
      label: label.slice(0, 40),
      uri
    }
  };
}

function attachQuickReply(
  line: Record<string, unknown>,
  quickReplies?: SimulatorQuickReply[]
): Record<string, unknown> {
  if (!quickReplies || quickReplies.length === 0) return line;
  return {
    ...line,
    quickReply: {
      items: quickReplies.slice(0, 13).map((q) => {
        const label = q.label.slice(0, 20);
        return {
          type: 'action',
          action: {
            type: 'postback',
            label,
            data: q.actionData,
            displayText: label
          }
        };
      })
    }
  };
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

function makeBotFlexMessage(
  altText: string,
  flexMessage: Record<string, unknown>,
  quickReplies?: SimulatorQuickReply[]
): {
  sim: SimulatorChatMessage;
  line: Record<string, unknown>;
} {
  const safeAlt = altText.slice(0, 400);
  const safeQuickReplies = quickReplies?.slice(0, 13).map((q) => ({
    ...q,
    label: q.label.slice(0, 20)
  }));

  const normalizedFlex: Record<string, unknown> = {
    ...flexMessage,
    type: 'flex',
    altText: safeAlt
  };

  const sim: SimulatorChatMessage = {
    id: `bot_flex_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    sender: 'bot',
    type: 'flex',
    text: safeAlt,
    flexMessage: normalizedFlex,
    quickReplies: safeQuickReplies,
    timestamp: new Date().toISOString()
  };

  const line = attachQuickReply(normalizedFlex, safeQuickReplies);
  return { sim, line };
}

function buildPdpaFlexMessage(): Record<string, unknown> {
  return {
    type: 'flex',
    altText: 'SparkStep · PDPA ม.19 ความยินยอมก่อนเริ่มเรียน 3 นาที/วัน',
    contents: {
      type: 'bubble',
      size: 'kilo',
      header: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: '#06C755',
        paddingAll: '14px',
        contents: [
          {
            type: 'text',
            text: 'SparkStep · PDPA ม.19',
            color: '#FFFFFF',
            weight: 'bold',
            size: 'xs'
          },
          {
            type: 'text',
            text: 'เพื่อนคู่เรียน 3 นาที/วัน ใน LINE OA',
            color: '#FFFFFF',
            weight: 'bold',
            size: 'md',
            wrap: true,
            margin: 'xs'
          }
        ]
      },
      body: {
        type: 'box',
        layout: 'vertical',
        spacing: 'sm',
        backgroundColor: '#FAF8F5',
        paddingAll: '14px',
        contents: [
          {
            type: 'text',
            text: 'ขอความยินยอมก่อนเริ่มแบบทดสอบ VARK สั้น 3 ข้อ:',
            size: 'xs',
            color: '#18181B',
            weight: 'bold',
            wrap: true
          },
          {
            type: 'text',
            text: '• เก็บข้อมูลเท่าที่จำเป็น 90 วัน และลบได้ทันทีตาม ม.33',
            size: 'xs',
            color: '#52525B',
            wrap: true
          },
          {
            type: 'text',
            text: '• ลบ PII (เบอร์/อีเมล/บัตรประชาชน) อัตโนมัติก่อนบันทึก',
            size: 'xs',
            color: '#52525B',
            wrap: true
          },
          {
            type: 'text',
            text: '• Gemini Paid Tier ไม่นำข้อความไปเทรนโมเดล AI',
            size: 'xs',
            color: '#52525B',
            wrap: true
          }
        ]
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        spacing: 'sm',
        backgroundColor: '#FAF8F5',
        paddingAll: '12px',
        contents: [
          postbackButton('ยินยอมและเริ่มเลย', 'action=pdpa_accept', 'primary', '#06C755'),
          postbackButton('อ่านนโยบายเพิ่ม', 'action=pdpa_policy', 'secondary')
        ]
      }
    }
  };
}

function quizQuestionText(step: 1 | 2 | 3): string {
  if (step === 1) {
    return 'เวลาเริ่มเรียนเรื่องใหม่ คุณเข้าใจเร็วสุดจากแบบไหน?';
  }
  if (step === 2) {
    return 'ถ้ามีเวลาวันละ 3 นาที อยากได้เนื้อหาแบบไหน?';
  }
  return 'ตอนทบทวนให้จำแม่น ชอบวิธีไหนที่สุด?';
}

function buildVarkQuizFlexMessage(step: 1 | 2 | 3): Record<string, unknown> {
  const question = quizQuestionText(step);
  return {
    type: 'flex',
    altText: `แบบทดสอบ VARK (${step}/3): ${question}`,
    contents: {
      type: 'bubble',
      size: 'kilo',
      header: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: '#18181B',
        paddingAll: '14px',
        contents: [
          {
            type: 'text',
            text: `แบบทดสอบ VARK (${step}/3)`,
            color: '#F59E0B',
            weight: 'bold',
            size: 'xs'
          },
          {
            type: 'text',
            text: question,
            color: '#FFFFFF',
            weight: 'bold',
            size: 'sm',
            wrap: true,
            margin: 'xs'
          }
        ]
      },
      body: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: '#FAF8F5',
        paddingAll: '12px',
        contents: [
          {
            type: 'text',
            text: 'เลือกรูปแบบที่คุณชอบ (สลับเปลี่ยนได้ตลอดเวลา):',
            size: 'xs',
            color: '#52525B',
            wrap: true
          }
        ]
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        spacing: 'xs',
        backgroundColor: '#FAF8F5',
        paddingAll: '12px',
        contents: [
          postbackButton('ภาพ / แผนภาพ (V)', `action=quiz&q=${step}&ans=V`, 'secondary'),
          postbackButton('ฟังเล่า / ตัวอย่าง (A)', `action=quiz&q=${step}&ans=A`, 'secondary'),
          postbackButton('อ่านสรุป 3 บรรทัด (R)', `action=quiz&q=${step}&ans=R`, 'secondary'),
          postbackButton('ลองทำ / จับคู่ (K)', `action=quiz&q=${step}&ans=K`, 'secondary')
        ]
      }
    }
  };
}

function buildTopicCarouselFlexMessage(varkMode: VarkMode): Record<string, unknown> {
  const bubbles = PRESET_TOPICS.map((topic) => ({
    type: 'bubble',
    size: 'kilo',
    header: {
      type: 'box',
      layout: 'vertical',
      backgroundColor: '#18181B',
      paddingAll: '12px',
      contents: [
        {
          type: 'text',
          text: `${topic.category} · ~${topic.estimatedMin} นาที`,
          color: '#06C755',
          weight: 'bold',
          size: 'xxs'
        },
        {
          type: 'text',
          text: topic.title,
          color: '#FFFFFF',
          weight: 'bold',
          size: 'sm',
          wrap: true,
          margin: 'xs'
        }
      ]
    },
    body: {
      type: 'box',
      layout: 'vertical',
      spacing: 'sm',
      backgroundColor: '#FAF8F5',
      paddingAll: '12px',
      contents: [
        {
          type: 'text',
          text: topic.subtitle,
          size: 'xs',
          color: '#52525B',
          wrap: true
        },
        {
          type: 'text',
          text: `จัดรูปแบบสำหรับโหมด ${varkMode}`,
          size: 'xxs',
          color: '#06C755',
          weight: 'bold'
        }
      ]
    },
    footer: {
      type: 'box',
      layout: 'vertical',
      backgroundColor: '#FAF8F5',
      paddingAll: '12px',
      contents: [
        postbackButton('เริ่มภารกิจนี้', `action=pick_topic&topicId=${topic.id}`, 'primary', '#06C755')
      ]
    }
  }));

  return {
    type: 'flex',
    altText: `เลือกภารกิจ 3 นาที (โหมด ${varkMode}) หรือพิมพ์หัวข้อที่อยากเรียน`,
    contents: {
      type: 'carousel',
      contents: bubbles
    }
  };
}

function buildMissionFlexMessage(
  mission: MissionTagPayload,
  env?: WorkerEnv
): Record<string, unknown> {
  const tags = mission.tags;
  const bodyBlocks: Array<Record<string, unknown>> = [
    {
      type: 'text',
      text: tags['[[TOPIC_SUBTITLE]]'],
      size: 'xs',
      color: '#52525B',
      wrap: true
    },
    { type: 'separator', margin: 'sm' }
  ];

  if (mission.templateType === 'read' && tags['[[CHEAT_SHEET]]']) {
    const sheet = tags['[[CHEAT_SHEET]]'];
    bodyBlocks.push(
      { type: 'text', text: sheet.line1, size: 'xs', color: '#18181B', wrap: true },
      { type: 'text', text: sheet.line2, size: 'xs', color: '#18181B', wrap: true },
      { type: 'text', text: sheet.line3, size: 'xs', color: '#18181B', wrap: true },
      {
        type: 'box',
        layout: 'vertical',
        backgroundColor: '#F4F4F5',
        cornerRadius: '8px',
        paddingAll: '8px',
        contents: [
          { type: 'text', text: sheet.example, size: 'xs', color: '#27272A', wrap: true }
        ]
      }
    );
  } else if (mission.templateType === 'visual' && tags['[[VISUAL_PRESET]]']) {
    const preset = tags['[[VISUAL_PRESET]]'];
    bodyBlocks.push(
      {
        type: 'text',
        text: `เทียบภาพรวม: ${preset.leftLabel} vs ${preset.rightLabel}`,
        size: 'xs',
        color: '#18181B',
        weight: 'bold',
        wrap: true
      },
      {
        type: 'text',
        text: `ค่าแนะนำ (${preset.paramName}): ${preset.defaultValue} ${preset.paramUnit}`,
        size: 'xs',
        color: '#06C755',
        weight: 'bold',
        wrap: true
      },
      ...preset.takeaways.map((item) => ({
        type: 'text',
        text: `• ${item}`,
        size: 'xs',
        color: '#18181B',
        wrap: true
      }))
    );
  } else {
    const pairs = [
      tags['[[MATCH_PAIR_1]]'],
      tags['[[MATCH_PAIR_2]]'],
      tags['[[MATCH_PAIR_3]]'],
      tags['[[MATCH_PAIR_4]]']
    ].filter((p): p is NonNullable<typeof p> => Boolean(p));

    for (const pair of pairs) {
      bodyBlocks.push({
        type: 'text',
        text: `• ${pair.term}: ${pair.meaning}`,
        size: 'xs',
        color: '#18181B',
        wrap: true
      });
    }
  }

  const sourceTitle = tags['[[SOURCE_TITLE]]'];
  const sourceUrl = tags['[[SOURCE_URL]]'];
  const hasValidSourceUrl =
    typeof sourceUrl === 'string' &&
    sourceUrl.startsWith('https://') &&
    sourceUrl.length <= 900;

  if (mission.source === 'crew_grounded') {
    bodyBlocks.push({
      type: 'text',
      text: 'AI Crew + แหล่งอ้างอิงจริง',
      size: 'xxs',
      color: '#06C755',
      weight: 'bold'
    });
  }

  if (sourceTitle) {
    bodyBlocks.push({
      type: 'text',
      text: `แหล่งอ้างอิงจริง: ${sourceTitle}`,
      size: 'xxs',
      color: '#52525B',
      wrap: true
    });
  }

  bodyBlocks.push({
    type: 'box',
    layout: 'vertical',
    backgroundColor: '#FFFBEB',
    cornerRadius: '8px',
    paddingAll: '10px',
    margin: 'sm',
    contents: [
      {
        type: 'text',
        text: `ภารกิจส่งงาน: ${tags['[[QUIZ_PROMPT]]']}`,
        size: 'xs',
        color: '#92400E',
        weight: 'bold',
        wrap: true
      },
      {
        type: 'text',
        text: 'พิมพ์สรุป 1 บรรทัดส่งกลับมาในแชทนี้ได้เลย!',
        size: 'xxs',
        color: '#B45309',
        margin: 'xs',
        wrap: true
      }
    ]
  });

  const liffBase = getLiffBaseUrl(env);
  const footerContents: Array<Record<string, unknown>> = [];
  if (liffBase) {
    footerContents.push(
      uriButton(
        'เปิดเล่นใน LINE (LIFF)',
        `${liffBase}/play/${mission.templateType}?topicId=${encodeURIComponent(mission.topicId)}`,
        'primary',
        '#06C755'
      )
    );
  }
  if (hasValidSourceUrl && sourceUrl) {
    footerContents.push(uriButton('อ่านแหล่งอ้างอิงจริง', sourceUrl, 'secondary'));
  }
  footerContents.push(postbackButton('เปลี่ยนหัวข้อ', 'action=start_mission', 'secondary'));

  return {
    type: 'flex',
    altText: `ภารกิจ ${tags['[[ESTIMATED_MIN]]']} นาที: ${tags['[[TOPIC_TITLE]]']}`,
    contents: {
      type: 'bubble',
      size: 'kilo',
      header: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: '#06C755',
        paddingAll: '14px',
        contents: [
          {
            type: 'text',
            text: `~${tags['[[ESTIMATED_MIN]]']} นาที · VARK ${mission.varkMode}`,
            color: '#FFFFFF',
            weight: 'bold',
            size: 'xxs'
          },
          {
            type: 'text',
            text: tags['[[TOPIC_TITLE]]'],
            color: '#FFFFFF',
            weight: 'bold',
            size: 'sm',
            wrap: true,
            margin: 'xs'
          }
        ]
      },
      body: {
        type: 'box',
        layout: 'vertical',
        spacing: 'sm',
        backgroundColor: '#FAF8F5',
        paddingAll: '14px',
        contents: bodyBlocks
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        spacing: 'sm',
        backgroundColor: '#FAF8F5',
        paddingAll: '12px',
        contents: footerContents
      }
    }
  };
}

function buildPortfolioCarouselFlexMessage(
  proofs: ProofArtifact[],
  env?: WorkerEnv
): Record<string, unknown> {
  const latestFive = proofs.slice(0, 5);
  const bubbles = latestFive
    .map((p) => p.flexMessage.contents as Record<string, unknown> | undefined)
    .filter((b): b is Record<string, unknown> => Boolean(b && b.type === 'bubble'));

  const liffBase = getLiffBaseUrl(env);
  if (liffBase) {
    bubbles.push({
      type: 'bubble',
      size: 'kilo',
      header: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: '#18181B',
        paddingAll: '14px',
        contents: [
          {
            type: 'text',
            text: 'SKILL PROOF PORTFOLIO',
            color: '#06C755',
            weight: 'bold',
            size: 'xs'
          },
          {
            type: 'text',
            text: `รวมทั้งหมด ${proofs.length} ชิ้น`,
            color: '#FFFFFF',
            weight: 'bold',
            size: 'md',
            margin: 'xs'
          }
        ]
      },
      body: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: '#FAF8F5',
        paddingAll: '14px',
        contents: [
          {
            type: 'text',
            text: 'เปิดคลังใน MINI App เพื่อดูประวัติทั้งหมดหรือจัดการข้อมูล PDPA ได้ทันที',
            size: 'xs',
            color: '#52525B',
            wrap: true
          }
        ]
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        spacing: 'sm',
        backgroundColor: '#FAF8F5',
        paddingAll: '12px',
        contents: [
          uriButton('จัดการคลัง / ลบข้อมูล', `${liffBase}/portfolio`, 'primary', '#06C755'),
          postbackButton('ทำภารกิจถัดไป', 'action=start_mission', 'secondary')
        ]
      }
    });
  }

  return {
    type: 'flex',
    altText: `คลัง Skill Proof ของคุณ (${proofs.length} Micro-Artifacts)`,
    contents: {
      type: 'carousel',
      contents: bubbles
    }
  };
}

function buildVarkMenuFlexMessage(current: VarkMode): Record<string, unknown> {
  return {
    type: 'flex',
    altText: `เปลี่ยนโหมด VARK (ปัจจุบัน: ${current})`,
    contents: {
      type: 'bubble',
      size: 'kilo',
      header: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: '#18181B',
        paddingAll: '14px',
        contents: [
          {
            type: 'text',
            text: `โหมดปัจจุบัน: ${current}`,
            color: '#06C755',
            weight: 'bold',
            size: 'xs'
          },
          {
            type: 'text',
            text: 'เลือกรูปแบบสื่อการเรียนที่ชอบ',
            color: '#FFFFFF',
            weight: 'bold',
            size: 'md',
            margin: 'xs'
          }
        ]
      },
      body: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: '#FAF8F5',
        paddingAll: '12px',
        contents: [
          {
            type: 'text',
            text: `${VARK_LABELS[current]} — แตะปุ่มด้านล่างเพื่อสลับสไตล์ทันที`,
            size: 'xs',
            color: '#52525B',
            wrap: true
          }
        ]
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        spacing: 'xs',
        backgroundColor: '#FAF8F5',
        paddingAll: '12px',
        contents: [
          postbackButton('V: Visual (ภาพ/แผนภาพ)', 'action=set_vark&mode=V', 'secondary'),
          postbackButton('A: Aural (ฟังเล่า/เสียง)', 'action=set_vark&mode=A', 'secondary'),
          postbackButton('R: Read (อ่านสรุป/เขียน)', 'action=set_vark&mode=R', 'secondary'),
          postbackButton('K: Kinesthetic (ลงมือทำ)', 'action=set_vark&mode=K', 'secondary')
        ]
      }
    }
  };
}

function buildPdpaMenuFlexMessage(env?: WorkerEnv): Record<string, unknown> {
  const liffBase = getLiffBaseUrl(env);
  const footerContents: Array<Record<string, unknown>> = [
    postbackButton('ดูคลัง Skill Proof', 'action=open_portfolio', 'secondary'),
    postbackButton('ลบข้อมูลทั้งหมดทันที', 'action=pdpa_delete', 'secondary')
  ];
  if (liffBase) {
    footerContents.unshift(
      uriButton('จัดการผ่าน MINI App', `${liffBase}/portfolio`, 'primary', '#06C755')
    );
  }

  return {
    type: 'flex',
    altText: 'จัดการข้อมูลส่วนบุคคล & PDPA มาตรา 33',
    contents: {
      type: 'bubble',
      size: 'kilo',
      header: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: '#18181B',
        paddingAll: '14px',
        contents: [
          {
            type: 'text',
            text: 'PDPA PRIVACY CONTROL',
            color: '#F59E0B',
            weight: 'bold',
            size: 'xs'
          },
          {
            type: 'text',
            text: 'สิทธิ์จัดการข้อมูลของคุณ',
            color: '#FFFFFF',
            weight: 'bold',
            size: 'md',
            margin: 'xs'
          }
        ]
      },
      body: {
        type: 'box',
        layout: 'vertical',
        spacing: 'sm',
        backgroundColor: '#FAF8F5',
        paddingAll: '14px',
        contents: [
          {
            type: 'text',
            text: '• ข้อมูลมีอายุจัดเก็บ 90 วัน และลบ PII อัตโนมัติก่อนบันทึก',
            size: 'xs',
            color: '#52525B',
            wrap: true
          },
          {
            type: 'text',
            text: '• ใช้สิทธิ์ PDPA มาตรา 33 ลบโปรไฟล์และคลังทั้งหมดได้ทันที',
            size: 'xs',
            color: '#52525B',
            wrap: true
          }
        ]
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        spacing: 'xs',
        backgroundColor: '#FAF8F5',
        paddingAll: '12px',
        contents: footerContents
      }
    }
  };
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
    text === 'เมนู'
  );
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
  fetchImpl?: typeof fetch;
  forceFallback?: boolean;
}): Promise<WebhookResult> {
  const events = Array.isArray(params.body.events) ? params.body.events : [];
  const replies: SimulatorChatMessage[] = [];
  const lineReplies: LineReplyPayload[] = [];
  let updatedVarkMode: VarkMode | undefined;
  let deletedUser = false;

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
        'SparkStep · PDPA ม.19 ความยินยอมก่อนเริ่มเรียน 3 นาที/วัน',
        buildPdpaFlexMessage(),
        [
          { label: 'ยินยอมและเริ่มเลย', actionData: 'action=pdpa_accept' },
          { label: 'ดูนโยบาย PDPA', actionData: 'action=pdpa_policy' }
        ]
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
    eventBundles.push(makeBotTextMessage(introText));
    eventBundles.push(
      makeBotFlexMessage(
        `เลือกภารกิจ 3 นาที (โหมด ${varkMode}) หรือพิมพ์หัวข้อที่อยากเรียน`,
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
        `ภารกิจ ${mission.tags['[[ESTIMATED_MIN]]']} นาที: ${mission.tags['[[TOPIC_TITLE]]']}`,
        buildMissionFlexMessage(mission, params.env),
        [
          { label: 'เปลี่ยนหัวข้อ', actionData: 'action=start_mission' },
          { label: 'เปลี่ยนโหมด VARK', actionData: 'action=vark_menu' }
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
          `ยินดีต้อนรับกลับมาครับ! โหมดปัจจุบันคือ ${existingUser.varkMode} — เลือกภารกิจจากการ์ดด้านล่าง หรือพิมพ์หัวข้อที่อยากเรียนส่งมาได้เลย`,
          eventBundles
        );
      }
    } else if (event.type === 'postback') {
      const search = parsePostbackData(event.postback?.data || '');
      const action = search.get('action') || '';

      if (action === 'pdpa_policy') {
        eventBundles.push(
          makeBotTextMessage(
            'นโยบาย PDPA SparkStep: 1) เก็บข้อมูลเท่าที่จำเป็น 90 วัน 2) ลบ PII อัตโนมัติก่อนบันทึก 3) ใช้ Gemini Paid Tier ไม่เทรนโมเดล 4) ลบข้อมูลทันทีได้ทุกเมื่อ (มาตรา 33)',
            [
              { label: 'ยินยอมและเริ่มเลย', actionData: 'action=pdpa_accept' },
              { label: 'ลบข้อมูลทั้งหมด', actionData: 'action=pdpa_delete' }
            ]
          )
        );
      } else if (action === 'pdpa_accept') {
        await params.storage.upsertChatSession({
          userHash,
          state: 'quiz_1',
          quizAnswers: [],
          activeMission: null
        });
        eventBundles.push(
          makeBotFlexMessage(
            `แบบทดสอบ VARK (1/3): ${quizQuestionText(1)}`,
            buildVarkQuizFlexMessage(1),
            varkQuizQuickReplies(1)
          )
        );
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
              buildVarkQuizFlexMessage(2),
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
              buildVarkQuizFlexMessage(3),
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
            `วิเคราะห์สไตล์เรียบร้อย! โหมดของคุณคือ ${varkMode} — ${VARK_LABELS[varkMode]}\nเลือกภารกิจ 3 นาทีจากการ์ดด้านล่าง หรือพิมพ์หัวข้อที่อยากเรียนส่งมาได้เลย`,
            eventBundles
          );
        }
      } else if (action === 'start_mission') {
        if (!existingUser) {
          await startPdpaFlow(userHash, eventBundles);
        } else {
          await sendTopicPicker(
            userHash,
            existingUser.varkMode,
            `พร้อมลุยภารกิจ 3 นาทีในโหมด ${existingUser.varkMode}! แตะเลือกจากการ์ดด้านล่าง หรือพิมพ์หัวข้อที่อยากเรียนส่งมาได้เลย`,
            eventBundles
          );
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
              'ยังไม่มี Verified Micro-Artifact ในคลัง ลองทำภารกิจแรก 3 นาทีแล้วสรุป 1 บรรทัดดูสิ!',
              [{ label: 'เริ่มภารกิจ 3 นาที', actionData: 'action=start_mission' }]
            )
          );
        } else {
          eventBundles.push(
            makeBotTextMessage(`คุณมี ${proofs.length} Verified Micro-Artifacts ในคลัง (ล่าสุด ${Math.min(5, proofs.length)} ชิ้น):`)
          );
          eventBundles.push(
            makeBotFlexMessage(
              `คลัง Skill Proof (${proofs.length} ชิ้น)`,
              buildPortfolioCarouselFlexMessage(proofs, params.env),
              [{ label: 'ทำภารกิจถัดไป', actionData: 'action=start_mission' }]
            )
          );
        }
      } else if (action === 'vark_menu') {
        const current = existingUser?.varkMode ?? 'V';
        eventBundles.push(
          makeBotFlexMessage(
            `เปลี่ยนโหมด VARK (ปัจจุบัน: ${current})`,
            buildVarkMenuFlexMessage(current),
            varkMenuQuickReplies()
          )
        );
      } else if (action === 'set_vark') {
        const rawMode = (search.get('mode') || '').toUpperCase();
        if (isVarkMode(rawMode)) {
          await params.storage.updateUserVark(userHash, rawMode);
          updatedVarkMode = rawMode;
          eventBundles.push(
            makeBotTextMessage(
              `อัปเดตโหมดเป็น ${rawMode} (${VARK_LABELS[rawMode]}) เรียบร้อย! ภารกิจถัดไปจะจัด Template ให้เข้ากับสไตล์นี้ทันที`,
              [{ label: 'เริ่มภารกิจ 3 นาที', actionData: 'action=start_mission' }]
            )
          );
        } else {
          eventBundles.push(makeBotTextMessage('โหมด VARK ไม่ถูกต้อง กรุณาเลือก V, A, R หรือ K'));
        }
      } else if (action === 'pdpa_menu') {
        eventBundles.push(
          makeBotFlexMessage(
            'จัดการข้อมูลส่วนบุคคล & PDPA มาตรา 33',
            buildPdpaMenuFlexMessage(params.env),
            [
              { label: 'ดูคลังข้อมูลฉัน', actionData: 'action=open_portfolio' },
              { label: 'ลบข้อมูลทั้งหมด', actionData: 'action=pdpa_delete' }
            ]
          )
        );
      } else if (action === 'pdpa_delete') {
        await params.storage.deleteUserAndData(userHash);
        deletedUser = true;
        eventBundles.push(
          makeBotTextMessage(
            'ลบข้อมูลโปรไฟล์ ประวัติแชท และคลัง Micro-Artifacts ทั้งหมดของคุณออกจากระบบทันทีตาม PDPA มาตรา 33 เรียบร้อยแล้ว หากต้องการเริ่มต้นใหม่สามารถกดยินยอมอีกครั้งได้ทุกเมื่อ',
            [{ label: 'เริ่มใหม่อีกครั้ง', actionData: 'action=start_mission' }]
          )
        );
      } else {
        eventBundles.push(
          makeBotTextMessage(
            'เลือกคำสั่งจาก Rich Menu ได้เลยครับ: เริ่มภารกิจ, คลัง Proof, โหมด VARK หรือ PDPA',
            [{ label: 'เริ่มภารกิจ 3 นาที', actionData: 'action=start_mission' }]
          )
        );
      }
    } else if (event.type === 'message') {
      const text = event.message?.text?.trim() || '';
      const lower = text.toLowerCase();

      if (lower === 'vark' || lower.includes('เปลี่ยนโหมด') || text === 'โหมด') {
        const current = existingUser?.varkMode ?? 'V';
        eventBundles.push(
          makeBotFlexMessage(
            `เปลี่ยนโหมด VARK (ปัจจุบัน: ${current})`,
            buildVarkMenuFlexMessage(current),
            varkMenuQuickReplies()
          )
        );
      } else if (lower === 'pdpa' || text.includes('ลบข้อมูล')) {
        eventBundles.push(
          makeBotFlexMessage(
            'จัดการข้อมูลส่วนบุคคล & PDPA มาตรา 33',
            buildPdpaMenuFlexMessage(params.env),
            [
              { label: 'ดูคลังข้อมูลฉัน', actionData: 'action=open_portfolio' },
              { label: 'ลบข้อมูลทั้งหมด', actionData: 'action=pdpa_delete' }
            ]
          )
        );
      } else if (!existingUser) {
        if (session?.state === 'quiz_1' || session?.state === 'quiz_2' || session?.state === 'quiz_3') {
          const step: 1 | 2 | 3 =
            session.state === 'quiz_1' ? 1 : session.state === 'quiz_2' ? 2 : 3;
          eventBundles.push(
            makeBotFlexMessage(
              `แบบทดสอบ VARK (${step}/3): ${quizQuestionText(step)}`,
              buildVarkQuizFlexMessage(step),
              varkQuizQuickReplies(step)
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
            ? `ตรวจพบและซ่อน PII (${artifact.redactedPiiTypes.join(', ')}) เรียบร้อยแล้ว\n`
            : '';

        eventBundles.push(makeBotTextMessage(`${piiNote}${artifact.auditorFeedback}`));
        eventBundles.push(
          makeBotFlexMessage(
            `Verified Micro-Artifact: ${artifact.topicTitle}`,
            artifact.flexMessage,
            [
              { label: 'ทำภารกิจถัดไป', actionData: 'action=start_mission' },
              { label: 'คลัง Skill Proof', actionData: 'action=open_portfolio' },
              { label: 'เปลี่ยนโหมด VARK', actionData: 'action=vark_menu' }
            ]
          )
        );
      } else if (isCommandOrGreeting(text)) {
        await sendTopicPicker(
          userHash,
          existingUser.varkMode,
          `พร้อมเรียนต่อในโหมด ${existingUser.varkMode}! แตะเลือกจากการ์ดด้านล่าง หรือพิมพ์หัวข้อที่อยากเรียนส่งมาได้เลย`,
          eventBundles
        );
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

  const hasCreds = hasLineMessagingCreds(params.env);
  const shouldCallLineApi = !params.isSimulator && hasCreds;
  const fetchImpl = params.fetchImpl ?? fetch;
  let lineApiStatus: number | undefined;
  let lineApiError: string | undefined;

  const deliverableReplies = lineReplies.filter(
    (payload) => payload.replyToken && payload.replyToken !== 'sim_reply_token'
  );

  if (shouldCallLineApi && deliverableReplies.length > 0) {
    const tokenRes = await resolveLineAccessToken(params.env, fetchImpl);
    if (!tokenRes.token) {
      lineApiStatus = tokenRes.status;
      lineApiError = tokenRes.error ?? 'Failed to resolve LINE access token';
    } else {
      for (const payload of deliverableReplies) {
        // STRICT REPLY-ONLY ARCHITECTURE: ONLY /v2/bot/message/reply is allowed.
        try {
          const res = await fetchImpl('https://api.line.me/v2/bot/message/reply', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${tokenRes.token}`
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
