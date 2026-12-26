'use client';

import React from 'react';
import { RefreshCw } from 'lucide-react';
import { PRIMARY_BUTTON } from '@/components/LessonStages';
import { StarArm, StarBody, StarDefs, StarFoot, StarHead } from '@/components/starArt';
import '@/app/lesson.css';

export interface SparkLoadingScreenProps {
  phase?: 'loading' | 'ready' | 'error';
  title?: string;
  statusLine1?: string;
  statusLine2?: string;
  progress?: number;
  errorDetail?: string | null;
  onRetry?: () => void;
}

export function SparkLoadingScreen({
  phase = 'loading',
  title,
  statusLine1,
  statusLine2,
  progress,
  errorDetail,
  onRetry,
}: SparkLoadingScreenProps) {
  const isReady = phase === 'ready';
  const isError = phase === 'error';

  const resolvedTitle =
    title ??
    (isReady
      ? 'พร้อมแล้ว'
      : isError
        ? 'เชื่อมต่อไม่สำเร็จ'
        : 'กำลังเตรียมให้อยู่');

  const resolvedLine1 =
    statusLine1 ??
    (isReady
      ? 'เชื่อมต่อกับ LINE แล้ว'
      : isError
        ? 'ยังเข้าสู่ระบบ LINE ไม่ได้'
        : 'กำลังเชื่อมต่อกับ LINE');

  const resolvedLine2 =
    statusLine2 ??
    (isReady ? 'มาเริ่มกันเลย' : isError ? 'ลองใหม่อีกครั้งนะ' : 'รอสักครู่นะ');

  const clampedProgress = Math.max(
    6,
    Math.min(100, progress ?? (isReady ? 100 : isError ? 25 : 42))
  );

  return (
    <main className="flex min-h-dvh w-full justify-center bg-white text-ink">
      <div className="flex w-full max-w-md flex-col md:border-x md:border-line">
        <div className="flex flex-col items-center rounded-b-[28px] bg-brand px-6 pb-10 pt-[max(3.5rem,env(safe-area-inset-top))]">
          <p className="-rotate-3 text-6xl font-bold leading-none text-white">1st-ep</p>
          <svg viewBox="0 0 120 12" width="168" height="17" className="mt-3 block -rotate-3" aria-hidden="true">
            <path d="M4 9 C 32 3, 78 2, 116 5" fill="none" stroke="var(--color-accent)" strokeWidth="6" strokeLinecap="round" />
          </svg>
        </div>

        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="195 255 360 300"
          className="spark-loading mx-auto mt-10 block h-auto w-56 select-none overflow-visible"
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <style>{`
              /* Walking means loading, so it only runs under .is-walking.
                 Without it (error, reduced motion) the star stands still. */
              #walk-root { transform-origin: 200px 346px; }
              #walk-upper { transform-origin: 200px 268px; }
              #walk-head { transform-origin: 200px 236px; }
              #walk-foot-l { transform-origin: 164px 318px; }
              #walk-foot-r { transform-origin: 236px 318px; }
              #walk-arm-l { transform-origin: 122px 236px; }
              #walk-arm-r { transform-origin: 278px 236px; }
              #walk-shadow { transform-origin: 200px 352px; }

              .is-walking #walk-root { animation: walkBob 0.48s ease-in-out infinite; }
              .is-walking #walk-upper { animation: walkLean 0.96s ease-in-out infinite; }
              .is-walking #walk-head { animation: walkHeadBob 0.48s ease-in-out infinite; }
              .is-walking #walk-foot-l { animation: walkFootL 0.96s ease-in-out infinite; }
              .is-walking #walk-foot-r { animation: walkFootR 0.96s ease-in-out infinite; }
              .is-walking #walk-arm-l { animation: walkArmL 0.96s ease-in-out infinite; }
              .is-walking #walk-arm-r { animation: walkArmR 0.96s ease-in-out infinite; }
              .is-walking #walk-shadow { animation: walkShadow 0.48s ease-in-out infinite; }

              @keyframes walkBob {
                0%, 100% { transform: translateY(0px) scaleY(0.94) scaleX(1.04); }
                50%      { transform: translateY(-14px) scaleY(1.05) scaleX(0.96); }
              }
              @keyframes walkLean {
                0%, 100% { transform: rotate(3deg); }
                50%      { transform: rotate(7deg); }
              }
              @keyframes walkHeadBob {
                0%, 100% { transform: translateY(1px) rotate(1deg); }
                50%      { transform: translateY(-3px) rotate(-2deg); }
              }
              @keyframes walkFootL {
                0%   { transform: translate(0px, 0px) rotate(0deg); }
                25%  { transform: translate(11px, -16px) rotate(-18deg); }
                50%  { transform: translate(13px, 0px) rotate(0deg); }
                75%  { transform: translate(-9px, -2px) rotate(12deg); }
                100% { transform: translate(0px, 0px) rotate(0deg); }
              }
              @keyframes walkFootR {
                0%   { transform: translate(13px, 0px) rotate(0deg); }
                25%  { transform: translate(-9px, -2px) rotate(12deg); }
                50%  { transform: translate(0px, 0px) rotate(0deg); }
                75%  { transform: translate(11px, -16px) rotate(-18deg); }
                100% { transform: translate(13px, 0px) rotate(0deg); }
              }
              @keyframes walkArmL {
                0%, 100% { transform: rotate(-28deg); }
                50%      { transform: rotate(38deg); }
              }
              @keyframes walkArmR {
                0%, 100% { transform: rotate(-38deg); }
                50%      { transform: rotate(28deg); }
              }
              @keyframes walkShadow {
                0%, 100% { transform: scaleX(1.05); opacity: 0.22; }
                50%      { transform: scaleX(0.82); opacity: 0.12; }
              }

              .dust-1,
              .dust-2 {
                transform-box: fill-box;
                transform-origin: center;
                opacity: 0;
              }
              .is-walking .dust-1 { animation: dustPop 0.96s ease-out infinite; }
              .is-walking .dust-2 { animation: dustPop 0.96s ease-out 0.48s infinite; }
              @keyframes dustPop {
                0%   { transform: translate(0px, 0px) scale(0.4); opacity: 0.85; }
                100% { transform: translate(-28px, -18px) scale(1.6); opacity: 0; }
              }

              /* Celebrate: three jumps, then rest with the arms up. Every keyframe set
                 starts and ends on the rest pose. The spark- prefix keeps these names
                 apart from the StarCharacter keyframes in globals.css. */
              #cel-root {
                transform-origin: 200px 346px;
                animation: spark-cel-jump 0.82s ease-in-out 3;
              }
              #cel-head {
                transform-origin: 200px 236px;
                animation: spark-cel-head 0.82s ease-in-out 3;
              }
              #cel-arm-l {
                transform-origin: 122px 236px;
                transform: rotate(84deg) translate(-8px, 8px);
                animation: spark-cel-arm-l 0.82s ease-in-out 3;
              }
              #cel-arm-r {
                transform-origin: 278px 236px;
                transform: rotate(-84deg) translate(8px, 8px);
                animation: spark-cel-arm-r 0.82s ease-in-out 3;
              }
              #cel-shadow {
                transform-origin: 200px 352px;
                animation: spark-cel-shadow 0.82s ease-in-out 3;
              }

              @keyframes spark-cel-jump {
                0%, 100% { transform: translateY(0px) scale(1, 1); }
                12%  { transform: translateY(0px) scale(1.1, 0.9); }
                26%  { transform: translateY(-14px) scale(0.92, 1.1); }
                50%  { transform: translateY(-42px) scale(0.96, 1.05); }
                78%  { transform: translateY(0px) scale(1.12, 0.88); }
              }
              @keyframes spark-cel-head {
                0%, 100% { transform: rotate(0deg); }
                25%      { transform: rotate(-4.5deg); }
                75%      { transform: rotate(4.5deg); }
              }
              @keyframes spark-cel-arm-l {
                0%, 100% { transform: rotate(84deg) translate(-8px, 8px); }
                25%      { transform: rotate(66deg) translate(-8px, 8px); }
                65%      { transform: rotate(96deg) translate(-8px, 8px); }
              }
              @keyframes spark-cel-arm-r {
                0%, 100% { transform: rotate(-84deg) translate(8px, 8px); }
                25%      { transform: rotate(-66deg) translate(8px, 8px); }
                65%      { transform: rotate(-96deg) translate(8px, 8px); }
              }
              @keyframes spark-cel-shadow {
                0%, 100% { transform: scaleX(1); opacity: 0.2; }
                50%      { transform: scaleX(0.6); opacity: 0.08; }
                78%      { transform: scaleX(1.12); opacity: 0.24; }
              }

              /* Confetti pops in once and stays. */
              .fx-burst,
              .fx-burst-delay {
                transform-box: fill-box;
                transform-origin: center;
                animation: spark-burst 0.6s ease-out backwards;
              }
              .fx-burst-delay { animation-delay: 0.2s; }
              @keyframes spark-burst {
                0%   { transform: scale(0.3); opacity: 0; }
                60%  { transform: scale(1.18); opacity: 1; }
                100% { transform: scale(1); opacity: 1; }
              }


              @media (prefers-reduced-motion: reduce) {
                .spark-loading * {
                  animation: none !important;
                  transition: none !important;
                }
              }
            `}</style>

            <StarDefs id="loading" />
          </defs>

          {/* CHARACTER: WALKING (loading), STANDING (error) or CELEBRATING (ready) */}
          {!isReady ? (
            <g
              id="phase-walking"
              className={isError ? undefined : 'is-walking'}
              transform="translate(203, 232) scale(0.86)"
            >
              <ellipse
                id="walk-shadow"
                cx="200"
                cy="352"
                rx="70"
                ry="12"
                fill="#3A00F8"
                opacity="0.2"
              />
              <circle className="dust-1" cx="145" cy="342" r="9" fill="#3A00F8" />
              <circle className="dust-2" cx="162" cy="346" r="7" fill="#3A00F8" />

              <g id="walk-root">
                <g id="walk-foot-l">
                  <StarFoot side="left" />
                </g>
                <g id="walk-foot-r">
                  <StarFoot side="right" />
                </g>
                <g id="walk-upper">
                  <g id="walk-arm-l">
                    <StarArm side="left" />
                  </g>
                  <g id="walk-arm-r">
                    <StarArm side="right" />
                  </g>
                  <StarBody id="loading" />
                  <g id="walk-head">
                    <StarHead id="loading" mood={isError ? 'encourage' : 'idle'} lookX={isError ? 0 : 5} />
                  </g>
                </g>
              </g>
            </g>
          ) : (
            <g id="phase-celebrating" transform="translate(203, 232) scale(0.86)">
              <g id="cel-sparkles">
                <circle className="fx-burst-delay" cx="40" cy="196" r="8" fill="#3A00F8" />
                <circle className="fx-burst" cx="360" cy="192" r="9" fill="#3A00F8" />
                <g transform="rotate(25 120 48)">
                  <rect
                    className="fx-burst"
                    x="114"
                    y="42"
                    width="12"
                    height="12"
                    rx="3"
                    fill="#FFF839"
                    stroke="#3A00F8"
                    strokeWidth="3"
                  />
                </g>
                <g transform="rotate(-22 284 46)">
                  <rect
                    className="fx-burst-delay"
                    x="278"
                    y="40"
                    width="12"
                    height="12"
                    rx="3"
                    fill="#3A00F8"
                  />
                </g>
              </g>

              <ellipse
                id="cel-shadow"
                cx="200"
                cy="352"
                rx="70"
                ry="12"
                fill="#3A00F8"
                opacity="0.2"
              />

              <g id="cel-root">
                <StarFoot side="left" />
                <StarFoot side="right" />
                <g id="cel-arm-l">
                  <StarArm side="left" />
                </g>
                <g id="cel-arm-r">
                  <StarArm side="right" />
                </g>
                <StarBody id="loading" />
                <g id="cel-head">
                  <StarHead id="loading" mood="celebrate" />
                </g>
              </g>
            </g>
          )}

        </svg>

        <div className="mt-6 px-6 text-center">
          <h1 className="text-2xl font-bold leading-[1.35]">{resolvedTitle}</h1>
          <p role="status" className="mt-2 text-[15px] leading-[1.65] text-ink-2">
            {resolvedLine1}
            <br />
            {resolvedLine2}
          </p>
          {!isError && (
            <div aria-hidden="true" className="mx-auto mt-5 h-2.5 w-56 overflow-hidden rounded-full bg-line">
              <div
                className="lesson-bar h-full w-full origin-left bg-brand"
                style={{ transform: `scaleX(${clampedProgress / 100})` }}
              />
            </div>
          )}
        </div>

        {isError && (
          <div className="mt-6 w-full space-y-3 px-6 pb-8">
            {errorDetail && (
              <p className="text-center text-sm leading-relaxed text-ink-2 break-words">
                {errorDetail}
              </p>
            )}
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className={PRIMARY_BUTTON}
              >
                <RefreshCw className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>ลองใหม่</span>
              </button>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
