import type {
  AnimationStep,
  AudioScript,
  EpisodeFormat,
  ExperienceBeat,
  GameChallenge,
  MatchPair,
  MissionTags,
  NextCuriosityBlock,
  ReadSheet,
  TemplateType,
  VarkMode,
  VisualPreset
} from '@sparkstep/shared';

interface TopicFallbackTemplates {
  title: string;
  subtitle: string;
  estimatedMin: number;
  episodeFormat: EpisodeFormat;
  hookQuestion: string;
  experienceBeats: ExperienceBeat[];
  nextCuriosity: NextCuriosityBlock;
  eli12Analogy: string;
  audioScript: AudioScript;
  animationSteps: AnimationStep[];
  gameChallenges: GameChallenge[];
  matching: {
    pairs: [MatchPair, MatchPair, MatchPair, MatchPair];
    quizPrompt: string;
    cheer: string;
  };
  visual: {
    preset: VisualPreset;
    quizPrompt: string;
    cheer: string;
  };
  read: {
    sheet: ReadSheet;
    quizPrompt: string;
    cheer: string;
  };
  audio: {
    sheet: ReadSheet;
    quizPrompt: string;
    cheer: string;
  };
}

const CURATED_CACHE: Record<string, TopicFallbackTemplates> = {
  'ai-prompting': {
    title: 'AI Prompting 101: สูตรสั่ง AI ให้แม่นในครั้งเดียว',
    subtitle: 'ใช้โครงสร้าง Role + Context + Task + Format ลดเวลาแก้คำตอบซ้ำ',
    estimatedMin: 3,
    episodeFormat: 'build-idea',
    hookQuestion:
      'ทำไมสั่ง AI ด้วยประโยคที่ยาวกว่าเดิมไม่กี่คำ ถึงเปลี่ยนคำตอบธรรมดาให้เอาไปใช้จริงได้ในรอบเดียว?',
    experienceBeats: [
      {
        phase: 'hook',
        timeWindow: '0:00–0:20',
        title: 'จุดเอ๊ะ',
        prompt: 'ลองสังเกตว่าทำไมคำสั่ง "ช่วยสรุปหน่อย" ถึงมักได้คำตอบกว้างจนใช้ยาก'
      },
      {
        phase: 'explore',
        timeWindow: '0:20–1:40',
        title: 'สำรวจสูตร 4 ชิ้น',
        prompt: 'เปิดดูว่า Role, Context, Task และ Format เปลี่ยนคุณภาพคำตอบยังไง'
      },
      {
        phase: 'challenge',
        timeWindow: '1:40–2:30',
        title: 'ลองแก้โจทย์จริง',
        prompt: 'ลองประกอบคำสั่งหรือปรับระดับความชัดของ Prompt ให้ตรงสถานการณ์'
      },
      {
        phase: 'spark',
        timeWindow: '2:30–3:00',
        title: 'Spark & ต่อยอด',
        prompt: 'จดไอเดีย Prompt แรกของคุณ แล้วต่อยอดสู่เทคนิคขั้นต่อไป'
      }
    ],
    nextCuriosity: {
      discoverySummary:
        'คุณเพิ่งค้นพบว่าแค่เพิ่ม Role + Context + Format ก็ลดการเดาของ AI ได้เกินครึ่ง',
      teasingQuestion:
        'แต่รู้ไหมว่า... ถ้าเราส่งตัวอย่างคำตอบที่ชอบให้ AI ดูแค่ 2 ชิ้นก่อนสั่งงาน ผลลัพธ์จะเปลี่ยนไปขนาดไหน?',
      paths: [
        {
          title: 'ลองเทคนิค Few-Shot Prompting',
          question: 'ทำไมการยกตัวอย่าง 2-3 ข้อถึงแม่นกว่าการอธิบายยาวๆ?',
          searchQuery: 'Few-shot prompting examples'
        },
        {
          title: 'เจาะลึก Chain-of-Thought',
          question: 'ทำไมคำว่า "ลองคิดทีละขั้น" ถึงช่วยให้ AI แก้โจทย์ยากได้ดีขึ้น?',
          searchQuery: 'Chain of thought prompting explained'
        },
        {
          title: 'สร้าง System Prompt ส่วนตัว',
          question: 'ออกแบบคู่มือผู้ช่วย AI สำหรับงานประจำของคุณเอง',
          searchQuery: 'System prompt template productivity'
        }
      ]
    },
    eli12Analogy:
      'สั่ง AI ก็เหมือนสั่งชานมไข่มุกที่ร้าน: ถ้าบอกแค่ "เอาแก้วหนึ่ง" บาริสต้าก็ต้องเดา แต่ถ้าบอกว่า "ชานมไต้หวัน หวาน 25% ไข่มุกน้อย แก้วกลาง" (Role + Context + Task + Format) ก็ได้แก้วที่ถูกใจในครั้งเดียว!',
    audioScript: {
      intro: 'สวัสดีครับ! วันนี้เรามาคุยเรื่องสั่ง AI ยังไงให้ได้คำตอบตรงใจในรอบเดียวแบบไม่ต้องพิมพ์แก้ 5 รอบกัน',
      segments: [
        {
          speaker: 'เพื่อนคู่เรียน',
          text: 'ทำไมเวลาเราพิมพ์ถาม AI สั้นๆ แล้วชอบได้คำตอบกว้างๆ ไม่ค่อยตรงกับที่อยากใช้เลยล่ะ?',
          keyWord: 'Prompt กว้างไป'
        },
        {
          speaker: 'ผู้เชี่ยวชาญ',
          text: 'เพราะ AI ต้องเดาเองหมดเลยครับ ลองจำสูตร 4 ช่องง่ายๆ คือ Role ให้บทบาทเขา, Context บอกสถานการณ์เรา, Task สั่งงานให้ชัด และ Format ล็อกหน้าตาคำตอบ',
          keyWord: 'Role + Context + Task + Format'
        },
        {
          speaker: 'เพื่อนคู่เรียน',
          text: 'อ๋อ! เหมือนบอกเชฟว่าช่วยทำมื้อเย็นโปรตีนสูง ไม่ใส่ถั่ว ตอบเป็นรายการช้อปปิ้ง 5 ข้อใช่ไหม?',
          keyWord: 'ล็อก Format'
        },
        {
          speaker: 'ผู้เชี่ยวชาญ',
          text: 'เป๊ะเลยครับ แค่ใส่ Format ชัดว่าอยากได้ตารางหรือข้อสั้นๆ คุณจะประหยัดเวลาแก้งานไปได้เกินครึ่งเลย',
          keyWord: 'ประหยัดเวลา'
        }
      ],
      outro: 'ลองนึก 1 งานวันนี้แล้วใส่ Role กับ Format ให้ AI ดูนะครับ พร้อมแล้วไปจดสรุป 1 บรรทัดส่งงานกัน!'
    },
    animationSteps: [
      {
        step: 1,
        title: 'Prompt กว้าง (AI ต้องเดาเอง)',
        caption: 'เมื่อพิมพ์แค่ "ช่วยวางแผนอ่านหนังสือ" AI ไม่รู้ระดับความรู้และเวลาที่มี คำตอบจึงยาวและกว้าง',
        leftNode: 'คำสั่งสั้นเกินไป',
        actionLabel: 'AI เดาบริบทเอง',
        rightNode: 'คำตอบกว้าง ใช้จริงยาก',
        highlightRatio: 25,
        badge: 'Step 1 · ปัญหา'
      },
      {
        step: 2,
        title: 'ใส่ Role + Context ให้ชัด',
        caption: 'กำหนดบทบาทผู้ช่วยและข้อจำกัดของเรา เช่น "เป็นติวเตอร์สรุปให้มือใหม่ที่มีเวลา 15 นาที"',
        leftNode: 'Role + Context',
        actionLabel: 'จำกัดกรอบคำตอบ',
        rightNode: 'AI เข้าใจระดับผู้ฟัง',
        highlightRatio: 55,
        badge: 'Step 2 · โฟกัส'
      },
      {
        step: 3,
        title: 'ระบุ Task ชัดเจน',
        caption: 'เปลี่ยนจาก "ช่วยดูหน่อย" เป็นคำกริยาชัดๆ เช่น "เปรียบเทียบข้อดี-ข้อเสีย 3 ข้อ"',
        leftNode: 'คำสั่งเจาะจง',
        actionLabel: 'คัดประเด็นตรงจุด',
        rightNode: 'เนื้อหาแม่นยำขึ้น',
        highlightRatio: 80,
        badge: 'Step 3 · สั่งงาน'
      },
      {
        step: 4,
        title: 'ล็อก Format พร้อมใช้งาน',
        caption: 'ปิดท้ายด้วยรูปแบบที่ต้องการ เช่น "สรุปเป็นตาราง 3 ช่อง อ่านจบใน 1 นาที" ได้คำตอบเป๊ะทันที!',
        leftNode: 'ครบ 4 องค์ประกอบ',
        actionLabel: 'จัดรูปผลลัพธ์',
        rightNode: 'ใช้ได้ทันทีในครั้งเดียว',
        highlightRatio: 100,
        badge: 'Step 4 · สำเร็จ'
      }
    ],
    gameChallenges: [
      {
        id: 'gc1',
        scenario: 'คุณอยากให้ AI ช่วยร่างข้อความขอเลื่อนนัดลูกค้าแบบสุภาพและสั้นมาก ส่วนไหนที่ขาดไม่ได้เพื่อให้ได้ 3 บรรทัดจบ?',
        options: [
          'ใส่ Format: "ขอความยาวไม่เกิน 3 บรรทัด น้ำเสียงสุภาพ"',
          'พิมพ์แค่คำว่า "ช่วยเขียนแชทหน่อย" แล้วรอลุ้น',
          'ใส่คำขอบคุณยาวๆ ท้าย Prompt 10 บรรทัด'
        ],
        correctIndex: 0,
        explanation: 'การล็อก Format และโทนภาษาช่วยให้ AI คุมความยาวและรูปแบบข้อความได้ตรงใจตั้งแต่ครั้งแรก'
      },
      {
        id: 'gc2',
        scenario: 'ข้อใดใส่ Role และ Context ได้ดีที่สุดสำหรับมือใหม่หัดทำอาหาร?',
        options: [
          '"บอกสูตรอาหารหน่อย"',
          '"คุณคือเชฟเมนูง่ายๆ ฉันมีแค่กระทะไฟฟ้ากับไข่ 2 ฟอง ช่วยแนะนำ 1 เมนู"',
          '"จงเขียนเรียงความประวัติศาสตร์การทำอาหาร"'
        ],
        correctIndex: 1,
        explanation: 'มีทั้ง Role (เชฟเมนูง่ายๆ) และ Context (อุปกรณ์และวัตถุดิบที่มีจริง) ทำให้คำตอบนำไปใช้ได้ทันที'
      }
    ],
    matching: {
      pairs: [
        {
          id: 'p1',
          term: 'Role (บทบาท)',
          meaning: 'กำหนดให้ AI สวมบทบาทผู้เชี่ยวชาญ เช่น "เป็นโค้ชการเงินสำหรับเด็กจบใหม่"'
        },
        {
          id: 'p2',
          term: 'Context (บริบท)',
          meaning: 'บอกข้อจำกัดและข้อมูลตั้งต้น เช่น งบ เวลา กลุ่มเป้าหมาย หรือระดับความรู้'
        },
        {
          id: 'p3',
          term: 'Task (งานที่สั่ง)',
          meaning: 'ระบุคำกริยาให้ชัดว่าจะให้สรุป เปรียบเทียบ ร่างอีเมล หรือตรวจโค้ด'
        },
        {
          id: 'p4',
          term: 'Format (รูปแบบผลลัพธ์)',
          meaning: 'ล็อกหน้าตาคำตอบ เช่น ตาราง 3 ช่อง, Bullet 5 ข้อ หรือ JSON'
        }
      ],
      quizPrompt: 'ลองเขียนสรุป 1 บรรทัด: ถ้าคุณจะสั่ง AI ช่วยวางแผนอ่านหนังสือสอบ คุณจะใส่ Role และ Format อะไร?',
      cheer: 'เยี่ยมเลย! แค่แยก Role-Context-Task-Format ชัด AI ก็ตอบตรงใจตั้งแต่รอบแรกแล้ว'
    },
    visual: {
      preset: {
        presetId: 'prompt-specificity-meter',
        mode: 'slider',
        leftLabel: 'Prompt กว้าง ("ช่วยเขียนแผนเรียนหน่อย")',
        rightLabel: 'Prompt คมชัด (Role + Context + Task + Format)',
        paramName: 'ระดับความครบขององค์ประกอบ Prompt',
        paramUnit: 'องค์ประกอบ',
        min: 1,
        max: 4,
        defaultValue: 3,
        takeaways: [
          '1 องค์ประกอบ (แค่ Task): AI ต้องเดาเอง ทำให้ได้คำตอบกว้างและต้องแก้หลายรอบ',
          '3 องค์ประกอบ (Role + Context + Task): ตรงบริบทขึ้นมาก เหมาะกับงานสรุปทั่วไป',
          '4 องค์ประกอบครบ (+ Format): ได้ผลลัพธ์พร้อมใช้งานทันที ลดเวลาปรับแต่ง'
        ]
      },
      quizPrompt: 'สรุปสั้นๆ 1 ประโยค: องค์ประกอบไหนของ Prompt ที่ช่วยลดการแก้งานของคุณได้มากที่สุด?',
      cheer: 'เห็นภาพเลยใช่ไหม! ยิ่งกำหนด Context กับ Format ชัด ยิ่งประหยัดเวลาแก้งาน'
    },
    read: {
      sheet: {
        line1: '1. Role + Context: บอก AI ว่าเขาคือใคร และสถานการณ์ของคุณเป็นอย่างไร (เช่น มือใหม่ มีเวลา 15 นาที)',
        line2: '2. Task ชัดเจน: ใช้คำสั่งเฉพาะเจาะจง เช่น "เปรียบเทียบข้อดี-ข้อเสีย 3 ข้อ" แทนคำว่า "ช่วยดูหน่อย"',
        line3: '3. Format + Constraints: กำหนดความยาว ภาษา หรือโครงสร้างผลลัพธ์ (เช่น ตอบไม่เกิน 100 คำ)',
        example: 'ตัวอย่างพร้อมใช้: "คุณคือ Mentor ด้าน UX ช่วยสรุป 3 จุดที่ควรแก้ในหน้า Login นี้สำหรับผู้ใช้มือถือ ตอบเป็น Bullet สั้นๆ"'
      },
      quizPrompt: 'ลองพิมพ์ Prompt แบบ 1 ประโยคสำหรับงานที่คุณต้องทำวันนี้ โดยใช้สูตร Role + Task + Format',
      cheer: 'สุดยอด! ได้ Cheat Sheet พร้อมก๊อปไปใช้จริงทันทีแล้ว'
    },
    audio: {
      sheet: {
        line1: '1. Role + Context: บอก AI ว่าเขาคือใคร และข้อจำกัดของคุณมีอะไรบ้าง',
        line2: '2. Task ชัดเจน: ระบุสิ่งที่อยากให้ทำตรงๆ เช่น สรุป 3 ข้อ หรือร่างข้อความ',
        line3: '3. Format: ล็อกความยาวและรูปแบบคำตอบเพื่อไม่ต้องพิมพ์แก้หลายรอบ',
        example: 'สูตรจำติดหู: "บทบาท + บริบท + งาน + หน้าตาคำตอบ"'
      },
      quizPrompt: 'ฟังจบแล้วลองพิมพ์สูตร Prompt 1 ประโยคที่คุณจะเอาไปใช้กับ AI วันนี้ดูครับ',
      cheer: 'ฟังจบไวเข้าใจทันที! ลองเอาสูตร 4 คำนี้ไปใช้ดูนะครับ'
    }
  },
  'personal-finance-503020': {
    title: 'Personal Finance 50/30/20: แบ่งเงินเดือนให้เหลือเก็บ',
    subtitle: 'สมดุลรายจ่ายจำเป็น 50% ความสุข 30% และเงินออม/ลงทุน 20%',
    estimatedMin: 3,
    episodeFormat: 'what-if',
    hookQuestion:
      'จะเกิดอะไรขึ้นถ้าวันเงินเดือนออก คุณแยกเงินเก็บออกก่อนใช้แค่ 20% แทนการรอเหลือปลายเดือน?',
    experienceBeats: [
      {
        phase: 'hook',
        timeWindow: '0:00–0:20',
        title: 'สมมติถ้าเริ่มวันนี้',
        prompt: 'ทำไมคนที่รอ "เหลือค่อยเก็บ" ถึงมักจบเดือนด้วยเลขศูนย์ แม้รายได้เพิ่มขึ้น?'
      },
      {
        phase: 'explore',
        timeWindow: '0:20–1:40',
        title: 'สำรวจถาดเงิน 3 ช่อง',
        prompt: 'ดูสัดส่วน 50% Needs / 30% Wants / 20% Savings ที่ใช้ได้จริงแบบไม่ตึงเกินไป'
      },
      {
        phase: 'challenge',
        timeWindow: '1:40–2:30',
        title: 'ลองจัดงบด้วยตัวเอง',
        prompt: 'ลองปรับสัดส่วนออมหรือแยก Need กับ Want จากสถานการณ์จริง'
      },
      {
        phase: 'spark',
        timeWindow: '2:30–3:00',
        title: 'Spark & ต่อยอด',
        prompt: 'เลือกตัวเลขแรกของคุณ แล้วดูว่าดอกเบี้ยทบต้นกับเงินสำรองฉุกเฉินเชื่อมกันยังไง'
      }
    ],
    nextCuriosity: {
      discoverySummary:
        'คุณเพิ่งค้นพบว่า "ลำดับการโอนเงิน" สำคัญกว่าการจดรายจ่ายทุกบาท',
      teasingQuestion:
        'แต่รู้ไหมว่า... เงิน 20% ที่แยกไว้ในวันแรก ถ้าเอาไปพักไว้ผิดที่ เงินเฟ้อจะค่อยๆ กัดกินมูลค่ามันยังไง?',
      paths: [
        {
          title: 'รู้จักเงินสำรองฉุกเฉิน 6 เดือน',
          question: 'ทำไมต้องมีเงินก้อนนี้ก่อนเริ่มลงทุนสินทรัพย์เสี่ยง?',
          searchQuery: 'Emergency fund 6 months rule'
        },
        {
          title: 'พลังของ Compound Interest',
          question: 'เริ่มออมเร็วขึ้น 5 ปี ทำให้ปลายทางต่างกันแค่ไหน?',
          searchQuery: 'Compound interest rule of 72'
        },
        {
          title: 'ตั้งระบบโอนอัตโนมัติ (Pay Yourself First)',
          question: 'จัด 2-3 บัญชีแยกหน้าที่ไม่ให้เงินปนกัน',
          searchQuery: 'Pay yourself first automated savings'
        }
      ]
    },
    eli12Analogy:
      'คิดซะว่าเงินเดือนคือ "ถาดข้าว 3 ช่อง": ช่องใหญ่สุด 50% ไว้เติมพลังชีวิต (ค่าห้อง-ข้าว), ช่องกลาง 30% เป็นขนมที่ชอบกินได้ไม่รู้สึกผิด และช่อง 20% คือเมล็ดพันธุ์ที่รีบเก็บใส่กระปุกตั้งแต่วันแรกก่อนใครจะมากินหมด!',
    audioScript: {
      intro: 'สวัสดีครับ! ใครเคยเจอปัญหาเงินเดือนออกปุ๊บ ช่วงปลายเดือนเงินหายไปไหนไม่รู้ วันนี้มาคุยสูตร 50/30/20 แบบเข้าใจใน 2 นาทีกัน',
      segments: [
        {
          speaker: 'เพื่อนคู่เรียน',
          text: 'พยายามออมเงินทีไร พอสิ้นเดือนก็เหลือศูนย์ทุกทีเลยครับ ต้องจดรายจ่ายละเอียดยิบเลยไหม?',
          keyWord: 'เงินหมดก่อนสิ้นเดือน'
        },
        {
          speaker: 'ผู้เชี่ยวชาญ',
          text: 'ไม่ต้องจดทุกบาทก็ได้ครับ แค่เปลี่ยนลำดับจาก "ใช้ก่อนค่อยออม" มาเป็น "หัก 20% เก็บตั้งแต่วันเงินเข้า" ก่อนเลย ที่เหลือ 50% เป็นค่ากินอยู่จำเป็น และ 30% ไว้ซื้อความสุข',
          keyWord: 'Pay Yourself First 20%'
        },
        {
          speaker: 'เพื่อนคู่เรียน',
          text: 'แปลว่าอีก 30% เราเอาไปกินชาบูหรือซื้อของที่ชอบได้เลยโดยไม่รู้สึกผิดใช่ไหมครับ?',
          keyWord: '30% Wants อย่างสบายใจ'
        },
        {
          speaker: 'ผู้เชี่ยวชาญ',
          text: 'ใช่เลยครับ เพราะเราล็อกเงินเก็บ 20% ไว้เรียบร้อยแล้ว เงินที่เหลือคือพื้นที่ปลอดภัยที่ใช้ได้อย่างสบายใจครับ',
          keyWord: 'สมดุลชีวิตและเงินออม'
        }
      ],
      outro: 'ลองนึกตัวเลขเงินเดือนหรือค่าขนมของตัวเอง แล้วสรุปแผนแบ่งเงิน 1 บรรทัดส่งมาได้เลยครับ!'
    },
    animationSteps: [
      {
        step: 1,
        title: 'เงินเดือนเข้าบัญชี (วันแรก)',
        caption: 'จุดเริ่มต้นสำคัญที่สุด: ก่อนสแกนจ่ายหรือช้อปปิ้ง ต้องแยกเงินเป็น 3 กองทันที',
        leftNode: 'เงินเดือนเข้า 100%',
        actionLabel: 'ตั้งกฎแบ่ง 3 กอง',
        rightNode: 'เตรียมโอนอัตโนมัติ',
        highlightRatio: 100,
        badge: 'Step 1 · วันเงินออก'
      },
      {
        step: 2,
        title: 'ล็อก 20% เข้าบัญชีออมก่อน (Pay Yourself First)',
        caption: 'หัก 20% แยกไปอีกบัญชีที่ไม่มีแอปสแกนจ่าย เพื่อให้เงินเก็บไม่ปนกับเงินใช้ประจำวัน',
        leftNode: 'บัญชีหลัก',
        actionLabel: 'โอนออมทันที 20%',
        rightNode: 'เงินเก็บสะสมโตขึ้น',
        highlightRatio: 20,
        badge: 'Step 2 · 20% Savings'
      },
      {
        step: 3,
        title: 'กัน 50% สำหรับรายจ่ายจำเป็น (Needs)',
        caption: 'ค่าเช่า ค่าเดินทาง ค่าอาหารหลัก และบิลจำเป็น คุมให้ไม่เกินครึ่งหนึ่งของรายได้',
        leftNode: 'รายจ่ายพื้นฐาน',
        actionLabel: 'คุมกรอบไม่เกินครึ่ง',
        rightNode: 'ชีวิตมั่นคงไม่สะดุด',
        highlightRatio: 50,
        badge: 'Step 3 · 50% Needs'
      },
      {
        step: 4,
        title: 'ใช้ 30% เพื่อความสุขได้อย่างสบายใจ (Wants)',
        caption: 'งบกาแฟ ดูหนัง ท่องเที่ยว หรือให้รางวัลตัวเองโดยไม่เบียดเบียนเงินเก็บ',
        leftNode: 'งบความสุข 30%',
        actionLabel: 'ใช้ได้ไม่รู้สึกผิด',
        rightNode: 'ออมได้ต่อเนื่องระยะยาว',
        highlightRatio: 30,
        badge: 'Step 4 · 30% Wants'
      }
    ],
    gameChallenges: [
      {
        id: 'gc1',
        scenario: 'เงินเดือน 20,000 บาทเข้าบัญชีวันนี้ ตามหลัก 50/30/20 สิ่งแรกที่ควรทำทันทีคือข้อใด?',
        options: [
          'โอน 4,000 บาท (20%) แยกเข้าบัญชีออมก่อน แล้วค่อยใช้ส่วนที่เหลือ',
          'รอสิ้นเดือนถ้าเหลือค่อยโอนเข้าบัญชีออม',
          'ใช้จ่ายค่าความสุข 10,000 บาทก่อนแล้วค่อยวางแผน'
        ],
        correctIndex: 0,
        explanation: 'Pay Yourself First! การโอน 20% (4,000 บาท) ออกไปก่อนช่วยให้มีเงินเก็บแน่นอนทุกเดือน'
      },
      {
        id: 'gc2',
        scenario: 'รายการใดจัดอยู่ในหมวด "Needs (50%)" แทนที่จะเป็น "Wants (30%)"?',
        options: [
          'ค่าอัปเกรดมือถือรุ่นใหม่ทั้งที่เครื่องเดิมยังใช้ได้ดี',
          'ค่าเดินทางไปทำงานและค่าเช่าห้องพื้นฐาน',
          'ค่าชานมไข่มุกแก้วที่ 3 ของสัปดาห์'
        ],
        correctIndex: 1,
        explanation: 'Needs คือค่าใช้จ่ายที่จำเป็นต่อการดำรงชีวิตและการทำงาน ส่วนสิ่งที่ไม่กระทบชีวิตหากไม่มีคือ Wants'
      }
    ],
    matching: {
      pairs: [
        {
          id: 'p1',
          term: '50% Needs (รายจ่ายจำเป็น)',
          meaning: 'ค่าเช่าห้อง ค่าเดินทาง ค่าอาหารพื้นฐาน ค่าน้ำไฟ และหนี้ที่ต้องจ่าย'
        },
        {
          id: 'p2',
          term: '30% Wants (ความสุขส่วนตัว)',
          meaning: 'ค่ากาแฟ ดูหนัง ท่องเที่ยว ช้อปปิ้ง หรือของรางวัลให้ตัวเอง'
        },
        {
          id: 'p3',
          term: '20% Savings (ออมและลงทุน)',
          meaning: 'เงินสำรองฉุกเฉิน 6 เดือน กองทุนสำรอง หรือลงทุนระยะยาว (หักทันทีวันเงินออก)'
        },
        {
          id: 'p4',
          term: 'Pay Yourself First',
          meaning: 'โอนเงิน 20% เข้าบัญชีออมทันทีที่เงินเดือนเข้า ก่อนเริ่มใช้จ่ายส่วนอื่น'
        }
      ],
      quizPrompt: 'สรุป 1 บรรทัด: เดือนนี้คุณจะตั้งโอนเงินออมอัตโนมัติกี่เปอร์เซ็นต์ในวันเงินเดือนออก?',
      cheer: 'เก่งมาก! การแยก Need กับ Want ชัดเจนคือก้าวแรกของการมีเงินเก็บแบบไม่ฝืนตัวเอง'
    },
    visual: {
      preset: {
        presetId: 'budget-503020-slider',
        mode: 'slider',
        leftLabel: 'ใช้ก่อนค่อยออม (เหลือเก็บน้อย)',
        rightLabel: 'สูตร 50 / 30 / 20 (ออมก่อนใช้อย่างสมดุล)',
        paramName: 'สัดส่วนเงินออมต่อเดือน',
        paramUnit: '% ของรายได้',
        min: 5,
        max: 40,
        defaultValue: 20,
        takeaways: [
          'ออม 5-10%: เริ่มต้นง่ายไม่ตึงมือ เหมาะสำหรับช่วงปลดหนี้หรือรายได้เริ่มต้น',
          'ออม 20% (มาตรฐาน 50/30/20): สร้างเงินสำรอง 6 เดือนได้ภายใน ~2.5 ปี',
          'ออม 30-40%: เร่งอิสรภาพทางการเงิน แต่ต้องคุมหมวด Wants ไม่ให้เครียดเกินไป'
        ]
      },
      quizPrompt: 'จากตัวเลขที่คุณลองเลื่อนดู 1 บรรทัดนี้คุณตั้งเป้าปรับสัดส่วนหมวดไหนเป็นอันดับแรก?',
      cheer: 'เห็นสัดส่วนเงินชัดขึ้นแล้ว! เริ่มปรับทีละ 5% ก็เห็นผลต่างในสิ้นปี'
    },
    read: {
      sheet: {
        line1: '1. แบ่ง 50% Needs: รวมค่าที่พัก ค่ากินอยู่จำเป็น ค่าเดินทาง — ถ้าเกิน 50% ให้เช็กค่าใช้จ่ายคงที่',
        line2: '2. กัน 30% Wants: ใช้เพื่อความสุขได้อย่างสบายใจโดยไม่รู้สึกผิด เพราะอยู่ในกรอบที่วางไว้แล้ว',
        line3: '3. ล็อก 20% Savings: ตั้งโอนอัตโนมัติตั้งแต่วันเงินออก แยกบัญชีออมออกจากบัญชีสแกนจ่าย',
        example: 'ตัวอย่างเงินเดือน 25,000 บาท -> Needs 12,500 | Wants 7,500 | Savings 5,000 บาท/เดือน (ปีละ 60,000 บาท)'
      },
      quizPrompt: 'ลองสรุปแผนแบ่งเงิน 1 ประโยคจากรายได้หรือค่าขนมของคุณในสัปดาห์นี้',
      cheer: 'ชัดเจนมาก! แค่ตั้งโอนอัตโนมัติ 1 ครั้ง ระบบก็ช่วยเก็บเงินแทนคุณทุกเดือน'
    },
    audio: {
      sheet: {
        line1: '1. 50% Needs: ค่ากินอยู่และที่พักที่จำเป็นต่อชีวิตประจำวัน',
        line2: '2. 30% Wants: งบความสุขและรางวัลตัวเองที่วางกรอบไว้ล่วงหน้า',
        line3: '3. 20% Savings: หักเก็บทันทีตั้งแต่วันเงินเดือนออก (Pay Yourself First)',
        example: 'จำสั้นๆ: เงินเข้าปุ๊บ โอน 20% เข้าบัญชีออมก่อนเสมอ'
      },
      quizPrompt: 'ฟังจบแล้วลองสรุปแผนออมเงิน 1 บรรทัดสำหรับเดือนนี้ดูครับ',
      cheer: 'สุดยอด! แค่แยกบัญชีออมตั้งแต่ต้นเดือน เงินเก็บก็โตอัตโนมัติ'
    }
  },
  'git-branching': {
    title: 'Git Branching & PR Flow: แยกโค้ดทำงานแบบไม่พัง',
    subtitle: 'เข้าใจ main, feature branch, commit และ Pull Request ใน 3 นาที',
    estimatedMin: 3,
    episodeFormat: 'solve-it',
    hookQuestion:
      'ทำไม Git ถึงย้อนเวลากลับไปก่อนโค้ดพังได้ — แล้วถ้า 2 คนแก้ไฟล์เดียวกันพร้อมกันล่ะ?',
    experienceBeats: [
      {
        phase: 'hook',
        timeWindow: '0:00–0:20',
        title: 'โจทย์ชวนคิด',
        prompt: 'ถ้าแก้โค้ดบน main ตรงๆ พร้อมกันหลายคน อะไรคือจุดที่ทำให้ทั้งทีมสะดุด?'
      },
      {
        phase: 'explore',
        timeWindow: '0:20–1:40',
        title: 'สำรวจเส้นเวลา Branch',
        prompt: 'ดูว่า main, feature branch, commit และ PR ทำงานประสานกันยังไง'
      },
      {
        phase: 'challenge',
        timeWindow: '1:40–2:30',
        title: 'แก้สถานการณ์ทีม',
        prompt: 'ตัดสินใจเลือกวิธีแยกงานและเปิด PR ให้เพื่อนตรวจอย่างปลอดภัย'
      },
      {
        phase: 'spark',
        timeWindow: '2:30–3:00',
        title: 'Spark & ต่อยอด',
        prompt: 'เก็บแก่นสำคัญ แล้วลองไปดูต่อว่า Git Merge กับ Merge Conflict ทำงานยังไง'
      }
    ],
    nextCuriosity: {
      discoverySummary:
        'คุณเพิ่งค้นพบว่า Git เก็บประวัติการเปลี่ยนแปลงเป็นจุดเซฟ และแยกพื้นที่ลองผ่าน Branch ได้',
      teasingQuestion:
        'แต่รู้ไหมว่า... ถ้านักพัฒนา 2 คนแก้ไขไฟล์เดียวกันบรรทัดเดียวกันพร้อมกัน Git จะจัดการอย่างไร?',
      paths: [
        {
          title: 'ลองศึกษา Git Merge vs Rebase',
          question: 'สองวิธีรวม Branch นี้ต่างกันตรงไหนในประวัติโค้ด?',
          searchQuery: 'Git merge vs rebase visual'
        },
        {
          title: 'ทำความเข้าใจ Merge Conflict',
          question: 'เวลาโค้ดชนกัน Git บอกอะไรเราผ่านเครื่องหมาย <<<< ==== >>>>?',
          searchQuery: 'How to resolve git merge conflict'
        },
        {
          title: 'ทดลองสร้าง Branch ด้วยตัวเอง',
          question: 'ลองเล่น Git แบบเห็นภาพกิ่งก้านบนเว็บ Learn Git Branching',
          searchQuery: 'Learn Git Branching interactive'
        }
      ]
    },
    eli12Analogy:
      'Git Branch เหมือนการ "ถ่ายเอกสารต้นฉบับงานกลุ่ม" ออกมาแก้ในชุดของตัวเอง (feature branch) พอแก้เสร็จและเช็กจนชัวร์แล้ว ค่อยเปิด Pull Request ให้เพื่อนช่วยตรวจก่อนเอาไปรวมเข้าเล่มจริง (main)!',
    audioScript: {
      intro: 'สวัสดีครับ! วันนี้มาฟังเรื่อง Git Branching แบบไม่ต้องท่องคำสั่งยากๆ กันครับ',
      segments: [
        {
          speaker: 'เพื่อนคู่เรียน',
          text: 'ทำไมเราไม่แก้โค้ดใน main เลยล่ะครับ แก้ตรงๆ ก็เร็วดีออก?',
          keyWord: 'main branch'
        },
        {
          speaker: 'ผู้เชี่ยวชาญ',
          text: 'ลองนึกภาพเพื่อน 3 คนแก้ไฟล์เดียวกันบน main พร้อมกันครับ ถ้าคนหนึ่งทำพัง เว็บจริงก็ล่มทั้งทีม เลยต้องแตก feature branch ออกมาทำแยกก่อน',
          keyWord: 'feature branch'
        },
        {
          speaker: 'เพื่อนคู่เรียน',
          text: 'แล้วพอเราแก้บน branch ของเราไปทีละขั้น เราบันทึกยังไงไม่ให้งานหายครับ?',
          keyWord: 'commit'
        },
        {
          speaker: 'ผู้เชี่ยวชาญ',
          text: 'กด commit เหมือนเซฟเกมเป็นจุดๆ พร้อมโน้ตสั้นๆ พอเสร็จครบค่อยเปิด Pull Request ให้เพื่อนช่วยรีวิวก่อนรวมเข้า main อย่างปลอดภัยครับ',
          keyWord: 'Pull Request (PR)'
        }
      ],
      outro: 'จำลำดับง่ายๆ: แตก Branch -> Save Commit -> เปิด PR ให้เพื่อนตรวจ ลองสรุป 1 บรรทัดส่งงานได้เลย!'
    },
    animationSteps: [
      {
        step: 1,
        title: 'ดึงโค้ดล่าสุดจาก main',
        caption: 'main คือโค้ดชุดหลักที่เสถียรและใช้งานจริงอยู่ เราไม่แก้ตรงๆ บนสายนี้',
        leftNode: 'main (เสถียร)',
        actionLabel: 'สร้างกิ่งแยก',
        rightNode: 'feat/new-ui',
        highlightRatio: 25,
        badge: 'Step 1 · Branch'
      },
      {
        step: 2,
        title: 'พัฒนาและ Commit เป็นระยะ',
        caption: 'ทำงานบน branch ตัวเองแล้วบันทึก commit สั้นๆ ชัดเจน เหมือนจุดเซฟเกม',
        leftNode: 'แก้โค้ดย่อย',
        actionLabel: 'git commit',
        rightNode: 'จุดเซฟย้อนกลับได้',
        highlightRatio: 55,
        badge: 'Step 2 · Commit'
      },
      {
        step: 3,
        title: 'เปิด Pull Request (PR) ให้ทีมช่วยตรวจ',
        caption: 'ส่งคำขอรวมโค้ดเพื่อให้เพื่อนร่วมทีมรีวิวและเทสต์อัตโนมัติเช็กก่อน',
        leftNode: 'feat/new-ui',
        actionLabel: 'Code Review',
        rightNode: 'Approved PR',
        highlightRatio: 80,
        badge: 'Step 3 · Review'
      },
      {
        step: 4,
        title: 'Merge เข้า main อย่างปลอดภัย',
        caption: 'เมื่อผ่านการตรวจแล้วจึงรวมเข้า main ทีมได้ฟีเจอร์ใหม่โดยไม่ทำของเดิมพัง!',
        leftNode: 'Approved PR',
        actionLabel: 'Merge',
        rightNode: 'main อัปเดตสมบูรณ์',
        highlightRatio: 100,
        badge: 'Step 4 · Merge'
      }
    ],
    gameChallenges: [
      {
        id: 'gc1',
        scenario: 'หัวหน้าทีมสั่งให้คุณเพิ่มปุ่ม Login ใหม่ในโปรเจกต์ที่เพื่อนกำลังแก้หน้า Dashboard อยู่ ควรทำอย่างไรก่อน?',
        options: [
          'แตก feature branch ใหม่ชื่อ feat/login-button จาก main',
          'แก้ทับไฟล์บน main แล้ว force push ทันที',
          'ก๊อปไฟล์โปรเจกต์ใส่แฟลชไดรฟ์แล้วส่งทางแชท'
        ],
        correctIndex: 0,
        explanation: 'การแตก feature branch แยกพื้นที่ทำงานไม่ให้ไปชนหรือทับโค้ดของเพื่อนที่กำลังทำอยู่'
      },
      {
        id: 'gc2',
        scenario: 'ข้อใดเป็นประโยชน์หลักของการเปิด Pull Request (PR) ก่อนรวมเข้า main?',
        options: [
          'ช่วยให้ลบโค้ดเพื่อนได้เร็วขึ้น',
          'ให้เพื่อนช่วยรีวิวหาบั๊กและเช็กผลเทสต์ก่อนโค้ดขึ้นระบบจริง',
          'ทำให้ขนาดไฟล์โค้ดเล็กลงครึ่งหนึ่ง'
        ],
        correctIndex: 1,
        explanation: 'PR เป็นด่านตรวจคุณภาพโค้ดร่วมกันในทีม ช่วยลดบั๊กก่อน merge เข้า main'
      }
    ],
    matching: {
      pairs: [
        {
          id: 'p1',
          term: 'main branch',
          meaning: 'โค้ดเวอร์ชันหลักที่เสถียรและพร้อมปล่อยใช้งานจริง ห้ามแก้ตรงๆ แบบไม่ตรวจ'
        },
        {
          id: 'p2',
          term: 'feature branch',
          meaning: 'กิ่งแยกสำหรับทำฟีเจอร์หรือแก้บั๊ก 1 เรื่อง เพื่อไม่กระทบโค้ดหลักของเพื่อนร่วมทีม'
        },
        {
          id: 'p3',
          term: 'commit',
          meaning: 'การบันทึกจุดเช็กพอยต์ของการแก้โค้ด พร้อมข้อความอธิบายสั้นๆ ว่าทำอะไรไป'
        },
        {
          id: 'p4',
          term: 'Pull Request (PR)',
          meaning: 'คำขอให้เพื่อนร่วมทีมรีวิวโค้ดบน branch ของเราก่อน merge เข้า main'
        }
      ],
      quizPrompt: 'สรุป 1 บรรทัด: ทำไมทีมพัฒนาจึงควรสร้าง feature branch แทนการ push ขึ้น main โดยตรง?',
      cheer: 'ปังมาก! เข้าใจวงจร Branch -> Commit -> PR แล้ว โอกาสโค้ดชนกันลดลงฮวบแน่นอน'
    },
    visual: {
      preset: {
        presetId: 'git-pr-flow-diagram',
        mode: 'comparison',
        leftLabel: 'แก้บน main ตรงๆ (เสี่ยงโค้ดพังทั้งทีม)',
        rightLabel: 'Feature Branch + PR Review (ปลอดภัย ย้อนกลับง่าย)',
        paramName: 'จำนวน Commit ต่อ 1 Feature Branch',
        paramUnit: 'commits',
        min: 1,
        max: 10,
        defaultValue: 3,
        takeaways: [
          'แยก 1 Branch ต่อ 1 งานย่อย ทำให้รีวิวโค้ดไวและหาจุดผิดพลาดเจอทันที',
          'Commit เล็กๆ 2-4 ครั้งต่อฟีเจอร์ ช่วยย้อนกลับ (revert) ได้โดยไม่เสียงานทั้งหมด',
          'เปิด Pull Request ก่อน merge เพื่อให้เพื่อนช่วยเช็กบั๊กและแชร์บริบทในทีม'
        ]
      },
      quizPrompt: 'สรุปขั้นตอน Git Flow ที่ปลอดภัยที่สุดในมุมของคุณมา 1 ประโยค',
      cheer: 'เห็นภาพสายน้ำของ Branch แล้วใช่ไหม! ทำงานเป็นทีมสบายใจขึ้นเยอะ'
    },
    read: {
      sheet: {
        line1: '1. แตก Branch ใหม่เสมอ: `git checkout -b feat/login-ui` เพื่อแยกพื้นที่ทดลองออกจาก `main`',
        line2: '2. Commit เป็นจังหวะสั้นๆ: `git commit -m "feat: add login validation"` บอกเหตุผลให้ชัด',
        line3: '3. เปิด PR เพื่อ Review: เมื่อเสร็จแล้ว `git push` แล้วเปิด Pull Request ก่อน merge เข้า `main`',
        example: 'ลำดับจำง่าย 4 คำ: Pull (อัปเดต main) -> Branch (แตกแขนง) -> Commit (บันทึก) -> PR (ตรวจแล้วรวม)'
      },
      quizPrompt: 'เขียนลำดับคำสั่งหรือขั้นตอนที่คุณจะใช้ก่อนแก้โค้ดงานหน้า 1 บรรทัด',
      cheer: 'จำสูตร Pull -> Branch -> Commit -> PR ได้ครบ งานทีมลื่นไหลแน่นอน!'
    },
    audio: {
      sheet: {
        line1: '1. Pull & Branch: อัปเดต main แล้วแตก branch ย่อยสำหรับงานของเรา',
        line2: '2. Commit: เซฟความคืบหน้าเป็นระยะพร้อมข้อความสั้นๆ',
        line3: '3. Pull Request: ส่งให้ทีมรีวิวก่อน merge เข้า main',
        example: 'สูตรจำง่าย: แตก Branch -> เซฟ Commit -> เปิด PR -> Merge'
      },
      quizPrompt: 'ฟังจบแล้วลองสรุปเหตุผลที่ต้องแตก Branch ก่อนแก้โค้ดมา 1 บรรทัดครับ',
      cheer: 'เข้าใจลูป Git ครบแล้ว ต่อไปเขียนโค้ดกับทีมได้อย่างมั่นใจ!'
    }
  },
  'ui-visual-hierarchy': {
    title: 'UI Visual Hierarchy: จัดลำดับสายตาให้หน้าจออ่านง่าย',
    subtitle: 'ใช้ Size, Contrast และ Whitespace นำสายตาผู้ใช้สู่ปุ่มสำคัญ',
    estimatedMin: 3,
    episodeFormat: 'mind-trick',
    hookQuestion:
      'ทำไมหน้าจอที่วางปุ่มขนาดเท่ากันหมด ถึงหลอกให้สมองคุณหาปุ่มสำคัญไม่เจอใน 3 วิ?',
    experienceBeats: [
      {
        phase: 'hook',
        timeWindow: '0:00–0:20',
        title: 'กลลวงสายตา',
        prompt: 'สังเกตว่าเมื่อทุกอย่างบนหน้าจอ "เด่นเท่ากัน" สมองเราจะเลือกเพิกเฉยยังไง'
      },
      {
        phase: 'explore',
        timeWindow: '0:20–1:40',
        title: 'สำรวจ 3 ตัวคุมสายตา',
        prompt: 'ลองปรับ Size, Contrast และ Whitespace เพื่อดูจังหวะที่สายตาสแกนไวที่สุด'
      },
      {
        phase: 'challenge',
        timeWindow: '1:40–2:30',
        title: 'จับผิดหน้าจอ',
        prompt: 'ลองตัดสินใจจัดปุ่มหลัก-ปุ่มรองให้ผู้ใช้ไม่กดพลาด'
      },
      {
        phase: 'spark',
        timeWindow: '2:30–3:00',
        title: 'Spark & ต่อยอด',
        prompt: 'ทดลอง Squint Test 3 วิ แล้วต่อยอดสู่จิตวิทยาการมองเห็นบน UI'
      }
    ],
    nextCuriosity: {
      discoverySummary:
        'คุณเพิ่งค้นพบว่าสายตาคนไม่ได้อ่านทุกตัวอักษร แต่สแกนตามความต่างของ Size, Contrast และ Whitespace',
      teasingQuestion:
        'แต่รู้ไหมว่า... รูปแบบการกวาดสายตาตัว F (F-Pattern) กับตัว Z (Z-Pattern) บังคับตำแหน่งปุ่มบนแอปดังๆ ยังไง?',
      paths: [
        {
          title: 'สำรวจ F-Pattern & Z-Pattern',
          question: 'ทำไมเว็บข่าวและ Landing Page ถึงวางข้อมูลไม่เหมือนกัน?',
          searchQuery: 'F pattern vs Z pattern UX design'
        },
        {
          title: 'รู้จัก Hick’s Law ใน UX',
          question: 'ยิ่งมีตัวเลือกเยอะ ผู้ใช้ยิ่งตัดสินใจช้าลงจริงไหม?',
          searchQuery: 'Hicks law UX design examples'
        },
        {
          title: 'ลองทำ Squint Test กับแอปโปรด',
          question: 'หรี่ตาดูหน้าจอแอปที่ใช้ทุกวันว่าจุดไหนเด่นที่สุดใน 1 วินาที',
          searchQuery: 'Squint test UI visual hierarchy'
        }
      ]
    },
    eli12Analogy:
      'หน้าจอที่ไม่มี Visual Hierarchy ก็เหมือนป้ายประกาศที่ตัวอักษรใหญ่เท่ากันหมดและใช้สีนีออนทุกบรรทัด — คนอ่านไม่รู้จะมองตรงไหนก่อน! แต่ถ้าทำหัวข้อใหญ่ ช่องว่างสบายตา และปุ่มหลักสีเด่นปุ่มเดียว สายตาก็พุ่งไปถูกจุดใน 1 วินาที',
    audioScript: {
      intro: 'สวัสดีครับ! ทำไมบางแอปเปิดปุ๊บก็รู้ทันทีว่าต้องกดปุ่มไหน แต่บางเว็บดูแล้วตาลาย วันนี้มาดูความลับเรื่อง Visual Hierarchy กัน',
      segments: [
        {
          speaker: 'เพื่อนคู่เรียน',
          text: 'เวลาออกแบบหน้าจอ อยากให้ผู้ใช้เห็นทุกอย่างสำคัญหมดเลย เลยทำปุ่มสีเขียวเด่นทุกปุ่ม แบบนี้ดีไหมครับ?',
          keyWord: 'เด่นทุกจุด = ไม่เด่นเลย'
        },
        {
          speaker: 'ผู้เชี่ยวชาญ',
          text: 'ถ้าทุกอย่างเด่นหมด สายตาผู้ใช้จะสับสนครับ กฎทองคือ "1 หน้าจอ มีปุ่มหลักสีเด่นแค่ 1 ปุ่ม" ส่วนปุ่มรองให้ใช้สีเรียบหรือเส้นขอบแทน',
          keyWord: 'Primary CTA เด่นปุ่มเดียว'
        },
        {
          speaker: 'เพื่อนคู่เรียน',
          text: 'แล้วตัวหนังสือกับระยะห่างล่ะครับ ควรจัดยังไงให้อ่านไว?',
          keyWord: 'Size & Whitespace'
        },
        {
          speaker: 'ผู้เชี่ยวชาญ',
          text: 'ให้หัวข้อใหญ่กว่าเนื้อหาประมาณ 1.5 เท่า และใช้ช่องว่าง (Whitespace) จัดกลุ่มข้อมูลที่เกี่ยวข้องกันแทนการตีกรอบเยอะๆ ครับ',
          keyWord: '1.5x Type Scale'
        }
      ],
      outro: 'จำกฎ 3 วิ: ลองหรี่ตามองหน้าจอ ถ้าเห็นหัวข้อกับปุ่มหลักชัดสุด แปลว่าสำเร็จ! ส่งสรุป 1 บรรทัดกันเลย'
    },
    animationSteps: [
      {
        step: 1,
        title: 'ทุกองค์ประกอบเท่ากันหมด (สายตาสับสน)',
        caption: 'ขนาดตัวอักษรเท่ากันและสีปุ่มเหมือนกันหมด ผู้ใช้ต้องอ่านทุกบรรทัดกว่าจะหาปุ่มเจอ',
        leftNode: 'ปุ่มเด่น 4 ปุ่ม',
        actionLabel: 'สายตาหลงทาง',
        rightNode: 'ผู้ใช้ลังเลไม่กล้ากด',
        highlightRatio: 20,
        badge: 'Step 1 · แน่น/งง'
      },
      {
        step: 2,
        title: 'เพิ่ม Size & Scale ให้หัวข้อใหญ่ขึ้น 1.6x',
        caption: 'แยกหัวข้อหลักออกจากคำอธิบายย่อยด้วยขนาดและน้ำหนักตัวอักษร',
        leftNode: 'หัวข้อใหญ่ 1.6x',
        actionLabel: 'นำสายตาจุดแรก',
        rightNode: 'สแกนใจความใน 1 วิ',
        highlightRatio: 55,
        badge: 'Step 2 · Size'
      },
      {
        step: 3,
        title: 'เปิดพื้นที่ว่าง (Whitespace) และจัดกลุ่ม',
        caption: 'วางข้อมูลกลุ่มเดียวกันชิดกัน และเว้นระยะห่างรอบข้างให้อ่านสบายไม่อึดอัด',
        leftNode: 'ข้อมูลจัดกลุ่ม',
        actionLabel: 'เว้น Whitespace',
        rightNode: 'หน้าจอโล่งอ่านง่าย',
        highlightRatio: 80,
        badge: 'Step 3 · Whitespace'
      },
      {
        step: 4,
        title: 'ปุ่มหลัก (Primary CTA) สีเด่นเพียงปุ่มเดียว',
        caption: 'เน้นสี Contrast สูงเฉพาะปุ่มสำคัญสุด ปุ่มรองใช้สีเรียบ ทำให้คลิกถูกจุดทันที!',
        leftNode: '1 Primary CTA',
        actionLabel: 'ดึงสายตาทันที',
        rightNode: 'ผู้ใช้กดถูกต้อง 100%',
        highlightRatio: 100,
        badge: 'Step 4 · Contrast'
      }
    ],
    gameChallenges: [
      {
        id: 'gc1',
        scenario: 'ในหน้าชำระเงินมี 2 ปุ่มคู่กันคือ "ยืนยันจ่ายเงิน" และ "ยกเลิก" ควรออกแบบปุ่มอย่างไรตามหลัก Visual Hierarchy?',
        options: [
          'ใช้สีเขียวทึบเด่นกับ "ยืนยันจ่ายเงิน" และใช้ปุ่มขอบบางสีเทากับ "ยกเลิก"',
          'ใช้สีแดงสดและขนาดใหญ่เท่ากันทั้งสองปุ่ม',
          'ซ่อนทั้งสองปุ่มไว้ในเมนูมุมขวาบน'
        ],
        correctIndex: 0,
        explanation: 'การใช้สี Contrast สูงเฉพาะ Primary CTA และลดน้ำหนักปุ่มรองช่วยให้ผู้ใช้ไม่กดพลาด'
      },
      {
        id: 'gc2',
        scenario: 'ถ้าหน้าจอรู้สึกแน่นและอ่านยาก วิธีแก้ที่ดีที่สุดอันดับแรกคืออะไร?',
        options: [
          'ตีเส้นกรอบหนาๆ รอบทุกตัวอักษร',
          'เพิ่ม Whitespace ระหว่างกลุ่มข้อมูลและลดจำนวนสีที่แข่งกันเด่น',
          'ปรับตัวอักษรทุกบรรทัดให้เป็นตัวหนาทั้งหมด'
        ],
        correctIndex: 1,
        explanation: 'Whitespace ช่วยแยกกลุ่มข้อมูลตามธรรมชาติได้สะอาดตาและอ่านง่ายกว่าการตีกรอบ'
      }
    ],
    matching: {
      pairs: [
        {
          id: 'p1',
          term: 'Size & Scale (ขนาด)',
          meaning: 'หัวข้อใหญ่กว่าเนื้อหา 1.5-2 เท่า เพื่อบอกจุดเริ่มต้นที่สายตาควรมองก่อน'
        },
        {
          id: 'p2',
          term: 'Color Contrast (ความต่างสี)',
          meaning: 'ใช้สีเด่นกับปุ่ม Primary CTA เพียงปุ่มเดียว ส่วนปุ่มรองใช้สีเรียบหรือเส้นขอบ'
        },
        {
          id: 'p3',
          term: 'Whitespace (พื้นที่ว่าง)',
          meaning: 'เว้นช่องไฟรอบกลุ่มข้อมูลที่เกี่ยวข้องกัน ช่วยลดความรู้สึกแน่นและอ่านสแกนไว'
        },
        {
          id: 'p4',
          term: 'Grouping (การจัดกลุ่ม)',
          meaning: 'วางข้อมูลที่มีความหมายเดียวกันชิดกันใน Card เดียวกัน (Law of Proximity)'
        }
      ],
      quizPrompt: 'สรุป 1 บรรทัด: ถ้าหน้าจอหนึ่งมีปุ่มสีเขียวเด่นถึง 4 ปุ่มพร้อมกัน ผู้ใช้จะเกิดปัญหาอะไร และควรแก้อย่างไร?',
      cheer: 'เฉียบ! แค่คุม Primary CTA ให้เด่นจุดเดียว หน้าจอก็ดูโปรและใช้งานง่ายขึ้นทันตา'
    },
    visual: {
      preset: {
        presetId: 'hierarchy-contrast-ratio',
        mode: 'slider',
        leftLabel: 'ทุกอย่างตัวเท่ากัน (ไม่มีจุดนำสายตา)',
        rightLabel: 'แยก Size + Contrast + Whitespace ชัดเจน',
        paramName: 'อัตราส่วนขนาดหัวข้อต่อเนื้อหา (Type Scale)',
        paramUnit: '%',
        min: 100,
        max: 240,
        defaultValue: 165,
        takeaways: [
          '100-115%: หัวข้อกลืนกับเนื้อหา ผู้ใช้ต้องไล่อ่านทุกบรรทัดกว่าจะเข้าใจ',
          '150-180%: จุดสมดุลสำหรับหน้าจอมือถือ สแกนหัวข้อเจอใน 1 วินาที',
          '200%+: เหมาะกับตัวเลขสถิติหรือ Hero Banner ที่ต้องการดึงความสนใจทันที'
        ]
      },
      quizPrompt: 'สรุปเทคนิคจัดลำดับสายตา 1 ข้อที่คุณอยากนำไปปรับใช้กับงานออกแบบของตัวเอง',
      cheer: 'ตาคมมาก! เมื่อ Size กับ Whitespace สมดุล ผู้ใช้ก็คลิกถูกจุดโดยไม่ต้องเดา'
    },
    read: {
      sheet: {
        line1: '1. 1 หน้าจอ = 1 จุดโฟกัสหลัก: เลือก 1 ข้อความหรือ 1 ปุ่ม CTA ที่สำคัญที่สุดให้เด่นที่สุด',
        line2: '2. สร้าง 3 ระดับข้อมูล: Primary (หัวข้อ/ปุ่มหลัก) > Secondary (คำอธิบายย่อย) > Muted (หมายเหตุ)',
        line3: '3. เพิ่ม Whitespace ก่อนเพิ่มเส้นกรอบ: ช่องว่างที่สม่ำเสมอช่วยให้ UI สะอาดและอ่านสบายกว่าการตีกรอบทุกกล่อง',
        example: 'เช็กลิสต์ 3 วิ: ลองหรี่ตามองหน้าจอของคุณ — ถ้ายังเห็นหัวข้อและปุ่มหลักชัดเป็นอันดับแรก แปลว่าผ่าน!'
      },
      quizPrompt: 'ลองอธิบายกติกา "3 ระดับข้อมูล" ด้วยภาษาของคุณเอง 1 ประโยค',
      cheer: 'เยี่ยมเลย! เช็กลิสต์ 3 วินี้ใช้ตรวจได้ทุกหน้าจอทั้งเว็บและมือถือ'
    },
    audio: {
      sheet: {
        line1: '1. Primary CTA ปุ่มเดียว: คุมปุ่มสำคัญสุดให้สีเด่นแค่ 1 ปุ่มต่อหน้าจอ',
        line2: '2. Size ต่างกัน 1.5x+: แยกหัวข้อกับเนื้อหาด้วยขนาดและน้ำหนักตัวอักษร',
        line3: '3. Whitespace: ใช้ช่องว่างจัดกลุ่มแทนการตีกรอบสี่เหลี่ยมเยอะๆ',
        example: 'ทดสอบ 3 วิ: หรี่ตามองหน้าจอแล้วต้องเห็นจุดโฟกัสหลักทันที'
      },
      quizPrompt: 'ฟังจบแล้วลองสรุปเทคนิคทำให้หน้าจออ่านง่ายขึ้น 1 บรรทัดครับ',
      cheer: 'สายตานักออกแบบมาเต็ม! ลองเอาไปเช็กหน้าจอแรกของคุณได้เลย'
    }
  }
};

