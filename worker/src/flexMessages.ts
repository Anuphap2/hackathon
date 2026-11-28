import {
  PRESET_TOPICS,
  type MissionTagPayload,
  type ProofArtifact,
  type SimulatorChatMessage,
  type SimulatorQuickReply,
  type VarkMode
} from '@sparkstep/shared';
import { getLiffBaseUrl, type WorkerEnv } from './env.js';

const VARK_LABELS: Record<VarkMode, string> = {
  V: 'Visual (ภาพและแผนภาพ)',
  A: 'Aural (เสียงและการเล่าเรื่อง)',
  R: 'Read/Write (สรุปสั้นและจดบันทึก)',
  K: 'Kinesthetic (จับคู่และลงมือทำ)'
};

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

export function buildWelcomeIntroFlexMessage(): Record<string, unknown> {
  const varkCard = (
    emoji: string,
    title: string,
    desc: string,
    accentBg: string
  ): Record<string, unknown> => ({
    type: 'box',
    layout: 'vertical',
    flex: 1,
    backgroundColor: '#FFFFFF',
    cornerRadius: '14px',
    paddingAll: '10px',
    borderWidth: '1px',
    borderColor: '#E5E7F5',
    spacing: 'xs',
    contents: [
      {
        type: 'box',
        layout: 'vertical',
        backgroundColor: accentBg,
        cornerRadius: '10px',
        paddingAll: '6px',
        alignItems: 'center',
        contents: [
          {
            type: 'text',
            text: emoji,
            size: 'xl',
            align: 'center'
          }
        ]
      },
      {
        type: 'box',
        layout: 'vertical',
        backgroundColor: '#FFF839',
        cornerRadius: '99px',
        paddingTop: '3px',
        paddingBottom: '3px',
        paddingStart: '6px',
        paddingEnd: '6px',
        contents: [
          {
            type: 'text',
            text: title,
            size: 'xs',
            weight: 'bold',
            color: '#18181B',
            align: 'center'
          }
        ]
      },
      {
        type: 'text',
        text: desc,
        size: 'xxs',
        color: '#232536',
        wrap: true,
        align: 'center'
      }
    ]
  });

  return {
    type: 'flex',
    altText: '1st-ep (SparkStep) · เครื่องมือเรียนรู้สั้น ๆ ใน 3 นาที ที่เหมาะกับสไตล์ VARK ของคุณ',
    contents: {
      type: 'bubble',
      size: 'mega',
      header: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: '#3A00F8',
        paddingAll: '18px',
        spacing: 'sm',
        contents: [
          {
            type: 'box',
            layout: 'horizontal',
            alignItems: 'center',
            spacing: 'md',
            contents: [
              {
                type: 'box',
                layout: 'vertical',
                flex: 3,
                contents: [
                  {
                    type: 'text',
                    text: '⭐ 1st-ep',
                    size: 'xxl',
                    weight: 'bold',
                    color: '#FFFFFF'
                  },
                  {
                    type: 'text',
                    text: '(SparkStep)',
                    size: 'sm',
                    weight: 'bold',
                    color: '#FFF839'
                  }
                ]
              },
              {
                type: 'box',
                layout: 'vertical',
                flex: 4,
                backgroundColor: '#F9F9F9',
                cornerRadius: '14px',
                paddingAll: '10px',
                contents: [
                  {
                    type: 'text',
                    text: 'เครื่องมือเรียนรู้สั้น ๆ ที่เหมาะกับสไตล์ของคุณ',
                    size: 'xs',
                    weight: 'bold',
                    color: '#18181B',
                    wrap: true,
                    align: 'center'
                  }
                ]
              }
            ]
          }
        ]
      },
      body: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: '#FFFFFF',
        paddingAll: '16px',
        spacing: 'md',
        contents: [
          {
            type: 'box',
            layout: 'vertical',
            backgroundColor: '#FFF839',
            cornerRadius: '99px',
            paddingTop: '6px',
            paddingBottom: '6px',
            paddingStart: '14px',
            paddingEnd: '14px',
            contents: [
              {
                type: 'text',
                text: '1st-ep ช่วยคุณทำอะไร?',
                size: 'md',
                weight: 'bold',
                color: '#2500BD',
                align: 'center'
              }
            ]
          },
          {
            type: 'text',
            text: 'ช่วยให้คุณเรียนรู้ทักษะหรือความรู้ใหม่ได้อย่างรวดเร็ว ใน 3 นาที พร้อมเนื้อหาและกิจกรรมที่ปรับตามสไตล์การเรียนรู้ (VARK) ของคุณ',
            size: 'xs',
            color: '#1E2030',
            wrap: true
          },
          {
            type: 'box',
            layout: 'horizontal',
            backgroundColor: '#F0EFFB',
            cornerRadius: '14px',
            paddingAll: '10px',
            spacing: 'sm',
            contents: [
              {
                type: 'box',
                layout: 'vertical',
                flex: 1,
                contents: [
                  {
                    type: 'text',
                    text: '⏱️ 3 นาที',
                    size: 'xs',
                    weight: 'bold',
                    color: '#3A00F8',
                    align: 'center'
                  },
                  {
                    type: 'text',
                    text: 'เรียนรู้สั้นกระชับ',
                    size: 'xxs',
                    color: '#18181B',
                    wrap: true,
                    align: 'center'
                  }
                ]
              },
              { type: 'separator', color: '#D3CFF4' },
              {
                type: 'box',
                layout: 'vertical',
                flex: 1,
                contents: [
                  {
                    type: 'text',
                    text: '🎯 VARK',
                    size: 'xs',
                    weight: 'bold',
                    color: '#3A00F8',
                    align: 'center'
                  },
                  {
                    type: 'text',
                    text: 'ปรับตามสไตล์คุณ',
                    size: 'xxs',
                    color: '#18181B',
                    wrap: true,
                    align: 'center'
                  }
                ]
              },
              { type: 'separator', color: '#D3CFF4' },
              {
                type: 'box',
                layout: 'vertical',
                flex: 1,
                contents: [
                  {
                    type: 'text',
                    text: '🏅 Proof',
                    size: 'xs',
                    weight: 'bold',
                    color: '#3A00F8',
                    align: 'center'
                  },
                  {
                    type: 'text',
                    text: 'สะสมผลงานได้',
                    size: 'xxs',
                    color: '#18181B',
                    wrap: true,
                    align: 'center'
                  }
                ]
              }
            ]
          },
          {
            type: 'box',
            layout: 'vertical',
            backgroundColor: '#FFF839',
            cornerRadius: '99px',
            paddingTop: '5px',
            paddingBottom: '5px',
            paddingStart: '12px',
            paddingEnd: '12px',
            contents: [
              {
                type: 'text',
                text: 'รู้จักสไตล์การเรียนรู้ VARK',
                size: 'sm',
                weight: 'bold',
                color: '#18181B',
                align: 'center'
              }
            ]
          },
          {
            type: 'box',
            layout: 'vertical',
            backgroundColor: '#F5F5FB',
            cornerRadius: '16px',
            paddingAll: '10px',
            spacing: 'sm',
            contents: [
              {
                type: 'box',
                layout: 'horizontal',
                spacing: 'sm',
                contents: [
                  varkCard('🖼️', 'Visual', 'เรียนรู้จากภาพ แผนภาพ สี และสื่อแบบ Visual', '#FFE4F0'),
                  varkCard('🎧', 'Auditory', 'เรียนรู้จากการฟัง เสียง บทสนทนา หรือจังหวะ', '#DCF7E0')
                ]
              },
              {
                type: 'box',
                layout: 'horizontal',
                spacing: 'sm',
                contents: [
                  varkCard('📖', 'Read / Write', 'เรียนรู้จากการอ่าน สรุป และการเขียนจดโน้ต', '#E0E4FF'),
                  varkCard('✏️', 'Kinesthetic', 'เรียนรู้จากการลงมือทำ ทดลอง เล่นเกม', '#FFEBD6')
                ]
              }
            ]
          }
        ]
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        paddingAll: '12px',
        paddingTop: '4px',
        contents: [
          {
            type: 'box',
            layout: 'vertical',
            backgroundColor: '#3A00F8',
            cornerRadius: '99px',
            paddingAll: '12px',
            action: {
              type: 'postback',
              label: 'เริ่มแบบทดสอบ',
              data: 'action=start_vark_quiz',
              displayText: 'เริ่มแบบทดสอบ ค้นหาสไตล์การเรียนรู้'
            },
            contents: [
              {
                type: 'text',
                text: '📋 เริ่มแบบทดสอบ  ›',
                size: 'md',
                weight: 'bold',
                color: '#FFFFFF',
                align: 'center'
              },
              {
                type: 'text',
                text: 'ค้นหาสไตล์การเรียนรู้ของคุณ',
                size: 'xs',
                weight: 'bold',
                color: '#FFF839',
                align: 'center'
              }
            ]
          }
        ]
      }
    }
  };
}

