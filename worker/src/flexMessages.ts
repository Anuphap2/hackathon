import {
  PRESET_TOPICS,
  extractBaseRoadmapTitle,
  type MissionTagPayload,
  type ProofArtifact,
  type SimulatorChatMessage,
  type SimulatorQuickReply,
  type VarkMode
} from '@sparkstep/shared';
import { getLiffBaseUrl, getPublicAssetUrl, type WorkerEnv } from './env.js';

export const VARK_LABELS: Record<VarkMode, string> = {
  V: 'สายดูภาพ',
  A: 'สายฟังเล่า',
  R: 'สายอ่านสรุป',
  K: 'สายลองทำจริง'
};

/** Saved text keeps markers such as [REDACTED_PHONE]; learners see dots instead. */
export function maskRedactionTags(text: string): string {
  return text.replace(/\[REDACTED_[A-Z_]+\]/g, '•••••');
}

/** Same, for a whole saved card: cards stored before masking still hold the markers. */
export function maskFlexRedactionTags<T extends Record<string, unknown>>(flex: T): T {
  return JSON.parse(maskRedactionTags(JSON.stringify(flex))) as T;
}

export const FLEX_CARD_THEME = {
  primary: '#3A00F8',
  accent: '#FFF839',
  surface: '#FFFFFF',
  calloutBg: '#F0EFFB',
  highlightBg: '#FEF9DC',
  divider: '#D3CFF4',
  textPrimary: '#18181B',
  textBody: '#232536',
  textMuted: '#52525B',
  headerText: '#FFFFFF'
} as const;

export interface StandardFlexBodyLine {
  text: string;
  tone?: 'primary' | 'muted' | 'accent';
  bold?: boolean;
  size?: 'xxs' | 'xs' | 'sm';
}

export interface StandardFlexCardSpec {
  eyebrow: string;
  title: string;
  subtitle?: string;
  callout?: {
    label?: string;
    lines: string[];
  };
  lines?: StandardFlexBodyLine[];
  highlight?: {
    label?: string;
    text: string;
    subtext?: string;
  };
  actions?: Array<Record<string, unknown>>;
  footerNote?: string;
}

const LINE_TONE_COLOR: Record<NonNullable<StandardFlexBodyLine['tone']>, string> = {
  primary: FLEX_CARD_THEME.textPrimary,
  muted: FLEX_CARD_THEME.textMuted,
  accent: FLEX_CARD_THEME.primary
};

/**
 * Single unified Flex Bubble pattern for all non-image cards across LINE OA & LIFF.
 * Header (#3A00F8 + #FFF839 eyebrow + white title) -> Body (subtitle / #F0EFFB callout / lines / #FEF9DC highlight) -> Footer (actions or note).
 */
