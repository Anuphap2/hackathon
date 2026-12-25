import {
  PRESET_TOPICS,
  extractBaseRoadmapTitle,
  type RoadmapResponse,
  type RoadmapStep,
  type RoadmapStepStatus
} from '@sparkstep/shared';
import { allowsAi, type StorageAdapter } from '../db.js';
import type { WorkerEnv } from '../env.js';
import { getEnvValue } from '../env.js';
import { deSlugifyTopic, slugifyTopic, stripCustomPrefix } from './curriculumRouter.js';
import { redactTopic } from './proofAuditor.js';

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
  'sleep-quality-101': [
    {
      title: 'เข้าใจนาฬิกาชีวภาพและแสงเช้า',
      goal: 'ตั้งเวลาตื่นสม่ำเสมอและรับแสงธรรมชาติช่วงเช้า 10 นาที'
    },
    {
      title: 'คุมคาเฟอีนและมื้อเย็นก่อนนอน',
      goal: 'งดชา-กาแฟหลังบ่าย 2 เพื่อให้ร่างกายหลับลึกได้เต็มที่'
    },
    {
      title: 'สร้างช่วงผ่อนคลาย 30 นาทีก่อนนอน',
      goal: 'หรี่ไฟและวางหน้าจอเพื่อให้เมลาโทนินหลั่งตามธรรมชาติ'
    },
    {
      title: 'จัดสภาพแวดล้อมห้องนอนให้หลับสบาย',
      goal: 'ปรับห้องให้มืด เย็น และเงียบจนตื่นเช้าสดชื่นทุกวัน'
    }
  ],
  'active-listening': [
    {
      title: 'อยู่ตรงหน้าและฟังโดยไม่ขัด',
      goal: 'วางหน้าจอ สบตา และเปิดโอกาสให้อีกฝ่ายเล่าจนจบ'
    },
    {
      title: 'ทวนความเข้าใจและรับรองความรู้สึก',
      goal: 'สะท้อนใจความสั้นๆ เพื่อให้อีกฝ่ายรู้สึกว่ามีคนเข้าใจ'
    },
    {
      title: 'ตั้งคำถามปลายเปิดชวนเล่าต่อ',
      goal: 'ใช้คำถาม "อะไร / ยังไง" แทนการด่วนตัดสินหรือสั่งสอน'
    },
    {
      title: 'ถามก่อนแนะนำในสถานการณ์จริง',
      goal: 'ฝึกถามว่า "อยากให้ช่วยคิดทางออกไหม หรือแค่อยากระบาย?"'
    }
  ],
  'focus-pomodoro': [
    {
      title: 'เลือก 1 งานและปิดสิ่งรบกวน',
      goal: 'ตั้งเป้าเล็กๆ ที่จบได้ใน 25 นาทีโดยไม่เปิดหลายหน้าจอ'
    },
    {
      title: 'โฟกัสเต็มที่ 25 นาที + พัก 5 นาที',
      goal: 'ฝึกจับเวลารอบแรกและจดเรื่องแทรกไว้จัดการช่วงพัก'
    },
    {
      title: 'ทวนความจำด้วย Active Recall',
      goal: 'ปิดโน้ตแล้วลองสรุปใจความ 1 บรรทัดเพื่อให้จำแม่นขึ้น'
    },
    {
      title: 'ปรับรอบเวลาให้เข้ากับจังหวะตัวเอง',
      goal: 'ได้สูตรโฟกัสประจำวันที่ใช้ได้ทั้งเรียน ทำงาน และงานบ้าน'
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

function resolvePresetForRoadmap(cleanTopicId?: string, cleanTitle?: string) {
  if (cleanTopicId && cleanTopicId !== 'topic') {
    const byId = PRESET_TOPICS.find((p) => p.id === cleanTopicId);
    if (byId) return byId;
  }
  if ((!cleanTopicId || cleanTopicId === 'topic') && cleanTitle) {
    const norm = cleanTitle.toLowerCase();
    return PRESET_TOPICS.find((p) => {
      const pTitle = p.title.toLowerCase();
      return pTitle === norm || pTitle.includes(norm) || norm.includes(pTitle);
    });
  }
  return undefined;
}

/** One level of a known plan. Never generates a plan. */
export async function findRoadmapStep(
  storage: StorageAdapter,
  userHash: string,
  topicId: string,
  step: number
): Promise<RawStepDraft | undefined> {
  const id = stripCustomPrefix(topicId);
  const steps = CURATED_ROADMAPS[id] ?? (await storage.getRoadmap(userHash, id))?.steps;
  return steps?.[step - 1];
}

export async function buildLearningRoadmap(
  options: BuildRoadmapOptions
): Promise<RoadmapResponse> {
  const cleanTopicId = options.topicId ? stripCustomPrefix(options.topicId) : undefined;
  const rawCleanTitle = options.topicTitle
    ? redactTopic(stripCustomPrefix(options.topicTitle))
    : undefined;
  const cleanTitle = rawCleanTitle ? extractBaseRoadmapTitle(rawCleanTitle) : undefined;
  const preset = resolvePresetForRoadmap(cleanTopicId, cleanTitle);

  const topicId =
    preset?.id ||
    (cleanTopicId && cleanTopicId !== 'topic' ? cleanTopicId : undefined) ||
    (cleanTitle ? slugifyTopic(cleanTitle) : undefined) ||
    'topic';
  const roadmapOwnerHash = options.userHash || '__shared__';

  const user =
    options.storage && options.userHash ? await options.storage.getUser(options.userHash) : null;

  let drafts: RawStepDraft[] | null = null;
  let persistedTitle: string | undefined;
  if (CURATED_ROADMAPS[topicId]) {
    drafts = CURATED_ROADMAPS[topicId];
  } else {
    if (options.storage && topicId !== 'topic') {
      const persisted = await options.storage.getRoadmap(roadmapOwnerHash, topicId);
      if (persisted && persisted.steps.length >= 3) {
        drafts = persisted.steps;
        persistedTitle = persisted.topicTitle;
      }
    }
  }

  const fallbackFromTopicId =
    cleanTopicId && cleanTopicId !== 'topic' ? redactTopic(deSlugifyTopic(cleanTopicId)) : undefined;
  const topicTitle = (
    cleanTitle ||
    preset?.title ||
    persistedTitle ||
    fallbackFromTopicId ||
    PRESET_TOPICS[0].title
  ).slice(0, 120);

  if (!drafts) {
    const geminiKey = allowsAi(user) ? getEnvValue(options.env, 'GEMINI_API_KEY') : undefined;
    if (geminiKey) {
      const model = getEnvValue(options.env, 'GEMINI_MODEL') || 'gemini-3.5-flash-lite';
      drafts = await generateRoadmapViaGemini(
        topicTitle,
        geminiKey,
        model,
        options.fetchImpl ?? fetch,
        options.timeoutMs ?? 5000
      );
      if (drafts && options.storage && topicId !== 'topic') {
        await options.storage.saveRoadmap({
          userHash: roadmapOwnerHash,
          topicId,
          topicTitle,
          steps: drafts
        });
      }
    }
  }

  const finalDrafts = drafts ?? buildGenericDrafts(topicTitle);

  let streakCount = 0;
  let activeMissionId: string | undefined;
  const completedSteps = new Map<number, string>();

  if (options.storage && options.userHash) {
    const [proofs, session] = await Promise.all([
      options.storage.listProofsByUser(options.userHash),
      options.storage.getChatSession(options.userHash)
    ]);
    streakCount = user?.streakCount ?? 0;
    activeMissionId = session?.activeMission?.missionId;

    const normalizedTopic = topicTitle.toLowerCase();
    const stepTitlesLower = finalDrafts.map((d) => d.title.trim().toLowerCase());
    const matchingProofs = proofs.filter((p) => {
      if (p.topicId && topicId !== 'topic') {
        const cleanProofTopicId = stripCustomPrefix(p.topicId);
        if (cleanProofTopicId === topicId) {
          return true;
        }
        const isLegacySubStepId = /^(?:lv|ขั้นที่)-?\d+-/i.test(cleanProofTopicId);
        if (!isLegacySubStepId) {
          return false;
        }
      }
      const pTitle = p.topicTitle.toLowerCase();
      return (
        pTitle.includes(normalizedTopic) ||
        normalizedTopic.includes(pTitle) ||
        (topicId !== 'topic' && p.missionId.includes(topicId)) ||
        stepTitlesLower.some((st) => st.length >= 6 && pTitle.includes(st))
      );
    });

    for (const proof of matchingProofs) {
      if (
        typeof proof.roadmapStep === 'number' &&
        proof.roadmapStep >= 1 &&
        proof.roadmapStep <= finalDrafts.length &&
        !completedSteps.has(proof.roadmapStep)
      ) {
        completedSteps.set(proof.roadmapStep, proof.createdAt);
      }
    }

    // Backwards-compatible fallback for legacy proofs saved without roadmapStep
    const legacyProofs = [...matchingProofs]
      .filter((p) => typeof p.roadmapStep !== 'number')
      .reverse();
    for (const legacy of legacyProofs) {
      const legacyTitle = legacy.topicTitle.toLowerCase();
      const matchedStepIdx = stepTitlesLower.findIndex(
        (st, idx) => st.length >= 6 && legacyTitle.includes(st) && !completedSteps.has(idx + 1)
      );
      if (matchedStepIdx >= 0) {
        completedSteps.set(matchedStepIdx + 1, legacy.createdAt);
        continue;
      }
      for (let s = 1; s <= finalDrafts.length; s += 1) {
        if (!completedSteps.has(s)) {
          completedSteps.set(s, legacy.createdAt);
          break;
        }
      }
    }
  }

  let firstIncomplete = finalDrafts.length;
  let allDone = true;
  for (let s = 1; s <= finalDrafts.length; s += 1) {
    if (!completedSteps.has(s)) {
      firstIncomplete = s;
      allDone = false;
      break;
    }
  }
  const currentStep = firstIncomplete;

  const steps: RoadmapStep[] = finalDrafts.map((draft, idx) => {
    const stepNum = idx + 1;
    const completedAt = completedSteps.get(stepNum);
    let status: RoadmapStepStatus;
    if (completedAt) {
      status = 'done';
    } else if (!allDone && stepNum === currentStep) {
      status = 'current';
    } else {
      status = 'locked';
    }

    return {
      step: stepNum,
      title: draft.title.trim().slice(0, 40),
      goal: draft.goal.trim().slice(0, 80),
      status,
      ...(completedAt ? { completedAt } : {}),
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
