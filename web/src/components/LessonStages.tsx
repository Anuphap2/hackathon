'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, ChevronDown, Loader2 } from 'lucide-react';

export type LessonStage = 'learn' | 'play' | 'recap';

const BUTTON_BASE =
  'inline-flex w-full min-h-[52px] items-center justify-center gap-2 rounded-[14px] px-6 py-2 text-base font-bold text-center';

export const PRIMARY_BUTTON = `pressable ${BUTTON_BASE} bg-accent text-ink border-[1.5px] border-accent-line hover:bg-accent-line cursor-pointer`;
export const SECONDARY_BUTTON = `pressable ${BUTTON_BASE} bg-white text-brand border-[1.5px] border-brand-soft-line hover:bg-brand-tint cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed`;
export const DISABLED_BUTTON = `${BUTTON_BASE} bg-surface text-muted-strong border-2 border-dashed border-line-strong cursor-not-allowed`;
export const TEXT_BUTTON =
  'pressable inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[14px] px-3 min-w-11 text-[15px] font-semibold text-brand cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
export const LESSON_CARD = 'rounded-[20px] border border-line bg-white p-4';

const STAGES: Array<{ id: LessonStage; label: string }> = [
  { id: 'learn', label: 'เรียน' },
  { id: 'play', label: 'เล่น' },
  { id: 'recap', label: 'สรุป' },
];

interface LessonStepperProps {
  current: LessonStage;
  /** All three stages are finished. */
  complete?: boolean;
  /** Stages the learner can go to from here. */
  onSelect?: Partial<Record<LessonStage, () => void>>;
  hrefs?: Partial<Record<LessonStage, string>>;
}

