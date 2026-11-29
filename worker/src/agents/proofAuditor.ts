import type { MissionTagPayload, ProofArtifact, TemplateType, VarkMode } from '@sparkstep/shared';
import { addDaysIso, RETENTION_DAYS } from '../db.js';
import type { WorkerEnv } from '../env.js';
import { getEnvValue } from '../env.js';
import { chatHeaders, chatMaxTokens, chatTimeoutMs, resolveChatProvider } from './chatProvider.js';
import { buildStandardFlexMessage } from '../flexMessages.js';

export interface PiiRedactionResult {
  sanitizedText: string;
  redactedPiiTypes: string[];
}

export interface AuditProofInput {
  userHash: string;
  missionId: string;
  topicTitle: string;
  templateType: TemplateType;
  varkMode: VarkMode;
  summaryText: string;
}

const PII_RULES: Array<{ type: string; regex: RegExp; replacement: string }> = [
  {
    type: 'email',
    regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
    replacement: '[REDACTED_EMAIL]'
  },
  {
    type: 'thai_national_id',
    // Matches 13-digit Thai ID with optional hyphens/spaces (e.g. 1-2345-67890-12-3 or 1234567890123)
    regex: /(?<!\d)\d[-\s]?\d{4}[-\s]?\d{5}[-\s]?\d{2}[-\s]?\d(?!\d)/g,
    replacement: '[REDACTED_THAI_ID]'
  },
  {
    type: 'phone',
    // Run BEFORE bank_or_card_number so 10-digit Thai phones (e.g. 0812345678 / 081-234-5678) are classified as phone
    regex:
      /(?:\+66[-\s]?\d{1,2}[-\s]?\d{3}[-\s]?\d{4}|(?<!\d)0[689]\d{8}(?!\d)|(?<!\d)0\d{1,2}[-\s]?\d{3}[-\s]?\d{4}(?!\d))/g,
    replacement: '[REDACTED_PHONE]'
  },
  {
    type: 'bank_or_card_number',
    // 16-digit card numbers or 10-digit dashed Thai bank account numbers (e.g. 123-4-56789-0)
    regex:
      /(?<!\d)(?:\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}|\d{3}-\d-\d{5}-\d|\d{10,12})(?!\d)/g,
    replacement: '[REDACTED_CARD_OR_BANK]'
  },
  {
    type: 'line_id',
    // Explicit "LINE ID: xxx" or standalone @handle (excluding already-redacted brackets)
    regex: /(?:LINE\s*(?:ID)?\s*[:=]?\s*@?[a-zA-Z0-9._-]{3,30}|(?<=^|\s)@[a-zA-Z0-9._-]{4,30})/gi,
    replacement: '[REDACTED_LINE_ID]'
  }
];

/**
 * Redacts Thai National IDs, phone numbers, emails, LINE IDs, and bank/card numbers before storage.
 */
export function redactPii(text: string): PiiRedactionResult {
  let sanitized = text.trim();
  const detected = new Set<string>();

  for (const rule of PII_RULES) {
    const matched = sanitized.match(rule.regex);
    if (matched && matched.length > 0) {
      detected.add(rule.type);
      sanitized = sanitized.replace(rule.regex, rule.replacement);
    }
  }

  return {
    sanitizedText: sanitized,
    redactedPiiTypes: Array.from(detected)
  };
}

const TEMPLATE_LABEL: Record<TemplateType, string> = {
  matching: 'เกมจับคู่',
  visual: 'ภาพประกอบ',
  read: 'สรุป 1 หน้า',
  audio: 'ฟังเสียงเล่า'
};

function isLowEffortOrGibberish(text: string): boolean {
  const cleaned = text.replace(/\[REDACTED_[A-Z_]+\]/g, '').trim();
  if (cleaned.length < 6) return true;
  // Pure digits, punctuation, or Thai "555..." laughter / keyboard mash
  if (/^[\d\s\W]+$/.test(cleaned)) return true;
  if (/^(5+|ฮ่า+|test|asdf|qwer|zxcv|aaa+|ก+|ด+)$/i.test(cleaned)) return true;
  const meaningfulLetters = cleaned.replace(/[^a-zA-Zก-๙]/g, '');
  return meaningfulLetters.length < 4;
}

