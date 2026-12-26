'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, BookOpen, Eye, Headphones, Loader2, Wrench } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import {
  DISABLED_BUTTON,
  LESSON_CARD,
  PRIMARY_BUTTON,
} from '@/components/LessonStages';
import { StarCharacter } from '@/components/StarCharacter';
import type { UserProfile, VarkMode } from '@/lib/api';
import { submitOnboarding } from '@/lib/api';
import { initLiff, setStoredDisplayName } from '@/lib/liff-client';
import '@/app/lesson.css';

interface QuizQuestion {
  id: string;
  prompt: string;
  options: { mode: VarkMode; label: string }[];
}

const VARK_QUESTIONS: QuizQuestion[] = [
  {
    id: 'q1',
    prompt: 'อยากเข้าใจเรื่องใหม่ใน 3 นาที ชอบเริ่มจากอะไร',
    options: [
      { mode: 'V', label: 'ดูแผนภาพหรือกราฟให้เห็นภาพ' },
      { mode: 'A', label: 'ฟังสรุปเหมือนมีคนเล่าให้ฟัง' },
      { mode: 'R', label: 'อ่านสรุปสั้น ๆ พร้อมตัวอย่าง' },
      { mode: 'K', label: 'ลองกดเล่นหรือลงมือทำเลย' },
    ],
  },
  {
    id: 'q2',
    prompt: 'ถ้าต้องจำขั้นตอนให้ไม่ลืม ถนัดแบบไหน',
    options: [
      { mode: 'V', label: 'วาดเป็นภาพ สี หรือแผนผัง' },
      { mode: 'A', label: 'พูดทวนหรือเล่าให้เพื่อนฟัง' },
      { mode: 'R', label: 'เขียนสรุปด้วยคำของตัวเอง' },
      { mode: 'K', label: 'ทำแบบฝึกหัดทีละขั้น' },
    ],
  },
  {
    id: 'q3',
    prompt: 'เรียนจบแล้ว อยากให้น้องดาวช่วยอะไร',
    options: [
      { mode: 'V', label: 'ทำการ์ดสรุปภาพให้เก็บไว้' },
      { mode: 'A', label: 'คุยให้กำลังใจแบบเป็นกันเอง' },
      { mode: 'R', label: 'ช่วยดูสรุปที่เขียน' },
      { mode: 'K', label: 'ให้ลองทำดูว่าใช้เป็นจริงไหม' },
    ],
  },
];

/** Three questions, then the name and consent screen. */
const TOTAL_STEPS = VARK_QUESTIONS.length + 1;

const VARK_META: Record<
  VarkMode,
  {
    title: string;
    desc: string;
    icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  }
