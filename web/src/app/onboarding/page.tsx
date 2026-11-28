'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Eye,
  Headphones,
  Lock,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import type { UserProfile, VarkMode } from '@/lib/api';
import { submitOnboarding } from '@/lib/api';
import { initLiff, setStoredDisplayName } from '@/lib/liff-client';

interface QuizQuestion {
  id: string;
  prompt: string;
  options: {
    mode: VarkMode;
    label: string;
    hint: string;
  }[];
}

const VARK_QUESTIONS: QuizQuestion[] = [
  {
    id: 'q1',
    prompt: '1. เวลาอยากเข้าใจเรื่องใหม่ใน 3 นาที คุณชอบเริ่มจากอะไร?',
    options: [
      { mode: 'V', label: 'ดูแผนภาพหรือกราฟเทียบให้เห็นภาพ', hint: 'Visual' },
      { mode: 'A', label: 'ฟังสรุปสั้นๆ เหมือนมีคนเล่าให้ฟัง', hint: 'Aural' },
      { mode: 'R', label: 'อ่านชีตสรุป 3 บรรทัด + ตัวอย่างชัดๆ', hint: 'Read/Write' },
      { mode: 'K', label: 'ลองกดเล่น จับคู่ หรือทดลองทำจริงทันที', hint: 'Kinesthetic' },
    ],
  },
  {
    id: 'q2',
    prompt: '2. ถ้าต้องจำสูตรหรือขั้นตอนให้ไม่ลืม คุณถนัดแบบไหน?',
    options: [
      { mode: 'V', label: 'จัดวางเป็นสัดส่วน สี หรือ Mind Map', hint: 'Visual' },
      { mode: 'A', label: 'พูดทวนออกเสียงหรือเล่าให้เพื่อนฟัง', hint: 'Aural' },
      { mode: 'R', label: 'พิมพ์สรุปสั้นๆ ด้วยภาษาของตัวเอง', hint: 'Read/Write' },
      { mode: 'K', label: 'ทำแบบฝึกหัดโต้ตอบทีละขั้น', hint: 'Kinesthetic' },
    ],
  },
  {
    id: 'q3',
    prompt: '3. ตอนเรียนจบ 1 ภารกิจ อยากให้เพื่อนคู่เรียนช่วยแบบใด?',
    options: [
      { mode: 'V', label: 'โชว์การ์ดสรุปภาพสวยๆ ให้เซฟเก็บ', hint: 'Visual' },
      { mode: 'A', label: 'ทักเชียร์ด้วยน้ำเสียงเป็นกันเอง', hint: 'Aural' },
      { mode: 'R', label: 'ตรวจประโยคสรุป 1 บรรทัดที่เราเขียน', hint: 'Read/Write' },
      { mode: 'K', label: 'ให้ลองปรับค่า/จับคู่เช็กว่าใช้เป็นจริง', hint: 'Kinesthetic' },
    ],
  },
];

const VARK_META: Record<
  VarkMode,
  { title: string; desc: string; icon: React.ComponentType<{ className?: string }> }
> = {
  V: {
    title: 'V · Visual (การมองเห็น)',
    desc: 'เน้นแผนภาพ ปรับค่าเห็นผลทันที และการ์ดเปรียบเทียบ',
    icon: Eye,
  },
  A: {
    title: 'A · Aural (การฟังและเล่า)',
    desc: 'เน้นบทสนทนา จับคู่แนวคิด และอธิบายแบบเพื่อนเล่าให้ฟัง',
    icon: Headphones,
  },
  R: {
    title: 'R · Read/Write (การอ่าน-เขียน)',
    desc: 'เน้น Cheat Sheet 3 บรรทัดที่คมชัดและสรุปกลับ 1 ประโยค',
    icon: BookOpen,
  },
  K: {
    title: 'K · Kinesthetic (ลงมือทำ)',
    desc: 'เน้น Interactive Matching และทดลองปรับพารามิเตอร์จริง',
    icon: Wrench,
  },
};

function computeRecommendedVark(answers: Record<string, VarkMode>): VarkMode {
  const counts: Record<VarkMode, number> = { V: 0, A: 0, R: 0, K: 0 };
  Object.values(answers).forEach((mode) => {
    counts[mode] += 1;
  });
  let best: VarkMode = 'V';
  let bestScore = -1;
  (['V', 'A', 'R', 'K'] as VarkMode[]).forEach((mode) => {
    if (counts[mode] > bestScore) {
      bestScore = counts[mode];
      best = mode;
    }
  });
  return best;
}