function buildAuditorFeedback(
  sanitizedSummary: string,
  redactedPiiTypes: string[],
  varkMode: VarkMode,
  topicTitle: string
): string {
  const cleanWordCount = sanitizedSummary
    .replace(/\[REDACTED_[A-Z_]+\]/g, '')
    .trim().length;

  const piiNotice =
    redactedPiiTypes.length > 0
      ? `ซ่อนข้อมูลส่วนตัวให้อัตโนมัติ (${redactedPiiTypes.join(', ')}) เพื่อความปลอดภัยของคุณแล้ว `
      : '';

  if (isLowEffortOrGibberish(sanitizedSummary)) {
    return `${piiNotice}คำตอบ "${sanitizedSummary}" ยังไม่ได้สรุปเนื้อหาของเรื่อง "${topicTitle}" นะครับ ลองเขียนสั้น ๆ 1 ประโยคว่าจำจุดสำคัญอะไรได้บ้าง หรือจะลองนำไปปรับใช้อย่างไรดูนะ`;
  }

  if (cleanWordCount < 15) {
    return `${piiNotice}เริ่มต้นได้ดีครับสำหรับเรื่อง "${topicTitle}" แต่ยังสั้นไปนิด ลองขยายเหตุผลหรือยกตัวอย่างสั้น ๆ เพิ่มอีก 1 ประโยค เพื่อให้จำได้แม่นขึ้นนะ`;
  }

  const varkPraise: Record<VarkMode, string> = {
    V: 'สรุปเห็นภาพรวมและจุดเชื่อมโยงได้ชัดเจนมาก',
    A: 'ภาษาอ่านลื่นเป็นธรรมชาติเหมือนเล่าให้เพื่อนฟังเลย',
    R: 'จับประเด็นสำคัญเป็นข้อความได้กระชับและแม่นยำมาก',
    K: 'เชื่อมโยงสู่การลงมือทำจริงได้ชัดเจนพร้อมนำไปใช้ทันที'
  };

  return `${piiNotice}รีวิวคำตอบ: ${varkPraise[varkMode]} ลองนำจุดที่คุณสรุปไปใช้จริงในวันนี้สัก 1 อย่างดูนะ (+1 วันต่อเนื่อง)`;
}

export function buildVerifiedArtifactFlex(params: {
  topicTitle: string;
  templateType: TemplateType;
  varkMode: VarkMode;
  sanitizedSummary: string;
  auditorFeedback: string;
  createdAt: string;
}): Record<string, unknown> {
  const dateLabel = params.createdAt.slice(0, 10);

  return buildStandardFlexMessage(`การ์ดสรุปการเรียน: ${params.topicTitle}`, {
    eyebrow: 'VERIFIED MICRO-ARTIFACT',
    title: params.topicTitle,
    subtitle: `รูปแบบ: ${TEMPLATE_LABEL[params.templateType]} (${params.varkMode})`,
    callout: {
      label: 'สรุป 1 บรรทัดของคุณ',
      lines: [params.sanitizedSummary]
    },
    highlight: {
      label: 'คำแนะนำเพื่อนคู่เรียน',
      text: params.auditorFeedback
    },
    footerNote: `1st-ep • ${dateLabel}`
  });
}

/**
 * Agent 3: Proof Auditor
 * Redacts PII, produces concise feedback, and builds a LINE Flex Message Verified Micro-Artifact.
 */