function buildCustomCuriosityData(
  shortTitle: string,
  episodeFormat: EpisodeFormat
): {
  hookQuestion: string;
  experienceBeats: ExperienceBeat[];
  nextCuriosity: NextCuriosityBlock;
} {
  const hookByFormat: Record<EpisodeFormat, string> = {
    'what-if': `จะเกิดอะไรขึ้นถ้าคุณเข้าใจแก่นของ "${shortTitle}" แล้วลองเปลี่ยนวิธีคิดตั้งแต่วันนี้?`,
    'solve-it': `ปัญหาที่คนส่วนใหญ่ติดขัดเกี่ยวกับ "${shortTitle}" มีจุดแก้แค่จุดเดียว — คุณมองออกไหม?`,
    'mind-trick': `ความเชื่อยอดฮิตเรื่อง "${shortTitle}" ที่หลอกให้หลายคนเริ่มต้นผิดทางคืออะไร?`,
    'build-idea': `ถ้าคุณต้องหยิบ "${shortTitle}" ไปสร้างไอเดียหรือแก้โจทย์จริงใน 3 นาที จะเริ่มจากชิ้นไหน?`
  };

  const hookQuestion = hookByFormat[episodeFormat];
  const experienceBeats: ExperienceBeat[] = [
    {
      phase: 'hook',
      timeWindow: '0:00–0:20',
      title: 'จุดเอ๊ะ',
      prompt: hookQuestion
    },
    {
      phase: 'explore',
      timeWindow: '0:20–1:40',
      title: 'สำรวจแก่นเรื่อง',
      prompt: `ทำความเข้าใจภาพรวมของ "${shortTitle}" ผ่านตัวอย่างและคำอธิบายสั้นๆ`
    },
    {
      phase: 'challenge',
      timeWindow: '1:40–2:30',
      title: 'ลองคิด-ตัดสินใจ',
      prompt: `ทดลองตอบโจทย์สั้นหรือปรับมุมมองเกี่ยวกับ "${shortTitle}"`
    },
    {
      phase: 'spark',
      timeWindow: '2:30–3:00',
      title: 'Spark & ต่อยอด',
      prompt: 'สรุปสิ่งที่เพิ่งค้นพบ 1 อย่าง พร้อมคำถามชวนค้นหาต่อด้วยตัวเอง'
    }
  ];

  const nextCuriosity: NextCuriosityBlock = {
    discoverySummary: `คุณเพิ่งเห็นภาพแก่นหลักและจุดเริ่มต้นของ "${shortTitle}" ใน 3 นาทีแรกแล้ว`,
    teasingQuestion: `แต่รู้ไหมว่า... เบื้องหลังของ "${shortTitle}" ยังมีกรณีพิเศษที่แม้แต่มืออาชีพก็ยังถกเถียงกันอยู่?`,
    paths: [
      {
        title: `สำรวจกรณีศึกษาจริงของ ${shortTitle}`,
        question: `ในโลกจริงคนเอา "${shortTitle}" ไปประยุกต์ใช้แบบไหนที่น่าทึ่งที่สุด?`,
        searchQuery: `${shortTitle} real world case study`
      },
      {
        title: `เจาะข้อผิดพลาดยอดฮิต`,
        question: `ทำไมคนเริ่มต้นเรื่อง "${shortTitle}" ถึงมักพลาดตรงจุดเดียวกัน?`,
        searchQuery: `${shortTitle} common mistakes beginner`
      },
      {
        title: `ทดลองต่อยอด 1 โปรเจกต์จิ๋ว`,
        question: `มีวิธีลองเล่น "${shortTitle}" ด้วยตัวเองภายใน 15 นาทีอย่างไร?`,
        searchQuery: `${shortTitle} beginner mini project`
      }
    ]
  };

  return { hookQuestion, experienceBeats, nextCuriosity };
}

