import {
  PRESET_TOPICS,
  type RoadmapResponse,
  type RoadmapStep,
  type RoadmapStepStatus
} from '@sparkstep/shared';
import type { StorageAdapter } from '../db.js';
import type { WorkerEnv } from '../env.js';
import { getEnvValue } from '../env.js';

export interface BuildRoadmapOptions {
  topicId?: string;
  topicTitle?: string;
  userHash?: string;
  storage?: StorageAdapter;
  env?: WorkerEnv;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

interface RawStepDraft {
  title: string;
  goal: string;
}

const CURATED_ROADMAPS: Record<string, RawStepDraft[]> = {
  'ai-prompting': [
    {
      title: 'โครงสร้าง Prompt 3 ส่วน',
      goal: 'สั่ง AI ด้วย Role + Task + Format ให้ตอบตรงประเด็นตั้งแต่ครั้งแรก'
    },
    {
      title: 'ใส่บริบทและข้อจำกัด',
      goal: 'กำหนดกลุ่มเป้าหมาย ความยาว และโทนภาษาให้แม่นยำขึ้น'
    },
    {
      title: 'Few-Shot & ตรวจคำตอบ',
      goal: 'ยกตัวอย่างให้ AI เลียนแบบและตรวจสอบความถูกต้องก่อนใช้งาน'
    },
    {
      title: 'ปรับ Prompt ใช้กับงานจริง',
      goal: 'ได้เทมเพลต Prompt ส่วนตัวที่หยิบไปใช้กับงานประจำวันได้ทันที'
    }
  ],
  'personal-finance-503020': [
    {
      title: 'เข้าใจกฎแบ่งเงิน 50/30/20',
      goal: 'แยกค่าใช้จ่ายจำเป็น ความต้องการ และเงินออมได้ชัดเจน'
    },
    {
      title: 'คำนวณสัดส่วนจากรายได้จริง',
      goal: 'จัดงบรายเดือนของตัวเองแบบยืดหยุ่นไม่ตึงเกินไป'
    },
    {
      title: 'ตั้งระบบออมก่อนใช้',
      goal: 'กันเงินออมอัตโนมัติตั้งแต่วันที่เงินเข้าบัญชี'
    },
    {
      title: 'ทบทวนแผนการเงินรายสัปดาห์',
      goal: 'สร้างนิสัยเช็กยอดใช้จ่ายได้ใน 3 นาทีต่อสัปดาห์'
    }
  ],
  'git-branching': [
    {
      title: 'เข้าใจ Branch และ Commit',
      goal: 'แยกงานใหม่ออกจาก main เพื่อลดความเสี่ยงโค้ดพัง'
    },
    {
      title: 'สร้าง Branch, Commit และ Push',
      goal: 'ฝึกเขียน commit message ที่ทีมอ่านเข้าใจได้ทันที'
    },
    {
      title: 'เปิด Pull Request ให้ทีมรีวิว',
      goal: 'สรุปสิ่งที่แก้ไขให้เพื่อนร่วมทีมตรวจโค้ดได้เร็วขึ้น'
    },
    {
      title: 'แก้ Merge Conflict อย่างมั่นใจ',
      goal: 'รับมือเมื่อโค้ดชนกันและรวมเข้า main ได้อย่างปลอดภัย'
    }
  ],
  'ui-visual-hierarchy': [
    {
      title: 'ลำดับสายตา: ขนาดและน้ำหนัก',
      goal: 'จัดวางให้ผู้ใช้เห็นจุดสำคัญที่สุดใน 3 วินาทีแรก'
    },
    {
      title: 'การใช้สีและ Contrast ให้ชัด',
      goal: 'เน้นปุ่มหลัก (CTA) โดยไม่แย่งความสนใจทั้งหน้าจอ'
    },
    {
      title: 'จัดกลุ่มด้วย Spacing & Proximity',
      goal: 'ลดความรกบนหน้าจอมือถือให้อ่านสบายตาขึ้น'
    },
    {
      title: 'รีวิวและปรับหน้าจอจริง 1 หน้า',
      goal: 'นำหลัก Visual Hierarchy ไปเช็กและแก้ UI ของตัวเองได้ทันที'
    }
  ]
};

function buildGenericDrafts(topicTitle: string): RawStepDraft[] {
  const shortTopic = topicTitle.slice(0, 24);
  return [
    {
      title: `ปูพื้นฐาน: ${shortTopic}`,
      goal: `เข้าใจภาพรวมและคำศัพท์สำคัญของ ${shortTopic} ใน 3 นาที`
    },
    {
      title: `แก่นสำคัญของ ${shortTopic}`,
      goal: 'แยกแยะตัวอย่างจริงและข้อผิดพลาดที่พบบ่อยได้'
    },
    {
      title: `ฝึกใช้ ${shortTopic} กับโจทย์สั้น`,
      goal: 'ลองตัดสินใจและแก้ปัญหาทีละขั้นด้วยตัวเอง'
    },
    {
      title: `สรุปและต่อยอด ${shortTopic}`,
      goal: 'ได้สรุปแก่นสำคัญพร้อมนำไปใช้งานจริงต่อได้ทันที'
    }
  ];
}

async function generateRoadmapViaGemini(
  topicTitle: string,
  apiKey: string,
  model: string,
  fetchImpl: typeof fetch,
  timeoutMs: number
): Promise<RawStepDraft[] | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const prompt = `สร้างแผนการเรียนรู้แบบ 4 ขั้นตอน สำหรับหัวข้อ "${topicTitle}"
ตอบเป็น JSON array เท่านั้น รูปแบบ: [{"title":"ไม่เกิน 40 ตัวอักษร","goal":"ทำขั้นนี้แล้วได้อะไร ไม่เกิน 80 ตัวอักษร"}]`;

    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 700,
          responseMimeType: 'application/json'
        }
      })
    });
    if (!res.ok) return null;

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) return null;

    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length < 3) return null;

    const valid = parsed
      .slice(0, 5)
      .filter(
        (item): item is RawStepDraft =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as RawStepDraft).title === 'string' &&
          typeof (item as RawStepDraft).goal === 'string'
      );
    return valid.length >= 3 ? valid : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function buildLearningRoadmap(
  options: BuildRoadmapOptions
): Promise<RoadmapResponse> {
  const preset = options.topicId
    ? PRESET_TOPICS.find((p) => p.id === options.topicId)
    : undefined;
  const topicId = preset?.id || options.topicId?.trim() || 'custom-topic';
  const topicTitle = (options.topicTitle?.trim() || preset?.title || 'AI Prompting 101').slice(
    0,
    120
  );

  let drafts: RawStepDraft[] | null = null;
  if (CURATED_ROADMAPS[topicId]) {
    drafts = CURATED_ROADMAPS[topicId];
  } else {
    const geminiKey = getEnvValue(options.env, 'GEMINI_API_KEY');
    if (geminiKey) {
      const model = getEnvValue(options.env, 'GEMINI_MODEL') || 'gemini-flash-lite-latest';
      drafts = await generateRoadmapViaGemini(
        topicTitle,
        geminiKey,
        model,
        options.fetchImpl ?? fetch,
        options.timeoutMs ?? 5000
      );
    }
  }

  const finalDrafts = drafts ?? buildGenericDrafts(topicTitle);

  let completedCount = 0;
  let streakCount = 0;
  let activeMissionId: string | undefined;

  if (options.storage && options.userHash) {
    const [user, proofs, session] = await Promise.all([
      options.storage.getUser(options.userHash),
      options.storage.listProofsByUser(options.userHash),
      options.storage.getChatSession(options.userHash)
    ]);
    streakCount = user?.streakCount ?? 0;
    activeMissionId = session?.activeMission?.missionId;

    const normalizedTopic = topicTitle.toLowerCase();
    completedCount = proofs.filter(
      (p) =>
        p.topicTitle.toLowerCase().includes(normalizedTopic) ||
        normalizedTopic.includes(p.topicTitle.toLowerCase()) ||
        (topicId !== 'custom-topic' && p.missionId.includes(topicId))
    ).length;
  }

  const clampedDone = Math.min(completedCount, finalDrafts.length);
  const currentStep = Math.min(clampedDone + 1, finalDrafts.length);

  const steps: RoadmapStep[] = finalDrafts.map((draft, idx) => {
    const stepNum = idx + 1;
    let status: RoadmapStepStatus;
    if (idx < clampedDone) {
      status = 'done';
    } else if (stepNum === currentStep && clampedDone < finalDrafts.length) {
      status = 'current';
    } else {
      status = 'locked';
    }

    return {
      step: stepNum,
      title: draft.title.trim().slice(0, 40),
      goal: draft.goal.trim().slice(0, 80),
      status,
      ...(status === 'current'
        ? { missionId: activeMissionId || `m_${topicId}_step_${stepNum}` }
        : {})
    };
  });

  return {
    ok: true,
    roadmap: {
      topicId,
      topicTitle,
      currentStep,
      steps
    },
    streakCount
  };
}