export function auditProofSubmission(input: AuditProofInput): ProofArtifact {
  const nowDate = new Date();
  const createdAt = nowDate.toISOString();
  const expiresAt = addDaysIso(nowDate, RETENTION_DAYS);

  const { sanitizedText, redactedPiiTypes } = redactPii(input.summaryText);
  const finalSummary = sanitizedText || '(ไม่มีข้อความสรุป)';
  const auditorFeedback = buildAuditorFeedback(
    finalSummary,
    redactedPiiTypes,
    input.varkMode,
    input.topicTitle
  );

  const flexMessage = buildVerifiedArtifactFlex({
    topicTitle: input.topicTitle,
    templateType: input.templateType,
    varkMode: input.varkMode,
    sanitizedSummary: finalSummary,
    auditorFeedback,
    createdAt
  });

  return {
    id: `proof_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    userHash: input.userHash,
    missionId: input.missionId,
    topicTitle: input.topicTitle,
    templateType: input.templateType,
    varkMode: input.varkMode,
    sanitizedSummary: finalSummary,
    redactedPiiTypes,
    auditorFeedback,
    flexMessage,
    createdAt,
    expiresAt
  };
}

export interface AsyncAuditOptions {
  env?: WorkerEnv;
  fetchImpl?: typeof fetch;
  activeMission?: MissionTagPayload | null;
  timeoutMs?: number;
}

function extractMissionFactsForAudit(mission?: MissionTagPayload | null): string {
  if (!mission) return '';
  const parts: string[] = [mission.tags['[[TOPIC_SUBTITLE]]']];
  const sheet = mission.tags['[[CHEAT_SHEET]]'];
  if (sheet) {
    parts.push(sheet.line1, sheet.line2, sheet.line3);
  }
  const preset = mission.tags['[[VISUAL_PRESET]]'];
  if (preset) {
    parts.push(...preset.takeaways);
  }
  const pairs = [
    mission.tags['[[MATCH_PAIR_1]]'],
    mission.tags['[[MATCH_PAIR_2]]'],
    mission.tags['[[MATCH_PAIR_3]]'],
    mission.tags['[[MATCH_PAIR_4]]']
  ];
  for (const pair of pairs) {
    if (pair) parts.push(`${pair.term}: ${pair.meaning}`);
  }
  return parts.filter(Boolean).join(' | ').slice(0, 700);
}

async function generateLlmAuditFeedback(params: {
  sanitizedSummary: string;
  topicTitle: string;
  varkMode: VarkMode;
  verifiedFacts: string;
  env?: WorkerEnv;
  fetchImpl: typeof fetch;
  timeoutMs: number;
}): Promise<string | null> {
  // OpenAI-compatible text-gen slot: OpenRouter if configured, otherwise Groq
  const chat = resolveChatProvider(params.env);
  const groqKey = chat?.apiKey;
  const groqModel = chat?.model ?? 'openai/gpt-oss-20b';
  const geminiKey = getEnvValue(params.env, 'GEMINI_API_KEY');
  const geminiModel = getEnvValue(params.env, 'GEMINI_MODEL') || 'gemini-3.5-flash-lite';

  if (!groqKey && !geminiKey) return null;

  const userPrompt = `Topic: "${params.topicTitle}" (VARK: ${params.varkMode})
Reference facts: ${params.verifiedFacts || 'N/A'}
Learner 1-line summary (PII already redacted): "${params.sanitizedSummary}"

Evaluate the learner's ACTUAL summary honestly against the Topic and Reference facts:
1. If the answer is gibberish, random numbers/text (e.g. "55554", "test", "asdf"), or unrelated to the topic: DO NOT praise accuracy. Gently and warmly tell them it doesn't yet summarize the lesson, and give 1 concrete hint from Reference facts on what to write.
2. If the answer is partially right or very brief: acknowledge what is right and suggest 1 specific detail from Reference facts to make it stronger.
3. If the answer is accurate and thoughtful: praise the exact point they got right and suggest 1 practical next step.

Write 2-3 friendly, clear Thai sentences (review + actionable advice). Plain text only, no markdown.`;

  if (chat) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), chatTimeoutMs(chat, params.timeoutMs, params.env));
    try {
      const res = await params.fetchImpl(chat.url, {
        method: 'POST',
        headers: chatHeaders(chat),
        signal: controller.signal,
        body: JSON.stringify({
          model: groqModel,
          messages: [
            {
              role: 'system',
              content:
                'You are 1st-ep AI Learning Coach & Proof Reviewer. Honestly evaluate the learner summary against the lesson facts—never falsely praise gibberish or off-topic answers. Reply in 2-3 warm, specific Thai sentences with both review and practical advice. Plain text only.'
            },
            { role: 'user', content: userPrompt }
          ],
          ...(chat.name === 'openrouter' ? { reasoning: { effort: 'low' } } : { reasoning_effort: 'low' }),
          max_tokens: chatMaxTokens(chat, 240),
          temperature: 0.3
        })
      });
      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = data.choices?.[0]?.message?.content?.trim();
        if (text && text.length >= 10) return text;
      }
    } catch {
      // Fall through to Gemini / deterministic fallback
    } finally {
      clearTimeout(timer);
    }
  }

  if (geminiKey) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), params.timeoutMs);
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        geminiModel
      )}:generateContent?key=${encodeURIComponent(geminiKey)}`;
      const res = await params.fetchImpl(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: { temperature: 0.3, maxOutputTokens: 180 }
        })
      });
      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text && text.length >= 10) return text;
      }
    } catch {
      // Fall through to deterministic fallback
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}

/**
 * Agent 3 (Async): Always redacts PII locally BEFORE calling Groq/Gemini for grounded coaching feedback.
 */
export async function auditProofSubmissionAsync(
  input: AuditProofInput,
  options: AsyncAuditOptions = {}
): Promise<ProofArtifact> {
  const nowDate = new Date();
  const createdAt = nowDate.toISOString();
  const expiresAt = addDaysIso(nowDate, RETENTION_DAYS);

  // STRICT PDPA RULE: Redact PII locally BEFORE any LLM API sees the text.
  const { sanitizedText, redactedPiiTypes } = redactPii(input.summaryText);
  const finalSummary = sanitizedText || '(ไม่มีข้อความสรุป)';
  const verifiedFacts = extractMissionFactsForAudit(options.activeMission);

  const llmFeedback = await generateLlmAuditFeedback({
    sanitizedSummary: finalSummary,
    topicTitle: input.topicTitle,
    varkMode: input.varkMode,
    verifiedFacts,
    env: options.env,
    fetchImpl: options.fetchImpl ?? fetch,
    timeoutMs: options.timeoutMs ?? 3000
  });

  const piiNotice =
    redactedPiiTypes.length > 0
      ? `ซ่อนข้อมูลส่วนตัวให้อัตโนมัติ (${redactedPiiTypes.join(', ')}) เพื่อความปลอดภัยของคุณแล้ว `
      : '';

  const auditorFeedback = llmFeedback
    ? `${piiNotice}${llmFeedback}`
    : buildAuditorFeedback(finalSummary, redactedPiiTypes, input.varkMode, input.topicTitle);

  const flexMessage = buildVerifiedArtifactFlex({
    topicTitle: input.topicTitle,
    templateType: input.templateType,
    varkMode: input.varkMode,
    sanitizedSummary: finalSummary,
    auditorFeedback,
    createdAt
  });

  return {
    id: `proof_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    userHash: input.userHash,
    missionId: input.missionId,
    topicTitle: input.topicTitle,
    templateType: input.templateType,
    varkMode: input.varkMode,
    sanitizedSummary: finalSummary,
    redactedPiiTypes,
    auditorFeedback,
    flexMessage,
    createdAt,
    expiresAt
  };
}