export function buildPdpaFlexMessage(): Record<string, unknown> {
  const pillHeader = (label: string): Record<string, unknown> => ({
    type: 'box',
    layout: 'vertical',
    backgroundColor: '#FFF839',
    cornerRadius: '99px',
    paddingTop: '4px',
    paddingBottom: '4px',
    paddingStart: '12px',
    paddingEnd: '12px',
    contents: [
      {
        type: 'text',
        text: label,
        size: 'xs',
        weight: 'bold',
        color: '#18181B',
        align: 'center'
      }
    ]
  });

  const infoColumn = (
    emoji: string,
    line1: string,
    line2: string
  ): Record<string, unknown> => ({
    type: 'box',
    layout: 'vertical',
    flex: 1,
    spacing: 'xs',
    contents: [
      {
        type: 'text',
        text: emoji,
        size: 'lg',
        align: 'center'
      },
      {
        type: 'text',
        text: line1,
        size: 'xxs',
        weight: 'bold',
        color: '#18181B',
        wrap: true,
        align: 'center'
      },
      {
        type: 'text',
        text: line2,
        size: 'xxs',
        color: '#52525B',
        wrap: true,
        align: 'center'
      }
    ]
  });

  return {
    type: 'flex',
    altText: 'ขอความยินยอมการใช้ข้อมูลส่วนบุคคล (PDPA) · 1st-ep (SparkStep)',
    contents: {
      type: 'bubble',
      size: 'mega',
      header: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: '#3A00F8',
        paddingAll: '18px',
        spacing: 'sm',
        contents: [
          {
            type: 'box',
            layout: 'horizontal',
            alignItems: 'center',
            spacing: 'md',
            contents: [
              {
                type: 'text',
                text: '⭐🛡️',
                size: 'xxl',
                flex: 0
              },
              {
                type: 'box',
                layout: 'vertical',
                flex: 1,
                spacing: 'xs',
                contents: [
                  {
                    type: 'text',
                    text: 'ขอความยินยอม',
                    color: '#FFFFFF',
                    weight: 'bold',
                    size: 'lg'
                  },
                  {
                    type: 'text',
                    text: 'การใช้ข้อมูลส่วนบุคคล',
                    color: '#FFFFFF',
                    weight: 'bold',
                    size: 'md',
                    wrap: true
                  },
                  {
                    type: 'box',
                    layout: 'vertical',
                    backgroundColor: '#FFF839',
                    cornerRadius: '99px',
                    paddingTop: '3px',
                    paddingBottom: '3px',
                    paddingStart: '12px',
                    paddingEnd: '12px',
                    margin: 'xs',
                    contents: [
                      {
                        type: 'text',
                        text: '(PDPA)',
                        color: '#18181B',
                        weight: 'bold',
                        size: 'sm',
                        align: 'center'
                      }
                    ]
                  }
                ]
              }
            ]
          }
        ]
      },
      body: {
        type: 'box',
        layout: 'vertical',
        spacing: 'md',
        backgroundColor: '#FFFFFF',
        paddingAll: '16px',
        contents: [
          {
            type: 'text',
            text: 'เพื่อให้ 1st-ep (SparkStep) ให้บริการการเรียนรู้แบบเฉพาะบุคคล และบันทึกผลงาน (Skill Proof) เราขอความยินยอมในการเก็บและใช้ข้อมูลของคุณ',
            size: 'xs',
            color: '#18181B',
            weight: 'bold',
            align: 'center',
            wrap: true
          },
          pillHeader('ข้อมูลที่เก็บ'),
          {
            type: 'box',
            layout: 'horizontal',
            backgroundColor: '#F0EFFB',
            cornerRadius: '14px',
            paddingAll: '10px',
            spacing: 'xs',
            contents: [
              infoColumn('💬', 'ข้อมูลบัญชี LINE', '(เช่น User ID)'),
              { type: 'separator', color: '#D3CFF4' },
              infoColumn('📋', 'ผลแบบทดสอบ', 'สไตล์การเรียนรู้ (VARK)'),
              { type: 'separator', color: '#D3CFF4' },
              infoColumn('🎓', 'ข้อมูลการเรียนรู้', 'และผลงาน (Skill Proof)')
            ]
          },
          pillHeader('วัตถุประสงค์ในการใช้ข้อมูล'),
          {
            type: 'box',
            layout: 'horizontal',
            backgroundColor: '#F0EFFB',
            cornerRadius: '14px',
            paddingAll: '10px',
            spacing: 'xs',
            contents: [
              infoColumn('🎯', 'ปรับรูปแบบการเรียนรู้', 'ให้เหมาะกับคุณ'),
              { type: 'separator', color: '#D3CFF4' },
              infoColumn('📊', 'ติดตามความก้าวหน้า', 'และสะสมผลงาน'),
              { type: 'separator', color: '#D3CFF4' },
              infoColumn('✨', 'พัฒนาคุณภาพ', 'การให้บริการ')
            ]
          },
          {
            type: 'box',
            layout: 'vertical',
            backgroundColor: '#FEF9DC',
            cornerRadius: '14px',
            paddingAll: '12px',
            spacing: 'xs',
            contents: [
              {
                type: 'text',
                text: '📅 เราจะเก็บข้อมูลของคุณไว้สูงสุด 90 วัน',
                size: 'xs',
                weight: 'bold',
                color: '#3A00F8',
                wrap: true
              },
              {
                type: 'text',
                text: 'คุณสามารถดูรายละเอียดนโยบายความเป็นส่วนตัวและจัดการหรือลบข้อมูลได้ทุกเมื่อ (PDPA ม.33)',
                size: 'xxs',
                color: '#232536',
                wrap: true
              }
            ]
          }
        ]
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        spacing: 'sm',
        backgroundColor: '#FFFFFF',
        paddingAll: '14px',
        paddingTop: '4px',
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

export function buildVarkQuizFlexMessage(step: 1 | 2 | 3): Record<string, unknown> {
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

export function buildTopicCarouselFlexMessage(varkMode: VarkMode): Record<string, unknown> {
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

export function buildMissionFlexMessage(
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
    }
  ];

  if (tags['[[ELI12_ANALOGY]]']) {
    bodyBlocks.push({
      type: 'box',
      layout: 'vertical',
      backgroundColor: '#ECFDF5',
      cornerRadius: '8px',
      paddingAll: '10px',
      margin: 'sm',
      contents: [
        {
          type: 'text',
          text: `เปรียบเทียบให้เห็นภาพ: ${tags['[[ELI12_ANALOGY]]']}`,
          size: 'xs',
          color: '#064E3B',
          wrap: true
        }
      ]
    });
  }

  bodyBlocks.push({ type: 'separator', margin: 'sm' });

  if (mission.templateType === 'audio') {
    const audioScript = tags['[[AUDIO_SCRIPT]]'];
    if (audioScript) {
      bodyBlocks.push({
        type: 'text',
        text: `🎙️ ${audioScript.intro}`,
        size: 'xs',
        color: '#18181B',
        weight: 'bold',
        wrap: true
      });
      for (const seg of audioScript.segments.slice(0, 3)) {
        bodyBlocks.push({
          type: 'text',
          text: `• [${seg.keyWord}] ${seg.speaker}: ${seg.text}`,
          size: 'xs',
          color: '#27272A',
          wrap: true
        });
      }
    }
    if (tags['[[CHEAT_SHEET]]']) {
      const sheet = tags['[[CHEAT_SHEET]]'];
      bodyBlocks.push(
        { type: 'text', text: sheet.line1, size: 'xs', color: '#18181B', wrap: true },
        { type: 'text', text: sheet.line2, size: 'xs', color: '#18181B', wrap: true },
        { type: 'text', text: sheet.line3, size: 'xs', color: '#18181B', wrap: true }
      );
    }
  } else if (mission.templateType === 'read' && tags['[[CHEAT_SHEET]]']) {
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
    const animSteps = tags['[[ANIMATION_STEPS]]'];
    if (animSteps && animSteps.length > 0) {
      bodyBlocks.push({
        type: 'text',
        text: `แอนิเมชัน ${animSteps.length} ขั้นตอน: ${animSteps.map((s) => s.title).join(' → ')}`,
        size: 'xs',
        color: '#047857',
        weight: 'bold',
        wrap: true
      });
    }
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

  const liffCtaLabels: Record<MissionTagPayload['templateType'], string> = {
    matching: 'เล่นเกมใน LINE (LIFF)',
    visual: 'ดูแอนิเมชัน (LIFF)',
    audio: 'ฟังแทนอ่าน (LIFF)',
    read: 'เปิดเล่นใน LINE (LIFF)'
  };

  const liffBase = getLiffBaseUrl(env);
  const footerContents: Array<Record<string, unknown>> = [];
  if (liffBase) {
    footerContents.push(
      uriButton(
        liffCtaLabels[mission.templateType] ?? 'เปิดเล่นใน LINE (LIFF)',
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

export function buildPortfolioCarouselFlexMessage(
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
            text: 'เปิดคลังใน LINE (LIFF) เพื่อดูประวัติทั้งหมดหรือจัดการข้อมูล PDPA ได้ทันที',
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
          uriButton('คลัง / PDPA (LIFF)', `${liffBase}/portfolio`, 'primary', '#06C755'),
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

export function buildVarkMenuFlexMessage(current: VarkMode): Record<string, unknown> {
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

export function buildPdpaMenuFlexMessage(env?: WorkerEnv): Record<string, unknown> {
  const liffBase = getLiffBaseUrl(env);
  const footerContents: Array<Record<string, unknown>> = [
    postbackButton('ดูคลัง Skill Proof', 'action=open_portfolio', 'secondary'),
    postbackButton('ลบข้อมูลทั้งหมดทันที', 'action=pdpa_delete', 'secondary')
  ];
  if (liffBase) {
    footerContents.unshift(
      uriButton('จัดการผ่าน LINE (LIFF)', `${liffBase}/portfolio`, 'primary', '#06C755')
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
