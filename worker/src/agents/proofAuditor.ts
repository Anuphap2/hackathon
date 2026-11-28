import type { ProofArtifact, TemplateType, VarkMode } from '@sparkstep/shared';
import { addDaysIso, RETENTION_DAYS } from '../db.js';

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
  matching: 'Matching Sprint',
  visual: 'Visual Canvas',
  read: '1-Card Cheat Sheet'
};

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
      ? `ระบบตรวจพบและซ่อนข้อมูลส่วนบุคคล (${redactedPiiTypes.join(', ')}) เพื่อความปลอดภัย PDPA ให้แล้ว `
      : '';

  if (cleanWordCount < 12) {
    return `${piiNotice}บันทึกหลักฐานเรื่อง "${topicTitle}" แล้ว! คราวหน้าลองขยายตัวอย่างสั้นๆ อีก 1 วลี เพื่อให้กลับมาทบทวนในโหมด ${varkMode} ได้ชัดขึ้นนะ`;
  }

  const varkPraise: Record<VarkMode, string> = {
    V: 'สรุปเห็นภาพรวมและจุดเชื่อมโยงได้ชัดเจนมาก',
    A: 'ภาษาอ่านลื่นเป็นธรรมชาติเหมือนเล่าให้เพื่อนฟังเลย',
    R: 'จับประเด็นสำคัญเป็นข้อความได้กระชับและแม่นยำมาก',
    K: 'เชื่อมโยงสู่การลงมือทำจริงได้ชัดเจนพร้อมนำไปใช้ทันที'
  };

  return `${piiNotice}ผ่านการตรวจสอบ Micro-Artifact! ${varkPraise[varkMode]} (+1 Streak)`;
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

  return {
    type: 'flex',
    altText: `Verified Micro-Artifact: ${params.topicTitle}`,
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
            text: 'VERIFIED MICRO-ARTIFACT',
            color: '#FFFFFF',
            weight: 'bold',
            size: 'xs'
          },
          {
            type: 'text',
            text: params.topicTitle,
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
            type: 'box',
            layout: 'horizontal',
            spacing: 'sm',
            contents: [
              {
                type: 'text',
                text: `VARK: ${params.varkMode}`,
                size: 'xs',
                color: '#06C755',
                weight: 'bold',
                flex: 1
              },
              {
                type: 'text',
                text: TEMPLATE_LABEL[params.templateType],
                size: 'xs',
                color: '#71717A',
                align: 'end',
                flex: 2
              }
            ]
          },
          {
            type: 'separator',
            margin: 'sm'
          },
          {
            type: 'text',
            text: 'สรุป 1 บรรทัดของคุณ',
            size: 'xs',
            color: '#71717A',
            weight: 'bold',
            margin: 'sm'
          },
          {
            type: 'text',
            text: params.sanitizedSummary,
            size: 'sm',
            color: '#18181B',
            wrap: true
          },
          {
            type: 'box',
            layout: 'vertical',
            backgroundColor: '#FFFBEB',
            cornerRadius: '8px',
            paddingAll: '10px',
            margin: 'sm',
            contents: [
              {
                type: 'text',
                text: params.auditorFeedback,
                size: 'xs',
                color: '#92400E',
                wrap: true
              }
            ]
          }
        ]
      },
      footer: {
        type: 'box',
        layout: 'horizontal',
        backgroundColor: '#FAF8F5',
        paddingAll: '10px',
        contents: [
          {
            type: 'text',
            text: `SparkStep 1st-ep • ${dateLabel}`,
            size: 'xxs',
            color: '#A1A1AA',
            flex: 1
          },
          {
            type: 'text',
            text: 'Reply-Only ฿0',
            size: 'xxs',
            color: '#06C755',
            weight: 'bold',
            align: 'end'
          }
        ]
      }
    }
  };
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