function buildCustomTopicFallback(
  topicTitle: string,
  topicSubtitle: string,
  templateType: TemplateType,
  varkMode: VarkMode,
  episodeFormat: EpisodeFormat = 'what-if'
): MissionTags {
  const shortTitle = topicTitle.slice(0, 60);
  const curiosity = buildCustomCuriosityData(shortTitle, episodeFormat);
  const eli12Analogy = `ลองนึกภาพ "${shortTitle}" เหมือนการประกอบเลโก้ 3 ชิ้น: เริ่มจากรู้จักชิ้นส่วนหลัก 1 ชิ้นที่สำคัญที่สุด แล้วลองต่อใช้งานเล็กๆ ใน 3 นาทีให้เห็นผลจริงก่อนค่อยต่อยอดครับ`;

  const audioScript: AudioScript = {
    intro: `สวัสดีครับ! วันนี้เรามาลองทำความเข้าใจเรื่อง "${shortTitle}" แบบสั้นๆ เข้าใจง่ายใน 2 นาทีกัน`,
    segments: [
      {
        speaker: 'เพื่อนคู่เรียน',
        text: `เรื่อง "${shortTitle}" ฟังดูใหญ่จัง สำหรับมือใหม่ควรเริ่มจับจุดไหนก่อนดีครับ?`,
        keyWord: 'เริ่มจากแก่นหลัก'
      },
      {
        speaker: 'ผู้เชี่ยวชาญ',
        text: `เริ่มจากถามตัวเองว่า "${shortTitle}" ช่วยแก้ปัญหาอะไรได้เร็วที่สุด แล้วเลือกฝึกแค่ 1 ขั้นตอนเล็กๆ ที่ลองทำได้ทันทีในวันนี้ครับ`,
        keyWord: 'Micro-Step 3 นาที'
      },
      {
        speaker: 'เพื่อนคู่เรียน',
        text: 'แปลว่าไม่ต้องรออ่านทฤษฎีจบทั้งเล่ม แค่เข้าใจภาพรวมแล้วทดลองสรุปเป็นภาษาตัวเองก็เริ่มได้เลยใช่ไหม?',
        keyWord: 'สรุปเป็นภาษาตัวเอง'
      },
      {
        speaker: 'ผู้เชี่ยวชาญ',
        text: 'ถูกต้องเลยครับ ยิ่งอธิบายสั้นๆ 1 บรรทัดให้เพื่อนฟังรู้เรื่อง แปลว่าคุณเข้าใจแก่นของมันแล้วจริงๆ',
        keyWord: 'เข้าใจจริง'
      }
    ],
    outro: `ลองสรุปสิ่งที่คุณได้ไอเดียจาก "${shortTitle}" มา 1 บรรทัดกันนะครับ!`
  };

  const animationSteps: AnimationStep[] = [
    {
      step: 1,
      title: `รู้จักปัญหาของ ${shortTitle}`,
      caption: 'มองให้ออกก่อนว่าทักษะนี้เข้ามาช่วยลดความยุ่งยากตรงไหนในงานจริง',
      leftNode: 'ปัญหาเดิม',
      actionLabel: 'ตั้งโจทย์ให้ชัด',
      rightNode: 'เป้าหมายที่ต้องการ',
      highlightRatio: 25,
      badge: 'Step 1 · Why'
    },
    {
      step: 2,
      title: 'จับแก่นสำคัญ 1 อย่าง',
      caption: 'โฟกัสเฉพาะหลักการพื้นฐานที่ให้ผลลัพธ์ 80% ก่อนลงรายละเอียดลึก',
      leftNode: 'เนื้อหาทั้งหมด',
      actionLabel: 'คัดเหลือแก่น 20%',
      rightNode: 'ภาพรวมชัดเจน',
      highlightRatio: 55,
      badge: 'Step 2 · Core'
    },
    {
      step: 3,
      title: 'ทดลองลงมือทำขั้นเล็ก (3 นาที)',
      caption: 'ลงมือลองกับตัวอย่างจริง 1 ชิ้นทันที เพื่อเปลี่ยนความรู้ให้เป็นทักษะ',
      leftNode: 'ทฤษฎีสั้นๆ',
      actionLabel: 'ทดลองใช้จริง',
      rightNode: 'เห็นผลลัพธ์ทันที',
      highlightRatio: 85,
      badge: 'Step 3 · Action'
    },
    {
      step: 4,
      title: 'สรุป 1 บรรทัดเก็บเป็น Skill Proof',
      caption: 'เขียนสรุปด้วยภาษาตัวเองเพื่อย้ำความเข้าใจและบันทึกความคืบหน้า',
      leftNode: 'ประสบการณ์ตรง',
      actionLabel: 'กลั่นเป็น 1 บรรทัด',
      rightNode: 'Verified Micro-Artifact',
      highlightRatio: 100,
      badge: 'Step 4 · Proof'
    }
  ];

  const gameChallenges: GameChallenge[] = [
    {
      id: 'gc1',
      scenario: `เมื่อเพิ่งเริ่มต้นเรียนรู้เรื่อง "${shortTitle}" วิธีใดช่วยให้จำแม่นและไม่ท้อเร็วที่สุด?`,
      options: [
        'เริ่มจากตัวอย่างเล็กๆ ที่ทำเสร็จได้ใน 3 นาที แล้วสรุป 1 บรรทัด',
        'ท่องจำคำศัพท์ทั้งหมด 100 คำรวดเดียวก่อนเริ่มลอง',
        'รอให้มีเวลาว่าง 5 ชั่วโมงติดกันถึงค่อยเริ่ม'
      ],
      correctIndex: 0,
      explanation: 'การเริ่มจาก Micro-Step 3 นาทีและสรุปเป็นภาษาตัวเองช่วยให้สมองเชื่อมโยงและทำต่อเนื่องได้จริง'
    },
    {
      id: 'gc2',
      scenario: 'สิ่งใดสำคัญที่สุดเพื่อเช็กว่าเราเข้าใจหัวข้อนี้แล้วจริงๆ?',
      options: [
        'อ่านผ่านตาเร็วๆ โดยไม่ทดลอง',
        'อธิบายแก่นสำคัญให้คนอื่นเข้าใจได้ใน 1-2 ประโยคง่ายๆ',
        'ก๊อปปี้คำนิยามยาวๆ เก็บไว้โดยไม่อ่าน'
      ],
      correctIndex: 1,
      explanation: 'ถ้าสามารถย่อยเรื่องยากให้เป็นประโยคสั้นๆ ที่เข้าใจง่ายได้ แสดงว่าคุณเข้าใจแก่นแท้ของเรื่องนั้นแล้ว'
    }
  ];

  const base: MissionTags = {
    '[[TOPIC_TITLE]]': shortTitle,
    '[[TOPIC_SUBTITLE]]': topicSubtitle,
    '[[ESTIMATED_MIN]]': 3,
    '[[EPISODE_FORMAT]]': episodeFormat,
    '[[HOOK_QUESTION]]': curiosity.hookQuestion,
    '[[EXPERIENCE_BEATS]]': curiosity.experienceBeats,
    '[[NEXT_CURIOSITY]]': curiosity.nextCuriosity,
    '[[ELI12_ANALOGY]]': eli12Analogy,
    '[[AUDIO_SCRIPT]]': audioScript,
    '[[QUIZ_PROMPT]]': `สรุปความเข้าใจหลักของ "${shortTitle}" ที่คุณเพิ่งค้นพบ หรือคำถามที่อยากรู้ต่อ 1 ประโยค`,
    '[[CHARACTER_CHEER]]': `เก่งมาก! คุณเพิ่งจุดประกายเรื่อง "${shortTitle}" ใน 3 นาทีแรกสำเร็จแล้ว`
  };

  if (templateType === 'matching') {
    base['[[MATCH_PAIR_1]]'] = {
      id: 'p1',
      term: 'Why (เป้าหมาย)',
      meaning: `เหตุผลและปัญหาที่ "${shortTitle}" เข้ามาช่วยแก้ให้ดีขึ้น`
    };
    base['[[MATCH_PAIR_2]]'] = {
      id: 'p2',
      term: 'Core Concept (แก่นสำคัญ)',
      meaning: 'หลักการพื้นฐานที่สุดที่ต้องเข้าใจก่อนลงมือทำจริง'
    };
    base['[[MATCH_PAIR_3]]'] = {
      id: 'p3',
      term: 'First Step (ก้าวแรก 3 นาที)',
      meaning: 'การทดลองเล็กที่สุดที่ทำเสร็จได้ทันทีวันนี้โดยไม่ต้องรอพร้อม 100%'
    };
    base['[[MATCH_PAIR_4]]'] = {
      id: 'p4',
      term: 'Common Pitfall (จุดพลาดบ่อย)',
      meaning: 'ความเข้าใจผิดของมือใหม่ที่ควรระวังตั้งแต่เริ่มต้น'
    };
    base['[[GAME_CHALLENGES]]'] = gameChallenges;
  } else if (templateType === 'visual') {
    base['[[VISUAL_PRESET]]'] = {
      presetId: 'custom-practice-depth',
      mode: 'slider',
      leftLabel: 'เน้นจำทฤษฎีอย่างเดียว',
      rightLabel: 'ลงมือทำ Micro-Step วันละ 3-10 นาที',
      paramName: `เวลาฝึก "${shortTitle}" ต่อวัน`,
      paramUnit: 'นาที',
      min: 3,
      max: 30,
      defaultValue: 10,
      takeaways: [
        '3-5 นาที/วัน: เริ่มสร้างนิสัยได้ง่าย ไม่รู้สึกล้า เหมาะกับการทบทวนศัพท์และแก่นหลัก',
        '10-15 นาที/วัน: พอดีสำหรับทดลองทำตัวอย่างจริง 1 ชิ้นเล็กๆ และจดสรุป',
        '20-30 นาที/วัน: เหมาะกับการต่อยอดเป็นโปรเจกต์หรือเชื่อมโยงหลายแนวคิด'
      ]
    };
    base['[[ANIMATION_STEPS]]'] = animationSteps;
  } else {
    base['[[CHEAT_SHEET]]'] = {
      line1: `1. รู้ขอบเขต: ตั้งคำถามว่า "${shortTitle}" ใช้แก้ปัญหาอะไร และผลลัพธ์ที่ดีหน้าตาเป็นแบบไหน`,
      line2: '2. แตกเป็นขั้นเล็ก: เลือกฝึกเฉพาะ 1 เทคนิคย่อยที่เห็นผลเร็วที่สุดก่อน',
      line3: '3. สรุปเป็นภาษาตัวเอง: ทดลองอธิบายสิ่งที่เข้าใจใน 1 ประโยคเพื่อเช็กว่าเข้าใจจริง',
      example: `Action ทันที: เลือกตัวอย่างจริง 1 เคสเกี่ยวกับ "${shortTitle}" แล้วลองลงมือทำ 3 นาทีวันนี้`
    };
  }

  return base;
}