export function buildStandardFlexBubble(spec: StandardFlexCardSpec): Record<string, unknown> {
  const bodyContents: Array<Record<string, unknown>> = [];

  if (spec.subtitle) {
    bodyContents.push({
      type: 'text',
      text: spec.subtitle,
      size: 'xs',
      color: FLEX_CARD_THEME.textMuted,
      wrap: true
    });
  }

  if (spec.callout && spec.callout.lines.length > 0) {
    const calloutContents: Array<Record<string, unknown>> = [];
    if (spec.callout.label) {
      calloutContents.push({
        type: 'text',
        text: spec.callout.label,
        size: 'xs',
        color: FLEX_CARD_THEME.primary,
        weight: 'bold',
        wrap: true
      });
    }
    for (const line of spec.callout.lines) {
      calloutContents.push({
        type: 'text',
        text: line,
        size: 'xs',
        color: FLEX_CARD_THEME.textBody,
        wrap: true
      });
    }
    bodyContents.push({
      type: 'box',
      layout: 'vertical',
      backgroundColor: FLEX_CARD_THEME.calloutBg,
      cornerRadius: '10px',
      paddingAll: '10px',
      spacing: 'xs',
      contents: calloutContents
    });
  }

  if (spec.lines && spec.lines.length > 0) {
    if (bodyContents.length > 0) {
      bodyContents.push({ type: 'separator', color: FLEX_CARD_THEME.divider });
    }
    for (const line of spec.lines) {
      bodyContents.push({
        type: 'text',
        text: line.text,
        size: line.size ?? 'xs',
        color: LINE_TONE_COLOR[line.tone ?? 'primary'],
        ...(line.bold ? { weight: 'bold' } : {}),
        wrap: true
      });
    }
  }

  if (spec.highlight) {
    const highlightContents: Array<Record<string, unknown>> = [];
    if (spec.highlight.label) {
      highlightContents.push({
        type: 'text',
        text: spec.highlight.label,
        size: 'xs',
        color: FLEX_CARD_THEME.primary,
        weight: 'bold',
        wrap: true
      });
    }
    highlightContents.push({
      type: 'text',
      text: spec.highlight.text,
      size: 'xs',
      color: FLEX_CARD_THEME.textPrimary,
      wrap: true
    });
    if (spec.highlight.subtext) {
      highlightContents.push({
        type: 'text',
        text: spec.highlight.subtext,
        size: 'xxs',
        color: FLEX_CARD_THEME.textMuted,
        wrap: true
      });
    }
    bodyContents.push({
      type: 'box',
      layout: 'vertical',
      backgroundColor: FLEX_CARD_THEME.highlightBg,
      cornerRadius: '10px',
      paddingAll: '10px',
      spacing: 'xs',
      contents: highlightContents
    });
  }

  const bubble: Record<string, unknown> = {
    type: 'bubble',
    size: 'kilo',
    header: {
      type: 'box',
      layout: 'vertical',
      backgroundColor: FLEX_CARD_THEME.primary,
      paddingAll: '14px',
      contents: [
        {
          type: 'text',
          text: spec.eyebrow,
          color: FLEX_CARD_THEME.accent,
          weight: 'bold',
          size: 'xs',
          wrap: true
        },
        {
          type: 'text',
          text: spec.title,
          color: FLEX_CARD_THEME.headerText,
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
      backgroundColor: FLEX_CARD_THEME.surface,
      paddingAll: '14px',
      contents: bodyContents
    }
  };

  if (spec.actions && spec.actions.length > 0) {
    bubble.footer = {
      type: 'box',
      layout: 'vertical',
      spacing: 'xs',
      backgroundColor: FLEX_CARD_THEME.surface,
      paddingAll: '12px',
      paddingTop: '4px',
      contents: spec.actions
    };
  } else if (spec.footerNote) {
    bubble.footer = {
      type: 'box',
      layout: 'vertical',
      spacing: 'xs',
      backgroundColor: FLEX_CARD_THEME.surface,
      paddingAll: '12px',
      paddingTop: '4px',
      contents: [
        { type: 'separator', color: FLEX_CARD_THEME.divider },
        {
          type: 'text',
          text: spec.footerNote,
          size: 'xxs',
          color: FLEX_CARD_THEME.textMuted,
          align: 'center',
          wrap: true,
          margin: 'xs'
        }
      ]
    };
  }

  return bubble;
}

export function buildStandardFlexMessage(
  altText: string,
  spec: StandardFlexCardSpec
): Record<string, unknown> {
  return {
    type: 'flex',
    altText: altText.slice(0, 400),
    contents: buildStandardFlexBubble(spec)
  };
}

export function buildStandardFlexCarousel(
  altText: string,
  bubbles: Array<Record<string, unknown>>
): Record<string, unknown> {
  return {
    type: 'flex',
    altText: altText.slice(0, 400),
    contents: {
      type: 'carousel',
      contents: bubbles
    }
  };
}

export function postbackButton(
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

export function uriButton(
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

export function attachQuickReply(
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

export function makeBotFlexMessage(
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

export function buildWelcomeIntroFlexMessage(
  env?: WorkerEnv,
  requestUrl?: string
): Record<string, unknown> {
  const imageUrl = getPublicAssetUrl('/images/learning-guide.png?v=5', env, requestUrl);
  return {
    type: 'flex',
    altText: '1st-ep · เครื่องมือเรียนรู้สั้น ๆ ใน 3 นาที ในรูปแบบที่เข้าใจง่ายสำหรับคุณ',
    contents: {
      type: 'bubble',
      size: 'giga',
      hero: {
        type: 'image',
        url: imageUrl,
        size: 'full',
        aspectRatio: '1:1',
        aspectMode: 'cover'
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: '#FFFFFF',
        paddingTop: '8px',
        paddingBottom: '12px',
        paddingStart: '12px',
        paddingEnd: '12px',
        spacing: 'sm',
        contents: [
          postbackButton(
            'ค้นหาสไตล์การเรียนของฉัน',
            'action=start_vark_quiz',
            'primary',
            '#3A00F8'
          )
        ]
      }
    }
  };
}

export function buildPdpaFlexMessage(
  env?: WorkerEnv,
  requestUrl?: string
): Record<string, unknown> {
  const imageUrl = getPublicAssetUrl('/images/pdpa-consent.png?v=5', env, requestUrl);
  return {
    type: 'flex',
    altText: 'ขอความยินยอมการใช้ข้อมูลส่วนบุคคล (PDPA) · 1st-ep',
    contents: {
      type: 'bubble',
      size: 'giga',
      hero: {
        type: 'image',
        url: imageUrl,
        size: 'full',
        aspectRatio: '1:1',
        aspectMode: 'cover'
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        spacing: 'sm',
        backgroundColor: '#FFFFFF',
        paddingTop: '8px',
        paddingBottom: '12px',
        paddingStart: '12px',
        paddingEnd: '12px',
        contents: [
          postbackButton('ยินยอมและดำเนินการต่อ', 'action=pdpa_accept', 'primary', '#3A00F8'),
          postbackButton('อ่านนโยบายความเป็นส่วนตัว', 'action=pdpa_policy', 'secondary')
        ]
      }
    }
  };
}

export function quizQuestionText(step: 1 | 2 | 3): string {
  if (step === 1) {
    return 'เวลาเริ่มเรียนเรื่องใหม่ คุณเข้าใจเร็วสุดจากแบบไหน?';
  }
  if (step === 2) {
    return 'ถ้ามีเวลาวันละ 3 นาที อยากได้เนื้อหาแบบไหน?';
  }
  return 'ตอนทบทวนให้จำแม่น ชอบวิธีไหนที่สุด?';
}

function buildVarkQuizBubble(
  step: 1 | 2 | 3,
  env?: WorkerEnv,
  requestUrl?: string
): Record<string, unknown> {
  const imageUrl = getPublicAssetUrl(`/images/vark-quiz-${step}.png?v=2`, env, requestUrl);
  return {
    type: 'bubble',
    size: 'giga',
    hero: {
      type: 'image',
      url: imageUrl,
      size: 'full',
      aspectRatio: '4:3',
      aspectMode: 'cover'
    }
  };
}

export function buildVarkQuizFlexMessage(
  step: 1 | 2 | 3,
  env?: WorkerEnv,
  requestUrl?: string
): Record<string, unknown> {
  const question = quizQuestionText(step);
  return {
    type: 'flex',
    altText: `ค้นหาสไตล์การเรียน (${step}/3): ${question}`,
    contents: buildVarkQuizBubble(step, env, requestUrl)
  };
}

export function buildVarkQuizCarouselFlexMessage(
  env?: WorkerEnv,
  requestUrl?: string
): Record<string, unknown> {
  return buildStandardFlexCarousel(
    'ค้นหาสไตล์การเรียน ปัดซ้ายขวาเพื่อดูทั้ง 3 ข้อ',
    [
      buildVarkQuizBubble(1, env, requestUrl),
      buildVarkQuizBubble(2, env, requestUrl),
      buildVarkQuizBubble(3, env, requestUrl)
    ]
  );
}

export function buildHowToLearnGuideFlexMessage(
  env?: WorkerEnv,
  requestUrl?: string
): Record<string, unknown> {
  const imageUrl = getPublicAssetUrl('/images/how-to-learn-guide.png?v=1', env, requestUrl);
  return {
    type: 'flex',
    altText: 'เริ่มเรียนต่อยังไง? ทำตาม 3 ขั้นตอนนี้ได้เลย: 1) เลือกบทเรียน 2) พิมพ์หัวข้อที่อยากเรียน 3) เริ่มเรียนได้เลย',
    contents: {
      type: 'bubble',
      size: 'giga',
      hero: {
        type: 'image',
        url: imageUrl,
        size: 'full',
        aspectRatio: '16:9',
        aspectMode: 'cover'
      }
    }
  };
}

export function buildTopicCarouselFlexMessage(varkMode: VarkMode): Record<string, unknown> {
  const bubbles = PRESET_TOPICS.map((topic) =>
    buildStandardFlexBubble({
      eyebrow: `${topic.category} · ~${topic.estimatedMin} นาที`,
      title: topic.title,
      subtitle: topic.subtitle,
      callout: {
        lines: [`จัดบทเรียนสำหรับ${VARK_LABELS[varkMode]}`]
      },
      actions: [
        postbackButton(
          'เริ่มบทเรียนนี้',
          `action=pick_topic&topicId=${topic.id}`,
          'primary',
          FLEX_CARD_THEME.primary
        )
      ]
    })
  );

  return buildStandardFlexCarousel(
    `เลือกบทเรียน 3 นาที (${VARK_LABELS[varkMode]}) หรือพิมพ์หัวข้อที่อยากเรียน`,
    bubbles
  );
}

const LINE_URI_MAX_LENGTH = 1000;

export function buildMissionFlexMessage(
  mission: MissionTagPayload,
  env?: WorkerEnv
): Record<string, unknown> {
  const tags = mission.tags;
  const lines: StandardFlexBodyLine[] = [];

  if (mission.templateType === 'audio') {
    const audioScript = tags['[[AUDIO_SCRIPT]]'];
    if (audioScript) {
      lines.push({ text: audioScript.intro, bold: true });
      for (const seg of audioScript.segments.slice(0, 3)) {
        lines.push({ text: `• [${seg.keyWord}] ${seg.speaker}: ${seg.text}` });
      }
    }
    if (tags['[[CHEAT_SHEET]]']) {
      const sheet = tags['[[CHEAT_SHEET]]'];
      lines.push(
        { text: `• ${sheet.line1}` },
        { text: `• ${sheet.line2}` },
        { text: `• ${sheet.line3}` }
      );
    }
  } else if (mission.templateType === 'read' && tags['[[CHEAT_SHEET]]']) {
    const sheet = tags['[[CHEAT_SHEET]]'];
    lines.push(
      { text: sheet.line1 },
      { text: sheet.line2 },
      { text: sheet.line3 },
      { text: `ตัวอย่าง: ${sheet.example}`, tone: 'muted' }
    );
  } else if (mission.templateType === 'visual' && tags['[[VISUAL_PRESET]]']) {
    const preset = tags['[[VISUAL_PRESET]]'];
    const animSteps = tags['[[ANIMATION_STEPS]]'];
    if (animSteps && animSteps.length > 0) {
      lines.push({
        text: `แอนิเมชัน ${animSteps.length} ขั้นตอน: ${animSteps.map((s) => s.title).join(' → ')}`,
        tone: 'accent',
        bold: true
      });
    }
    lines.push(
      { text: `เทียบภาพรวม: ${preset.leftLabel} กับ ${preset.rightLabel}`, bold: true },
      {
        text: `ค่าแนะนำ (${preset.paramName}): ${preset.defaultValue} ${preset.paramUnit}`,
        tone: 'accent',
        bold: true
      },
      ...preset.takeaways.map((item) => ({ text: `• ${item}` }))
    );
  } else {
    const pairs = [
      tags['[[MATCH_PAIR_1]]'],
      tags['[[MATCH_PAIR_2]]'],
      tags['[[MATCH_PAIR_3]]'],
      tags['[[MATCH_PAIR_4]]']
    ].filter((p): p is NonNullable<typeof p> => Boolean(p));

    for (const pair of pairs) {
      lines.push({ text: `• ${pair.term}: ${pair.meaning}` });
    }
  }

  const sourceTitle = tags['[[SOURCE_TITLE]]'];
  const sourceUrl = tags['[[SOURCE_URL]]'];
  const hasValidSourceUrl =
    typeof sourceUrl === 'string' &&
    sourceUrl.startsWith('https://') &&
    sourceUrl.length <= 900;

  if (sourceTitle) {
    lines.push({
      text: `อ้างอิงจาก: ${sourceTitle}`,
      tone: 'muted',
      size: 'xxs'
    });
  }

  const liffCtaLabels: Record<MissionTagPayload['templateType'], string> = {
    matching: 'เปิดหน้าเล่นเกม',
    visual: 'เปิดดูภาพประกอบ',
    audio: 'เปิดหน้าฟังเสียง',
    read: 'เปิดหน้าบทเรียน'
  };

  const liffBase = getLiffBaseUrl(env);
  const actions: Array<Record<string, unknown>> = [];
  if (liffBase) {
    const { roadmapStep } = mission;
    const hasStep = typeof roadmapStep === 'number' && Number.isFinite(roadmapStep);
    const isPresetTopic = PRESET_TOPICS.some((t) => t.id === mission.topicId);
    const queryParams = new URLSearchParams({ topicId: mission.topicId });
    if (hasStep) {
      queryParams.set('step', String(roadmapStep));
    }
    const playUrl = () => `${liffBase}/play/${mission.templateType}?${queryParams.toString()}`;
    const linkTitle = (
      mission.roadmapTopicTitle || extractBaseRoadmapTitle(tags['[[TOPIC_TITLE]]'] ?? '')
    ).trim();
    if (linkTitle && (!isPresetTopic || hasStep)) {
      queryParams.set('topicTitle', linkTitle);
      // Encoded Thai is 9 characters per letter, and LINE rejects the whole message above this limit.
      if (playUrl().length > LINE_URI_MAX_LENGTH) queryParams.delete('topicTitle');
    }

    actions.push(
      uriButton(
        liffCtaLabels[mission.templateType] ?? 'เปิดหน้าบทเรียน',
        playUrl(),
        'primary',
        FLEX_CARD_THEME.primary
      )
    );
  }
  if (hasValidSourceUrl && sourceUrl) {
    actions.push(uriButton('อ่านแหล่งอ้างอิง', sourceUrl, 'secondary'));
  }
  actions.push(postbackButton('เปลี่ยนหัวข้อ', 'action=start_mission', 'secondary'));

  return buildStandardFlexMessage(
    `บทเรียน ${tags['[[ESTIMATED_MIN]]']} นาที: ${tags['[[TOPIC_TITLE]]']}`,
    {
      eyebrow: `~${tags['[[ESTIMATED_MIN]]']} นาที · ${VARK_LABELS[mission.varkMode]}`,
      title: tags['[[TOPIC_TITLE]]'],
      subtitle: tags['[[TOPIC_SUBTITLE]]'],
      callout: tags['[[ELI12_ANALOGY]]']
        ? {
            label: 'เปรียบเทียบให้เห็นภาพ',
            lines: [tags['[[ELI12_ANALOGY]]']]
          }
        : undefined,
      lines,
      highlight: {
        label: 'ลองสรุปสั้นๆ',
        text: tags['[[QUIZ_PROMPT]]'],
        subtext: 'พิมพ์สรุป 1 บรรทัดส่งกลับมาในแชทนี้ได้เลย!'
      },
      actions
    }
  );
}

export function buildPortfolioCarouselFlexMessage(
  proofs: ProofArtifact[],
  env?: WorkerEnv
): Record<string, unknown> {
  const latestFive = proofs.slice(0, 5);
  const bubbles = latestFive
    .map((p) => p.flexMessage.contents as Record<string, unknown> | undefined)
    .filter((b): b is Record<string, unknown> => Boolean(b && b.type === 'bubble'))
    .map(maskFlexRedactionTags);

  const liffBase = getLiffBaseUrl(env);
  if (liffBase) {
    bubbles.push(
      buildStandardFlexBubble({
        eyebrow: 'คลังสรุปการเรียน',
        title: `รวมทั้งหมด ${proofs.length} ชิ้น`,
        callout: {
          lines: ['เปิดดูประวัติการเรียนทั้งหมดหรือจัดการข้อมูลของคุณได้ทุกเมื่อ']
        },
        actions: [
          uriButton('เปิดคลังสรุปของฉัน', `${liffBase}/portfolio`, 'primary', FLEX_CARD_THEME.primary),
          postbackButton('เรียนเรื่องถัดไป', 'action=start_mission', 'secondary')
        ]
      })
    );
  }

  return buildStandardFlexCarousel(
    `คลังสรุปการเรียนของคุณ (${proofs.length} ชิ้น)`,
    bubbles
  );
}

export function buildVarkMenuFlexMessage(current: VarkMode): Record<string, unknown> {
  return buildStandardFlexMessage(`เปลี่ยนสไตล์การเรียน (ปัจจุบัน: ${VARK_LABELS[current]})`, {
    eyebrow: `สไตล์ปัจจุบัน: ${VARK_LABELS[current]}`,
    title: 'เลือกรูปแบบบทเรียนที่ชอบ',
    callout: {
      lines: ['แตะแบบที่ชอบด้านล่าง บทเรียนถัดไปจะเปลี่ยนตามทันที']
    },
    actions: [
      postbackButton(
        VARK_LABELS.V,
        'action=set_vark&mode=V',
        current === 'V' ? 'primary' : 'secondary',
        current === 'V' ? FLEX_CARD_THEME.primary : undefined
      ),
      postbackButton(
        VARK_LABELS.A,
        'action=set_vark&mode=A',
        current === 'A' ? 'primary' : 'secondary',
        current === 'A' ? FLEX_CARD_THEME.primary : undefined
      ),
      postbackButton(
        VARK_LABELS.R,
        'action=set_vark&mode=R',
        current === 'R' ? 'primary' : 'secondary',
        current === 'R' ? FLEX_CARD_THEME.primary : undefined
      ),
      postbackButton(
        VARK_LABELS.K,
        'action=set_vark&mode=K',
        current === 'K' ? 'primary' : 'secondary',
        current === 'K' ? FLEX_CARD_THEME.primary : undefined
      )
    ]
  });
}

export function buildAiConsentFlexMessage(): Record<string, unknown> {
  return buildStandardFlexMessage('ให้ AI ช่วยทำบทเรียนไหม', {
    eyebrow: 'เลือกได้ เปลี่ยนทีหลังได้',
    title: 'ให้ AI ช่วยทำบทเรียนไหม',
    callout: {
      lines: [
        '• ถ้าให้ช่วย: ส่งหัวข้อและสรุปที่ซ่อนข้อมูลส่วนตัวแล้วไปให้ AI บทเรียนจะตรงเรื่องที่คุณพิมพ์',
        '• ถ้าไม่ใช้: เรียนจากบทเรียนที่เตรียมไว้ ไม่ส่งข้อความของคุณให้ AI'
      ]
    },
    actions: [
      postbackButton('ให้ AI ช่วย', 'action=set_ai&on=1', 'primary', FLEX_CARD_THEME.primary),
      postbackButton('ไม่ใช้ AI', 'action=set_ai&on=0', 'secondary')
    ]
  });
}

export function buildPdpaMenuFlexMessage(env?: WorkerEnv): Record<string, unknown> {
  const liffBase = getLiffBaseUrl(env);
  const actions: Array<Record<string, unknown>> = [
    postbackButton('ดูคลังสรุปการเรียน', 'action=open_portfolio', 'secondary'),
    postbackButton('ตั้งค่าการใช้ AI', 'action=ai_menu', 'secondary'),
    postbackButton('ลบข้อมูลทั้งหมด', 'action=pdpa_delete', 'secondary')
  ];
  if (liffBase) {
    actions.unshift(
      uriButton('จัดการข้อมูลของฉัน', `${liffBase}/portfolio`, 'primary', FLEX_CARD_THEME.primary)
    );
  }

  return buildStandardFlexMessage('จัดการข้อมูลส่วนตัวของคุณ', {
    eyebrow: 'ความเป็นส่วนตัวของคุณ',
    title: 'จัดการข้อมูลของคุณ',
    callout: {
      lines: [
        '• ซ่อนข้อมูลส่วนตัวให้อัตโนมัติ (เช่น เบอร์โทร อีเมล) ก่อนบันทึก และเก็บไว้เพียง 90 วัน',
        '• ลบข้อมูลทั้งหมดของคุณได้ทันทีทุกเมื่อที่ต้องการ'
      ]
    },
    actions
  });
}
