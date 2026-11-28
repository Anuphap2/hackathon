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
      { mode: 'V', label: 'ดูแผนภาพหรือกราฟเทียบให้เห็นภาพ', hint: 'สายดูภาพ' },
      { mode: 'A', label: 'ฟังสรุปสั้นๆ เหมือนมีคนเล่าให้ฟัง', hint: 'สายฟังเล่า' },
      { mode: 'R', label: 'อ่านสรุปสั้น 3 บรรทัด + ตัวอย่างชัดๆ', hint: 'สายอ่านสรุป' },
      { mode: 'K', label: 'ลองกดเล่น จับคู่ หรือทดลองทำจริงทันที', hint: 'สายลองทำจริง' },
    ],
  },
  {
    id: 'q2',
    prompt: '2. ถ้าต้องจำสูตรหรือขั้นตอนให้ไม่ลืม คุณถนัดแบบไหน?',
    options: [
      { mode: 'V', label: 'จัดวางเป็นภาพ สี หรือแผนผังความคิด', hint: 'สายดูภาพ' },
      { mode: 'A', label: 'พูดทวนออกเสียงหรือเล่าให้เพื่อนฟัง', hint: 'สายฟังเล่า' },
      { mode: 'R', label: 'พิมพ์สรุปสั้นๆ ด้วยภาษาของตัวเอง', hint: 'สายอ่านสรุป' },
      { mode: 'K', label: 'ทำแบบฝึกหัดโต้ตอบทีละขั้น', hint: 'สายลองทำจริง' },
    ],
  },
  {
    id: 'q3',
    prompt: '3. ตอนเรียนจบ 1 บทเรียน อยากให้เพื่อนคู่เรียนช่วยแบบไหน?',
    options: [
      { mode: 'V', label: 'โชว์การ์ดสรุปภาพสวยๆ ให้เซฟเก็บ', hint: 'สายดูภาพ' },
      { mode: 'A', label: 'ทักเชียร์ด้วยน้ำเสียงเป็นกันเอง', hint: 'สายฟังเล่า' },
      { mode: 'R', label: 'ช่วยดูสรุป 1 บรรทัดที่เราเขียน', hint: 'สายอ่านสรุป' },
      { mode: 'K', label: 'ให้ลองปรับค่า/จับคู่เช็กว่าใช้เป็นจริง', hint: 'สายลองทำจริง' },
    ],
  },
];

const VARK_META: Record<
  VarkMode,
  { title: string; desc: string; icon: React.ComponentType<{ className?: string }> }
