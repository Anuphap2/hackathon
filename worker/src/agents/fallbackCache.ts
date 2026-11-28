import type {
  MatchPair,
  MissionTags,
  ReadSheet,
  TemplateType,
  VarkMode,
  VisualPreset
} from '@sparkstep/shared';

interface TopicFallbackTemplates {
  title: string;
  subtitle: string;
  estimatedMin: number;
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
}

const CURATED_CACHE: Record<string, TopicFallbackTemplates> = {
  'ai-prompting': {
    title: 'AI Prompting 101: สูตรสั่ง AI ให้แม่นในครั้งเดียว',
    subtitle: 'ใช้โครงสร้าง Role + Context + Task + Format ลดเวลาแก้คำตอบซ้ำ',
    estimatedMin: 3,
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
    }
  },
  'personal-finance-503020': {
    title: 'Personal Finance 50/30/20: แบ่งเงินเดือนให้เหลือเก็บ',
    subtitle: 'สมดุลรายจ่ายจำเป็น 50% ความสุข 30% และเงินออม/ลงทุน 20%',
    estimatedMin: 3,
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
    }
  },
  'git-branching': {
    title: 'Git Branching & PR Flow: แยกโค้ดทำงานแบบไม่พัง',
    subtitle: 'เข้าใจ main, feature branch, commit และ Pull Request ภายใน 3 นาที',
    estimatedMin: 3,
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
    }
  },
  'ui-visual-hierarchy': {
    title: 'UI Visual Hierarchy: จัดลำดับสายตาให้หน้าจออ่านง่าย',
    subtitle: 'ใช้ Size, Contrast และ Whitespace นำสายตาผู้ใช้สู่ปุ่มสำคัญ',
    estimatedMin: 3,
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
    }
  }
};

function buildCustomTopicFallback(
  topicTitle: string,
  topicSubtitle: string,
  templateType: TemplateType,
  varkMode: VarkMode
): MissionTags {
  const shortTitle = topicTitle.slice(0, 60);
  const base: MissionTags = {
    '[[TOPIC_TITLE]]': shortTitle,
    '[[TOPIC_SUBTITLE]]': topicSubtitle,
    '[[ESTIMATED_MIN]]': 3,
    '[[QUIZ_PROMPT]]': `สรุปความเข้าใจหลักของ "${shortTitle}" ที่คุณจะลองนำไปใช้ภายในวันนี้ 1 ประโยค`,
    '[[CHARACTER_CHEER]]': `เก่งมาก! คุณเพิ่งปลดล็อกพื้นฐานเรื่อง "${shortTitle}" ในสไตล์ ${varkMode} สำเร็จแล้ว`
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
}): MissionTags {
  const curated = CURATED_CACHE[params.topicId];
  if (!curated) {
    return buildCustomTopicFallback(
      params.topicTitle,
      params.topicSubtitle,
      params.templateType,
      params.varkMode
    );
  }

  const base: MissionTags = {
    '[[TOPIC_TITLE]]': curated.title,
    '[[TOPIC_SUBTITLE]]': curated.subtitle,
    '[[ESTIMATED_MIN]]': curated.estimatedMin,
    '[[QUIZ_PROMPT]]': curated[params.templateType].quizPrompt,
    '[[CHARACTER_CHEER]]': curated[params.templateType].cheer
  };

  if (params.templateType === 'matching') {
    const [p1, p2, p3, p4] = curated.matching.pairs;
    base['[[MATCH_PAIR_1]]'] = p1;
    base['[[MATCH_PAIR_2]]'] = p2;
    base['[[MATCH_PAIR_3]]'] = p3;
    base['[[MATCH_PAIR_4]]'] = p4;
  } else if (params.templateType === 'visual') {
    base['[[VISUAL_PRESET]]'] = curated.visual.preset;
  } else {
    base['[[CHEAT_SHEET]]'] = curated.read.sheet;
  }

  return base;
}