export function LessonStepper({ current, complete = false, onSelect, hrefs }: LessonStepperProps) {
  const currentIdx = STAGES.findIndex((stage) => stage.id === current);

  return (
    <nav aria-label="ขั้นตอนของบทเรียน">
      <ol className="flex items-center">
        {STAGES.map((stage, idx) => {
          const isCurrent = idx === currentIdx;
          const isDone = complete || idx < currentIdx;
          const content = (
            <>
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold ${
                  isDone
                    ? 'bg-brand-tint text-brand-strong'
                    : isCurrent
                      ? 'bg-brand text-white'
                      : 'border border-line-strong bg-white text-muted-strong'
                }`}
              >
                {isDone ? <Check className="h-4 w-4" aria-hidden="true" /> : idx + 1}
              </span>
              <span
                className={`text-[13px] ${
                  isCurrent ? 'font-bold text-ink' : 'font-semibold text-muted-strong'
                }`}
              >
                {stage.label}
                {isDone && <span className="sr-only"> เสร็จแล้ว</span>}
              </span>
            </>
          );
          const className = 'flex min-h-[44px] items-center gap-2 rounded-full pr-1';
          const select = isCurrent ? undefined : onSelect?.[stage.id];
          const href = isCurrent ? undefined : hrefs?.[stage.id];

          return (
            <li key={stage.id} className={`flex items-center ${idx > 0 ? 'flex-1' : ''}`}>
              {idx > 0 && (
                <span
                  aria-hidden="true"
                  className={`mx-2 h-0.5 flex-1 rounded-full ${
                    complete || idx <= currentIdx ? 'bg-brand' : 'bg-line'
                  }`}
                />
              )}
              {select ? (
                <button type="button" onClick={select} className={`pressable cursor-pointer ${className}`}>
                  {content}
                </button>
              ) : href ? (
                <Link href={href} className={`pressable ${className}`}>
                  {content}
                </Link>
              ) : (
                <span aria-current={isCurrent ? 'step' : undefined} className={className}>
                  {content}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

interface LessonFlowProps {
  learnTitle: string;
  /** One or two short lines under the title. */
  learnIntro?: React.ReactNode;
  learn: React.ReactNode;
  /** `active` is false while the learner is back on the lesson. */
  renderPlay: (active: boolean) => React.ReactNode;
}

/** Stages 1 and 2. Both stay mounted, so going back to the lesson keeps the game as it was. */
export function LessonFlow({ learnTitle, learnIntro, learn, renderPlay }: LessonFlowProps) {
  const [stage, setStage] = useState<'learn' | 'play'>('learn');
  const [playOpened, setPlayOpened] = useState(false);
  const learnRef = useRef<HTMLElement | null>(null);
  const learnHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const playHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const moveFocus = useRef(false);

  // The summary page links back to the game with #play.
  useEffect(() => {
    if (window.location.hash === '#play') {
      setPlayOpened(true);
      setStage('play');
    }
  }, []);

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    const heading = stage === 'learn' ? learnHeadingRef.current : playHeadingRef.current;
    heading?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [stage]);

  const goTo = (next: 'learn' | 'play') => {
    if (next === stage) return;
    if (next === 'play') {
      learnRef.current?.querySelectorAll('audio').forEach((audio) => audio.pause());
      setPlayOpened(true);
    }
    moveFocus.current = true;
    setStage(next);
  };

  return (
    <div className="space-y-4">
      <LessonStepper
        current={stage}
        onSelect={{ learn: () => goTo('learn'), play: () => goTo('play') }}
      />

      <section ref={learnRef} hidden={stage !== 'learn'} aria-labelledby="lesson-learn-title" className="lesson-stage space-y-7">
        <div className="space-y-1.5">
          <h2
            id="lesson-learn-title"
            ref={learnHeadingRef}
            tabIndex={-1}
            className="text-xl font-bold leading-[1.35] text-ink outline-none"
          >
            {learnTitle}
          </h2>
          {learnIntro}
        </div>
        {learn}
        <button type="button" data-sfx="none" onClick={() => goTo('play')} className={PRIMARY_BUTTON}>
          <span>{playOpened ? 'กลับไปเล่นต่อ' : 'ไปเล่นเกมทวน'}</span>
          <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
        </button>
      </section>

      {playOpened && (
        <section hidden={stage !== 'play'} aria-labelledby="lesson-play-title" className="lesson-stage">
          {/* On screen the stepper and น้องดาว already say this. */}
          <h2 id="lesson-play-title" ref={playHeadingRef} tabIndex={-1} className="sr-only">
            เล่นเกมทวนสิ่งที่เรียน
          </h2>
          {renderPlay(stage === 'play')}
        </section>
      )}
    </div>
  );
}

export function RoadmapStepLine({ step, topicTitle }: {
  step?: number;
  topicTitle?: string;
}) {
  if (step === undefined) return null;
  return (
    <p className="text-[13px] leading-normal text-muted-strong">
      <span className="font-bold text-brand-strong">ด่าน {step}</span>
      {topicTitle && ` ของเรื่อง ${topicTitle}`}
    </p>
  );
}

/** What the lesson is about, under its title. */
export function LessonIntro({ step, topicTitle, subtitle }: {
  step?: number;
  topicTitle?: string;
  subtitle?: string;
}) {
  return (
    <>
      <RoadmapStepLine step={step} topicTitle={topicTitle} />
      {subtitle && <p className="text-[15px] leading-[1.65] text-ink-2">{subtitle}</p>}
    </>
  );
}

/** Optional extras at the end of a lesson: one quiet list of `Disclosure` rows. */
export function LessonExtras({ children }: { children: React.ReactNode }) {
  return <div className="divide-y divide-line border-y border-line">{children}</div>;
}

export function Disclosure({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details
      className="group"
      onToggle={(e) => {
        // Closing the row hides its player, so its sound stops too.
        if (e.currentTarget.open) return;
        e.currentTarget.querySelectorAll('audio').forEach((audio) => audio.pause());
      }}
    >
      <summary className="pressable flex min-h-[52px] cursor-pointer list-none items-center gap-2 py-2 text-[15px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">{title}</span>
        <ChevronDown className="lesson-chevron h-5 w-5 shrink-0 text-muted-strong group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="pb-5 pt-1">{children}</div>
    </details>
  );
}

/** Lesson text often starts with its own "1."; the list already shows the number. */
export function withoutLeadingNumber(text: string): string {
  return text.replace(/^\s*\d{1,2}[.)]\s+/, '');
}

export function NumberedPoints({ points }: { points: Array<{ label?: string; text: string }> }) {
  return (
    <ol className="space-y-4">
      {points.map((point, idx) => (
        <li key={idx} className="flex items-start gap-3">
          <span aria-hidden="true" className="w-4 shrink-0 text-[15px] font-bold leading-[1.65] text-brand">
            {idx + 1}
          </span>
          <div className="min-w-0">
            {point.label && <p className="text-[13px] font-semibold text-muted-strong">{point.label}</p>}
            <p className="text-[15px] leading-[1.65] text-ink">{withoutLeadingNumber(point.text)}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function LessonLoadFailed({ loading, onLoadSample, sampleTopic }: {
  loading: boolean;
  onLoadSample: () => void;
  sampleTopic: string;
}) {
  return (
    <div className="space-y-4 pt-6 text-center">
      <div>
        <h2 className="text-xl font-bold leading-[1.35] text-ink">ยังเปิดบทเรียนนี้ไม่ได้</h2>
        <p className="mt-2 text-[15px] leading-[1.65] text-muted-strong">
          ลองเปิดบทเรียนตัวอย่างเรื่อง{sampleTopic} หรือกลับไปเลือกหัวข้อใหม่
        </p>
      </div>
      <button type="button" onClick={onLoadSample} disabled={loading} className={loading ? DISABLED_BUTTON : PRIMARY_BUTTON}>
        {loading && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
        <span>{loading ? 'กำลังเปิดบทเรียน' : 'เปิดบทเรียนตัวอย่าง'}</span>
      </button>
      <Link href="/mission" className={SECONDARY_BUTTON}>
        เลือกหัวข้อใหม่
      </Link>
    </div>
  );
}