> = {
  V: {
    title: 'V · สายดูภาพ (Visual)',
    desc: 'เน้นแผนภาพ ปรับค่าเห็นผลทันที และการ์ดเปรียบเทียบ',
    icon: Eye,
  },
  A: {
    title: 'A · สายฟังเล่า (Aural)',
    desc: 'เน้นการฟังสรุปสั้นๆ อธิบายสบายๆ เหมือนเพื่อนเล่าให้ฟัง',
    icon: Headphones,
  },
  R: {
    title: 'R · สายอ่านสรุป (Read/Write)',
    desc: 'เน้นสรุปสั้น 3 บรรทัดที่เข้าใจง่าย และจดสรุปกลับ 1 ประโยค',
    icon: BookOpen,
  },
  K: {
    title: 'K · สายลองทำจริง (Kinesthetic)',
    desc: 'เน้นเกมจับคู่และทดลองปรับค่าด้วยตัวเอง',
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
  const [displayName, setDisplayName] = useState<string>('ผู้เรียน 1st-ep');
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
      setError('ยังไม่พบข้อมูลผู้ใช้จาก LINE กรุณากลับไปหน้าแรกเพื่อลองเชื่อมต่ออีกครั้ง');
      return;
    }
    if (!consentCore) {
      setError('กรุณาติ๊กยินยอมข้อ 1 เพื่อเริ่มใช้งาน');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const cleanName = displayName.trim() || 'ผู้เรียน 1st-ep';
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
        title="ยินดีต้อนรับสู่ 1st-ep"
        subtitle="ตั้งค่าโปรไฟล์และความเป็นส่วนตัวเรียบร้อยแล้ว"
        varkMode={createdProfile.varkMode}
        showBottomNav={false}
      >
        <div className="rounded-3xl border border-brand-line bg-white p-6 shadow-xs space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-brand/15 text-brand flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-ink">
                พร้อมเริ่มภารกิจแรกแล้ว, {createdProfile.displayName}!
              </h1>
              <p className="text-xs text-muted-strong">
                บันทึกการตั้งค่าความเป็นส่วนตัวของคุณเรียบร้อยแล้ว
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-surface border border-line p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-accent-ink">
              <MetaIcon className="w-4 h-4 text-brand" />
              <span>สไตล์ที่เหมาะกับคุณ: {VARK_META[createdProfile.varkMode].title}</span>
            </div>
            <p className="text-xs text-muted-strong leading-relaxed">
              {VARK_META[createdProfile.varkMode].desc} — คุณเปลี่ยนสไตล์การเรียนได้ตลอดเวลาที่หน้าภารกิจหรือในเมนู LINE
            </p>
          </div>

          <div className="rounded-2xl border border-line p-4 space-y-1.5 text-xs text-muted-strong">
            <p className="font-semibold text-ink">สรุปการตั้งค่าความเป็นส่วนตัว:</p>
            <p>• ระบบหลัก & คลังสรุปการเรียน (เก็บสูงสุด 90 วัน): เปิดใช้งาน</p>
            <p>
              • ช่วยจัดบทเรียน 3 นาทีตามหัวข้อที่คุณพิมพ์:{' '}
              {createdProfile.consentAi ? 'ยินยอม (ไม่นำข้อมูลไปฝึก AI)' : 'ใช้บทเรียนที่มีอยู่แล้วแทน'}
            </p>
            <p>
              • สถิติภาพรวมแบบไม่ระบุตัวตน:{' '}
              {createdProfile.consentAnalytics ? 'ยินยอม' : 'ไม่เปิดใช้งาน'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => router.push('/mission')}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-brand hover:bg-brand-strong text-white font-bold text-sm px-4 py-3.5 transition-colors cursor-pointer"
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
      subtitle="ตั้งค่าความเป็นส่วนตัว & เลือกสไตล์ที่ชอบ (15 วินาที)"
      varkMode={previewMode}
      showBottomNav={false}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* 1st-ep Brand Banner */}
        <div className="rounded-2xl overflow-hidden shadow-2xs bg-white border border-line/60">
          <img
            src="/images/banner.png"
            alt="1st-ep — เพื่อนคู่เรียน 3 นาทีใน LINE OA"
            className="w-full h-auto block object-cover"
          />
        </div>

        {/* Display Name */}
        <section className="rounded-2xl border border-line bg-white p-4 space-y-2.5">
          <label
            htmlFor="display-name"
            className="block text-xs font-bold text-ink"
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
            className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-brand"
          />
        </section>

        {/* PDPA Article 19 Separate Consents */}
        <section className="rounded-2xl border border-line bg-white p-4 space-y-3">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-brand-tint text-brand flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-ink">
                ความเป็นส่วนตัวและความปลอดภัยของข้อมูล
              </h2>
              <p className="text-xs text-muted-strong mt-0.5 leading-relaxed">
                คุณเลือกอนุญาตแต่ละข้อได้อย่างอิสระ
              </p>
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <label className="flex items-start gap-3 rounded-xl border border-line bg-surface p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={consentCore}
                onChange={(e) => setConsentCore(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-brand rounded cursor-pointer"
              />
              <div className="text-xs leading-relaxed">
                <span className="font-bold text-ink">
                  1. บันทึกสไตล์และคลังสรุปการเรียน (จำเป็น)
                </span>
                <p className="text-muted-strong mt-0.5">
                  เก็บข้อมูลแบบไม่ระบุตัวตนจริง และซ่อนเบอร์โทร/อีเมลให้อัตโนมัติเพื่อความปลอดภัย
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 rounded-xl border border-line bg-white p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={consentAi}
                onChange={(e) => setConsentAi(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-brand rounded cursor-pointer"
              />
              <div className="text-xs leading-relaxed">
                <span className="font-bold text-ink">
                  2. ช่วยจัดบทเรียน 3 นาทีตามหัวข้อที่คุณพิมพ์ (เลือกได้)
                </span>
                <p className="text-muted-strong mt-0.5">
                  ส่งเฉพาะชื่อหัวข้อที่คุณอยากเรียนเพื่อจัดทำบทเรียนให้ โดยไม่นำข้อมูลไปฝึก AI
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 rounded-xl border border-line bg-white p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={consentAnalytics}
                onChange={(e) => setConsentAnalytics(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-brand rounded cursor-pointer"
              />
              <div className="text-xs leading-relaxed">
                <span className="font-bold text-ink">
                  3. สถิติภาพรวมแบบไม่ระบุตัวตน (เลือกได้)
                </span>
                <p className="text-muted-strong mt-0.5">
                  ช่วยดูว่าบทเรียนไหนเรียนจบง่าย เพื่อนำไปพัฒนาเนื้อหาให้ดีขึ้น
                </p>
              </div>
            </label>
          </div>

          <div className="rounded-xl bg-accent-tint/60 border border-accent-line p-3 space-y-2 text-[11px] text-accent-ink-strong leading-relaxed">
            <div className="flex items-start gap-2">
              <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5 text-accent-icon" />
              <span>
                เก็บข้อมูลแบบไม่ระบุตัวตนจริง สูงสุด 90 วัน ไม่นำข้อมูลไปฝึก AI และคุณลบข้อมูลทั้งหมดได้ทุกเมื่อ
              </span>
            </div>
            <details className="pl-5 text-[11px] text-accent-ink-strong/90">
              <summary className="cursor-pointer font-semibold select-none">
                รายละเอียดเพิ่มเติมด้านความปลอดภัย (PDPA)
              </summary>
              <p className="mt-1 leading-relaxed">
                ขอความยินยอมแยกตามวัตถุประสงค์ตาม PDPA มาตรา 19, จัดเก็บตัวระบุแบบแฮช (userHash),
                ประมวลผลผ่าน Gemini Paid Tier ที่ไม่นำข้อมูลไปฝึกสอนโมเดลสาธารณะ, ซ่อนข้อมูลส่วนบุคคล (PII) อัตโนมัติ
                และลบข้อมูลทั้งหมดได้ทันทีตาม PDPA มาตรา 33
              </p>
            </details>
          </div>
        </section>

        {/* 3-Question VARK Quiz */}
        <section className="rounded-2xl border border-line bg-white p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-ink">
                เลือกสไตล์การเรียนที่ชอบ (3 ข้อ · 15 วินาที)
              </h2>
              <p className="text-[11px] text-muted-strong mt-0.5">
                เปลี่ยนสไตล์ได้ตลอดเวลา ไม่ต้องกังวล
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-2.5 py-1 text-[11px] font-bold text-accent-ink shrink-0">
              <PreviewIcon className="w-3.5 h-3.5 text-brand" />
              <span>{VARK_META[previewMode].title}</span>
            </span>
          </div>

          <div className="space-y-4">
            {VARK_QUESTIONS.map((q) => (
              <div key={q.id} className="space-y-2">
                <p className="text-xs font-bold text-ink">{q.prompt}</p>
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
                            ? 'border-brand bg-brand/10 text-ink font-semibold'
                            : 'border-line bg-surface text-muted-strong hover:border-ink/30'
                        }`}
                      >
                        <span>{opt.label}</span>
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold shrink-0 ${
                            selected
                              ? 'bg-brand text-white'
                              : 'bg-white text-muted border border-line'
                          }`}
                        >
                          {opt.hint}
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
          className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-brand hover:bg-brand-strong disabled:opacity-50 text-white font-bold text-sm px-4 py-3.5 transition-colors shadow-xs cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>
            {submitting
              ? 'กำลังบันทึกโปรไฟล์...'
              : 'บันทึกและเริ่มใช้งาน'}
          </span>
        </button>
      </form>
    </AppShell>
  );
}