> = {
  V: { title: 'สายดูภาพ', desc: 'บทเรียนจะเน้นแผนภาพและการเปรียบเทียบให้เห็นภาพ', icon: Eye },
  A: { title: 'สายฟังเล่า', desc: 'บทเรียนจะเน้นการฟังสรุปสั้น ๆ เหมือนเพื่อนเล่าให้ฟัง', icon: Headphones },
  R: { title: 'สายอ่านสรุป', desc: 'บทเรียนจะเน้นสรุปสั้น ๆ อ่านจบไว เข้าใจง่าย', icon: BookOpen },
  K: { title: 'สายลองทำจริง', desc: 'บทเรียนจะเน้นเกมและการลงมือลองเอง', icon: Wrench },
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
  const allConsented = consentCore && consentAi && consentAnalytics;
  const setAllConsents = (checked: boolean) => {
    setConsentCore(checked);
    setConsentAi(checked);
    setConsentAnalytics(checked);
    setError(null);
  };
  const [answers, setAnswers] = useState<Record<string, VarkMode>>({});
  const [step, setStep] = useState(0);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const moveFocus = useRef(false);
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

  // Screen readers and keyboards follow each new screen.
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    headingRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [step, createdProfile]);

  const goTo = (next: number) => {
    moveFocus.current = true;
    setError(null);
    setStep(next);
  };

  const recommendedMode = computeRecommendedVark(answers);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userHash) {
      setError('ยังเชื่อมกับ LINE ไม่ได้ ลองกลับไปหน้าแรกแล้วเปิดใหม่อีกครั้ง');
      return;
    }
    if (!consentCore) {
      setError('ต้องยินยอมข้อแรกก่อน ถึงจะเก็บความคืบหน้าให้ได้');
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
        varkMode: recommendedMode,
        consentCore,
        consentAi,
        consentAnalytics,
        dailyMinutes: 3,
      });
      moveFocus.current = true;
      setCreatedProfile(profile);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'ยังบันทึกไม่ได้ ลองอีกครั้งนะ'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (createdProfile) {
    const meta = VARK_META[createdProfile.varkMode];
    const MetaIcon = meta.icon;
    return (
      <AppShell title="พร้อมเรียนแล้ว" varkMode={createdProfile.varkMode} showBottomNav={false}>
        <div className="lesson-pass space-y-5">
          <StarCharacter mood="celebrate" size="lg" speech={`ยินดีที่ได้รู้จักนะ ${createdProfile.displayName}`} />
          <section className={LESSON_CARD}>
            <p className="text-[13px] font-semibold text-muted-strong">วิธีเรียนที่น่าจะเหมาะกับคุณ</p>
            <h2
              ref={headingRef}
              tabIndex={-1}
              className="mt-1 flex items-center gap-2 text-xl font-bold leading-[1.35] text-ink outline-none"
            >
              <MetaIcon className="h-6 w-6 shrink-0 text-brand" aria-hidden={true} />
              {meta.title}
            </h2>
            <p className="mt-2 text-[15px] leading-[1.65] text-ink-2">{meta.desc}</p>
            <p className="mt-2 text-[13px] leading-relaxed text-muted-strong">
              เปลี่ยนได้ตลอดในหน้าเลือกเรื่อง
            </p>
          </section>
          <button type="button" onClick={() => router.push('/mission')} className={PRIMARY_BUTTON}>
            <span>เลือกเรื่องแรก</span>
            <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </AppShell>
    );
  }

  const question = VARK_QUESTIONS[step];

  return (
    <AppShell
      title={question ? 'มาหาวิธีเรียนที่เหมาะกับคุณ' : 'อีกนิดเดียวก็เริ่มได้แล้ว'}
      varkMode={answers.q1 ? recommendedMode : undefined}
      showBottomNav={false}
    >
      <div className="space-y-5">
        <div className="flex min-h-[44px] items-center gap-3">
          {step > 0 && (
            <button
              type="button"
              onClick={() => goTo(step - 1)}
              aria-label="ย้อนกลับ"
              className="pressable -ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-brand cursor-pointer"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
          <div aria-hidden="true" className="h-2 flex-1 overflow-hidden rounded-full bg-line">
            <div
              className="lesson-bar h-full w-full origin-left rounded-full bg-brand"
              style={{ transform: `scaleX(${(step + 1) / TOTAL_STEPS})` }}
            />
          </div>
          <span className="text-[13px] font-semibold tabular-nums text-muted-strong">
            <span className="sr-only">ขั้นที่ </span>
            {step + 1}/{TOTAL_STEPS}
          </span>
        </div>

        {question ? (
          <section key={question.id} aria-labelledby="question" className="lesson-stage space-y-4">
            {step === 0 && (
              <StarCharacter size="md" speech="สวัสดี เราชื่อน้องดาว ขอถาม 3 ข้อสั้น ๆ ก่อนนะ" />
            )}
            <h2
              id="question"
              ref={headingRef}
              tabIndex={-1}
              className="text-xl font-bold leading-[1.45] text-ink text-balance outline-none"
            >
              {question.prompt}
            </h2>
            <div className="space-y-2.5">
              {question.options.map((opt) => {
                const selected = answers[question.id] === opt.mode;
                const Icon = VARK_META[opt.mode].icon;
                return (
                  <button
                    key={opt.mode}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setAnswers((prev) => ({ ...prev, [question.id]: opt.mode }));
                      goTo(step + 1);
                    }}
                    className={`pressable flex min-h-[64px] w-full items-center gap-3 rounded-[20px] border-2 bg-white px-4 py-3 text-left cursor-pointer ${
                      selected ? 'border-brand' : 'border-line hover:border-brand-soft-line'
                    }`}
                  >
                    <Icon className="h-6 w-6 shrink-0 text-brand" aria-hidden={true} />
                    <span className="text-base font-semibold leading-[1.5] text-ink">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : (
          <form onSubmit={handleSubmit} className="lesson-stage space-y-5">
            <h2 ref={headingRef} tabIndex={-1} className="sr-only">
              ชื่อและความเป็นส่วนตัว
            </h2>
            <div>
              <label htmlFor="display-name" className="block text-base font-semibold text-ink">
                อยากให้น้องดาวเรียกว่าอะไร
              </label>
              <input
                id="display-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={40}
                placeholder="เช่น ต้นกล้า"
                className="mt-2 min-h-[52px] w-full rounded-[14px] border-2 border-line bg-white px-4 text-base text-ink placeholder:text-muted focus:border-brand focus:outline-none focus:ring-[3px] focus:ring-brand-tint"
              />
            </div>

            <div role="group" aria-labelledby="consent-title">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <h3 id="consent-title" className="text-base font-semibold text-ink">
                  ข้อมูลของคุณ เลือกได้ทีละข้อ
                </h3>
                <button
                  type="button"
                  onClick={() => setAllConsents(!allConsented)}
                  className="pressable min-h-[44px] rounded-[14px] border-[1.5px] border-brand-soft-line bg-white px-3 text-[15px] font-semibold text-brand hover:bg-brand-tint"
                >
                  {allConsented ? 'ยกเลิกทั้งหมด' : 'ยอมรับทั้งหมด'}
                </button>
              </div>
              <div className="divide-y divide-line border-y border-line">
                <ConsentRow
                  checked={consentCore}
                  onChange={(checked) => {
                    setConsentCore(checked);
                    setError(null);
                  }}
                  title="เก็บความคืบหน้าและสรุปของฉัน"
                  tag="จำเป็น"
                  detail={
                    <>
                      เก็บไม่เกิน 90 วัน ซ่อนเบอร์โทรและอีเมลให้ก่อนบันทึก{' '}
                      <span className="whitespace-nowrap">ลบเองได้ทุกเมื่อ</span>
                    </>
                  }
                />
                <ConsentRow
                  checked={consentAi}
                  onChange={setConsentAi}
                  title="ให้ AI ช่วยทำบทเรียนและอ่านสรุป"
                  detail={
                    <>
                      ส่งหัวข้อที่เลือกและสรุปที่ซ่อนข้อมูลส่วนตัวแล้วไปให้ AI{' '}
                      <span className="whitespace-nowrap">ถ้าไม่เลือก</span> จะใช้บทเรียนที่เตรียมไว้แทน
                    </>
                  }
                />
                <ConsentRow
                  checked={consentAnalytics}
                  onChange={setConsentAnalytics}
                  title="เก็บสถิติแบบไม่ระบุตัวตน"
                  detail="ใช้ดูว่าบทเรียนไหนเรียนจบง่าย จะได้ปรับให้ดีขึ้น"
                />
              </div>
            </div>

            <details className="text-[13px] leading-relaxed text-muted-strong">
              <summary className="flex min-h-[44px] cursor-pointer select-none items-center font-semibold text-brand">
                รายละเอียดเรื่องข้อมูลส่วนบุคคล (PDPA)
              </summary>
              <p>
                เราขอความยินยอมแยกตามวัตถุประสงค์ตาม PDPA มาตรา 19 และเก็บรหัสแทนตัวตนจาก LINE
                ข้อความที่ส่งให้ AI ผ่านผู้ให้บริการภายนอก (OpenRouter และ Google Gemini)
                ส่วนเสียงอ่านบทเรียนใช้บริการของ Microsoft และ Google
                คุณลบข้อมูลทั้งหมดได้ทันทีในหน้าคลังผลงานตามมาตรา 33
              </p>
            </details>

            {error && (
              <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-[13px] leading-relaxed text-rose-700">
                {error}
              </p>
            )}

            <button type="submit" disabled={submitting} className={submitting ? DISABLED_BUTTON : PRIMARY_BUTTON}>
              {submitting && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
              <span>{submitting ? 'กำลังบันทึก' : 'เริ่มใช้งาน'}</span>
            </button>
          </form>
        )}
      </div>
    </AppShell>
  );
}

interface ConsentRowProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  title: string;
  detail: React.ReactNode;
  tag?: string;
}

function ConsentRow({ checked, onChange, title, detail, tag }: ConsentRowProps) {
  return (
    <label className="check-row flex items-start gap-3 py-4">
      <span className="relative h-[26px] w-[26px] shrink-0">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="check-box block h-full w-full"
        />
        <svg viewBox="0 0 26 26" className="check-mark pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
          <path d="M 7.5 13.5 L 11.5 17.5 L 18.8 9" pathLength="1" />
        </svg>
      </span>
      <span className="min-w-0">
        <span className="block text-base font-semibold leading-[1.6] text-ink">
          <span className={checked ? 'marker' : undefined}>{title}</span>
          {tag && ' '}
          {tag && <span className="ml-2 whitespace-nowrap text-[13px] text-brand">{tag}</span>}
        </span>
        <span className="mt-0.5 block text-[13px] leading-relaxed text-muted-strong text-pretty">{detail}</span>
      </span>
    </label>
  );
}