export default function OnboardingPage() {
  const router = useRouter();
  const [userHash, setUserHash] = useState<string>('');
  const [displayName, setDisplayName] = useState<string>('ผู้เรียน SparkStep');
  const [consentCore, setConsentCore] = useState<boolean>(false);
  const [consentAi, setConsentAi] = useState<boolean>(false);
  const [consentAnalytics, setConsentAnalytics] = useState<boolean>(false);
  const [answers, setAnswers] = useState<Record<string, VarkMode>>({
    q1: 'V',
    q2: 'R',
    q3: 'K',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdProfile, setCreatedProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    initLiff().then((res) => {
      if (res.error || res.redirecting || !res.userHash) return;
      setUserHash(res.userHash);
      setDisplayName(res.displayName);
    });
  }, []);

  const previewMode = computeRecommendedVark(answers);
  const PreviewIcon = VARK_META[previewMode].icon;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userHash) {
      setError('ยังไม่พบตัวระบุผู้ใช้จาก LINE LIFF กรุณากลับไปหน้าแรกเพื่อเชื่อมต่ออีกครั้ง');
      return;
    }
    if (!consentCore) {
      setError('กรุณาให้ความยินยอมหลัก (ข้อ 1) เพื่อเริ่มใช้งานตามมาตรฐาน PDPA มาตรา 19');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const cleanName = displayName.trim() || 'ผู้เรียน SparkStep';
      setStoredDisplayName(cleanName);
      const profile = await submitOnboarding({
        userHash,
        displayName: cleanName,
        varkMode: previewMode,
        consentCore,
        consentAi,
        consentAnalytics,
        dailyMinutes: 3,
      });
      setCreatedProfile(profile);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'บันทึกข้อมูลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (createdProfile) {
    const MetaIcon = VARK_META[createdProfile.varkMode].icon;
    return (
      <AppShell
        title="ยินดีต้อนรับสู่ SparkStep"
        subtitle="ตั้งค่าโปรไฟล์และ PDPA เรียบร้อยแล้ว"
        varkMode={createdProfile.varkMode}
        showBottomNav={false}
      >
        <div className="rounded-3xl border border-[#D8E8DD] bg-white p-6 shadow-xs space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#06C755]/15 text-[#06C755] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#18181B]">
                พร้อมเริ่มภารกิจแรกแล้ว, {createdProfile.displayName}!
              </h1>
              <p className="text-xs text-[#52525B]">
                สิทธิ์ PDPA ของคุณถูกบันทึกแบบแยกความยินยอมเรียบร้อย
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#FAF8F5] border border-[#E7E1D4] p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#92400E]">
              <MetaIcon className="w-4 h-4 text-[#F59E0B]" />
              <span>โหมดแนะนำเริ่มต้น: {VARK_META[createdProfile.varkMode].title}</span>
            </div>
            <p className="text-xs text-[#52525B] leading-relaxed">
              {VARK_META[createdProfile.varkMode].desc} — คุณสามารถสลับเป็น V/A/R/K
              อื่นได้ทุกเมื่อที่หน้า Mission หรือใน LINE Rich Menu
            </p>
          </div>

          <div className="rounded-2xl border border-[#E7E1D4] p-4 space-y-1.5 text-xs text-[#52525B]">
            <p className="font-semibold text-[#18181B]">สรุปความยินยอม PDPA:</p>
            <p>• ระบบหลัก & คลัง Skill Proof (90 วัน): เปิดใช้งาน</p>
            <p>
              • AI ปรับเนื้อหาอัตโนมัติ (Gemini Paid Tier):{' '}
              {createdProfile.consentAi ? 'ยินยอม' : 'ใช้ชุดข้อมูลออฟไลน์แทน'}
            </p>
            <p>
              • สถิติไม่ระบุตัวตน:{' '}
              {createdProfile.consentAnalytics ? 'ยินยอม' : 'ไม่เปิดใช้งาน'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => router.push('/mission')}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#06C755] hover:bg-[#05A847] text-white font-bold text-sm px-4 py-3.5 transition-colors cursor-pointer"
          >
            <span>ไปเลือกภารกิจ 3 นาทีแรก</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="เริ่มต้นใช้งาน · 1st-ep"
      subtitle="PDPA มาตรา 19 & แบบเลือกสไตล์ VARK (15 วินาที)"
      varkMode={previewMode}
      showBottomNav={false}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Display Name */}
        <section className="rounded-2xl border border-[#E7E1D4] bg-white p-4 space-y-2.5">
          <label
            htmlFor="display-name"
            className="block text-xs font-bold text-[#18181B]"
          >
            ชื่อเล่นให้เพื่อนคู่เรียนเรียกคุณ
          </label>
          <input
            id="display-name"
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            maxLength={40}
            placeholder="เช่น ต้นกล้า, มินท์"
            className="w-full rounded-xl border border-[#E7E1D4] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#18181B] focus:outline-none focus:border-[#06C755]"
          />
        </section>

        {/* PDPA Article 19 Separate Consents */}
        <section className="rounded-2xl border border-[#E7E1D4] bg-white p-4 space-y-3">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-[#06C755] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#18181B]">
                ความยินยอมข้อมูลส่วนบุคคล (PDPA มาตรา 19)
              </h2>
              <p className="text-xs text-[#52525B] mt-0.5 leading-relaxed">
                เลือกความยินยอมแยกเป็นรายวัตถุประสงค์อย่างเป็นอิสระ
              </p>
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <label className="flex items-start gap-3 rounded-xl border border-[#E7E1D4] bg-[#FAF8F5] p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={consentCore}
                onChange={(e) => setConsentCore(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#06C755] rounded cursor-pointer"
              />
              <div className="text-xs leading-relaxed">
                <span className="font-bold text-[#18181B]">
                  1. บริการหลักและคลัง Skill Proof (จำเป็น)
                </span>
                <p className="text-[#52525B] mt-0.5">
                  จัดเก็บตัวระบุแบบแฮช (<code className="text-[11px]">userHash</code>),
                  โหมด VARK และสรุปการเรียน 1 บรรทัดโดยคัดกรอง PII ออกอัตโนมัติ
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 rounded-xl border border-[#E7E1D4] bg-white p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={consentAi}
                onChange={(e) => setConsentAi(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#06C755] rounded cursor-pointer"
              />
              <div className="text-xs leading-relaxed">
                <span className="font-bold text-[#18181B]">
                  2. ปรับบทเรียนด้วย AI (เลือกได้ · Optional)
                </span>
                <p className="text-[#52525B] mt-0.5">
                  อนุญาตให้ส่งเฉพาะชื่อหัวข้อที่อยากเรียนไปยัง Gemini AI เพื่อจัดทำบทเรียน 3 นาที
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 rounded-xl border border-[#E7E1D4] bg-white p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={consentAnalytics}
                onChange={(e) => setConsentAnalytics(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#06C755] rounded cursor-pointer"
              />
              <div className="text-xs leading-relaxed">
                <span className="font-bold text-[#18181B]">
                  3. สถิติภาพรวมแบบไม่ระบุตัวตน (เลือกได้ · Optional)
                </span>
                <p className="text-[#52525B] mt-0.5">
                  ช่วยวัดอัตราการเรียนจบ 3 นาทีเพื่อพัฒนาคุณภาพเทมเพลตการสอน
                </p>
              </div>
            </label>
          </div>

          <div className="rounded-xl bg-[#FEF3C7]/60 border border-[#F59E0B]/30 p-3 flex items-start gap-2 text-[11px] text-[#78350F] leading-relaxed">
            <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#D97706]" />
            <span>
              <strong>นโยบาย 90 วัน & Gemini Paid Tier:</strong> ข้อมูลมีอายุจัดเก็บสูงสุด 90 วัน
              การประมวลผล AI ใช้ Paid Tier ที่ไม่นำข้อมูลไปฝึกสอนโมเดลสาธารณะ และคุณลบข้อมูลทั้งหมดได้ทันทีตาม{' '}
              <strong>PDPA มาตรา 33</strong>
            </span>
          </div>
        </section>

        {/* 3-Question VARK Quiz */}
        <section className="rounded-2xl border border-[#E7E1D4] bg-white p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#18181B]">
                เลือกรูปแบบสื่อที่ชอบ (3 ข้อ · 15 วินาที)
              </h2>
              <p className="text-[11px] text-[#52525B] mt-0.5">
                ไม่ใช่การตัดสินตายตัว — สลับโหมด V/A/R/K ได้ตลอดเวลา
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F59E0B]/15 px-2.5 py-1 text-[11px] font-bold text-[#92400E] shrink-0">
              <PreviewIcon className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>{previewMode}</span>
            </span>
          </div>

          <div className="space-y-4">
            {VARK_QUESTIONS.map((q) => (
              <div key={q.id} className="space-y-2">
                <p className="text-xs font-bold text-[#18181B]">{q.prompt}</p>
                <div className="grid grid-cols-1 gap-1.5">
                  {q.options.map((opt) => {
                    const selected = answers[q.id] === opt.mode;
                    return (
                      <button
                        key={opt.mode}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [q.id]: opt.mode }))
                        }
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#06C755] bg-[#06C755]/10 text-[#18181B] font-semibold'
                            : 'border-[#E7E1D4] bg-[#FAF8F5] text-[#52525B] hover:border-[#18181B]/30'
                        }`}
                      >
                        <span>{opt.label}</span>
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold shrink-0 ${
                            selected
                              ? 'bg-[#06C755] text-white'
                              : 'bg-white text-[#71717A] border border-[#E7E1D4]'
                          }`}
                        >
                          {opt.mode}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#06C755] hover:bg-[#05A847] disabled:opacity-50 text-white font-bold text-sm px-4 py-3.5 transition-colors shadow-xs cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>
            {submitting
              ? 'กำลังบันทึกโปรไฟล์...'
              : 'บันทึกความยินยอม & เริ่มใช้งาน'}
          </span>
        </button>
      </form>
    </AppShell>
  );
}