export function getFallbackTags(params: {
  topicId: string;
  topicTitle: string;
  topicSubtitle: string;
  templateType: TemplateType;
  varkMode: VarkMode;
  episodeFormat?: EpisodeFormat;
}): MissionTags {
  const curated = CURATED_CACHE[params.topicId];
  if (!curated) {
    return buildCustomTopicFallback(
      params.topicTitle,
      params.topicSubtitle,
      params.templateType,
      params.varkMode,
      params.episodeFormat ?? 'what-if'
    );
  }

  const base: MissionTags = {
    '[[TOPIC_TITLE]]': curated.title,
    '[[TOPIC_SUBTITLE]]': curated.subtitle,
    '[[ESTIMATED_MIN]]': curated.estimatedMin,
    '[[EPISODE_FORMAT]]': params.episodeFormat ?? curated.episodeFormat,
    '[[HOOK_QUESTION]]': curated.hookQuestion,
    '[[EXPERIENCE_BEATS]]': curated.experienceBeats,
    '[[NEXT_CURIOSITY]]': curated.nextCuriosity,
    '[[ELI12_ANALOGY]]': curated.eli12Analogy,
    '[[AUDIO_SCRIPT]]': curated.audioScript,
    '[[QUIZ_PROMPT]]': curated[params.templateType].quizPrompt,
    '[[CHARACTER_CHEER]]': curated[params.templateType].cheer
  };

  if (params.templateType === 'matching') {
    const [p1, p2, p3, p4] = curated.matching.pairs;
    base['[[MATCH_PAIR_1]]'] = p1;
    base['[[MATCH_PAIR_2]]'] = p2;
    base['[[MATCH_PAIR_3]]'] = p3;
    base['[[MATCH_PAIR_4]]'] = p4;
    base['[[GAME_CHALLENGES]]'] = curated.gameChallenges;
  } else if (params.templateType === 'visual') {
    base['[[VISUAL_PRESET]]'] = curated.visual.preset;
    base['[[ANIMATION_STEPS]]'] = curated.animationSteps;
  } else if (params.templateType === 'audio') {
    base['[[CHEAT_SHEET]]'] = curated.audio.sheet;
  } else {
    base['[[CHEAT_SHEET]]'] = curated.read.sheet;
  }

  return base;
}
