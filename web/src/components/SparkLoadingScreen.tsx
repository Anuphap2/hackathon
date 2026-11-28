'use client';

import React from 'react';
import { Eye, Loader2, RefreshCw } from 'lucide-react';

export interface SparkLoadingScreenProps {
  phase?: 'loading' | 'ready' | 'error';
  title?: string;
  statusLine1?: string;
  statusLine2?: string;
  stepCurrent?: number;
  stepTotal?: number;
  progress?: number;
  errorDetail?: string | null;
  onRetry?: () => void;
  onLocalPreview?: () => void;
  enteringPreview?: boolean;
}

export function SparkLoadingScreen({
  phase = 'loading',
  title,
  statusLine1,
  statusLine2,
  stepCurrent,
  stepTotal,
  progress,
  errorDetail,
  onRetry,
  onLocalPreview,
  enteringPreview = false,
}: SparkLoadingScreenProps) {
  const isReady = phase === 'ready';
  const isError = phase === 'error';

  const resolvedTitle =
    title ??
    (isReady
      ? 'พร้อมเริ่มต้นแล้ว!'
      : isError
        ? 'เชื่อมต่อไม่สำเร็จ'
        : 'กำลังเตรียมพื้นที่ให้คุณ...');

  const resolvedLine1 =
    statusLine1 ??
    (isReady
      ? 'เชื่อมต่อ LINE เรียบร้อยแล้ว'
      : isError
        ? 'ไม่สามารถโหลด LINE ID ได้ในขณะนี้'
        : 'กำลังเชื่อมต่อ LINE MINI App');

  const resolvedLine2 =
    statusLine2 ??
    (isReady
      ? 'ไปเริ่มก้าวแรกของคุณกันเลย'
      : isError
        ? 'กรุณาลองใหม่อีกครั้ง'
        : 'และตรวจสอบข้อมูลที่จำเป็น');

  const clampedProgress = Math.max(
    6,
    Math.min(100, progress ?? (isReady ? 100 : isError ? 25 : 42))
  );

  return (
    <main className="min-h-dvh w-full bg-[#F9F9F9] flex flex-col items-center justify-center overflow-hidden">
      <div className="w-full max-w-[430px] flex flex-col items-center">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 750 1000"
          className="w-full h-auto max-h-[92dvh] block select-none"
          role="img"
          aria-label="1st-ep Animated Loading Screen"
        >
          <defs>
            <style>{`
              @import url('https://fonts.googleapis.com/css2?family=Nunito:wght@800;900&family=Prompt:wght@500;600;700;800&display=swap');

              .font-th { font-family: 'Prompt', 'Sukhumvit Set', 'Thonburi', sans-serif; }
              .font-en { font-family: 'Nunito', 'Prompt', sans-serif; }

              #walk-root {
                transform-origin: 200px 346px;
                animation: walkBob 0.48s ease-in-out infinite;
              }
              #walk-upper {
                transform-origin: 200px 268px;
                animation: walkLean 0.96s ease-in-out infinite;
              }
              #walk-head {
                transform-origin: 200px 236px;
                animation: walkHeadBob 0.48s ease-in-out infinite;
              }
              #walk-foot-l {
                transform-origin: 164px 318px;
                animation: walkFootL 0.96s ease-in-out infinite;
              }
              #walk-foot-r {
                transform-origin: 236px 318px;
                animation: walkFootR 0.96s ease-in-out infinite;
              }
              #walk-arm-l {
                transform-origin: 132px 236px;
                animation: walkArmL 0.96s ease-in-out infinite;
              }
              #walk-arm-r {
                transform-origin: 268px 236px;
                animation: walkArmR 0.96s ease-in-out infinite;
              }
              #walk-shadow {
                transform-origin: 200px 352px;
                animation: walkShadow 0.48s ease-in-out infinite;
              }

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

              .dust-1 {
                transform-box: fill-box;
                transform-origin: center;
                animation: dustPop 0.96s ease-out infinite;
              }
              .dust-2 {
                transform-box: fill-box;
                transform-origin: center;
                animation: dustPop 0.96s ease-out 0.48s infinite;
              }
              @keyframes dustPop {
                0%   { transform: translate(0px, 0px) scale(0.4); opacity: 0.85; }
                100% { transform: translate(-28px, -18px) scale(1.6); opacity: 0; }
              }

              #cel-root {
                transform-origin: 200px 346px;
                animation: celebrateJump 0.82s cubic-bezier(0.34, 1.4, 0.64, 1) infinite;
              }
              #cel-head {
                transform-origin: 200px 236px;
                animation: celebrateHead 0.82s ease-in-out infinite;
              }
              #cel-arm-l {
                transform-origin: 132px 236px;
                animation: celebrateArmL 0.41s ease-in-out infinite alternate;
              }
              #cel-arm-r {
                transform-origin: 268px 236px;
                animation: celebrateArmR 0.41s ease-in-out infinite alternate;
              }
              #cel-shadow {
                transform-origin: 200px 352px;
                animation: celebrateShadow 0.82s cubic-bezier(0.34, 1.4, 0.64, 1) infinite;
              }

              @keyframes celebrateJump {
                0%   { transform: translateY(0px) scaleX(1.12) scaleY(0.88); }
                20%  { transform: translateY(-10px) scaleX(0.92) scaleY(1.1); }
                48%  { transform: translateY(-42px) scaleX(0.96) scaleY(1.05); }
                76%  { transform: translateY(0px) scaleX(1.14) scaleY(0.86); }
                90%  { transform: translateY(-4px) scaleX(0.98) scaleY(1.02); }
                100% { transform: translateY(0px) scaleX(1.12) scaleY(0.88); }
              }
              @keyframes celebrateHead {
                0%, 100% { transform: rotate(-4.5deg); }
                50%      { transform: rotate(4.5deg); }
              }
              @keyframes celebrateArmL {
                0%   { transform: rotate(102deg); }
                100% { transform: rotate(138deg); }
              }
              @keyframes celebrateArmR {
                0%   { transform: rotate(-102deg); }
                100% { transform: rotate(-138deg); }
              }
              @keyframes celebrateShadow {
                0%, 100% { transform: scaleX(1.08); opacity: 0.22; }
                48%      { transform: scaleX(0.6); opacity: 0.08; }
                76%      { transform: scaleX(1.12); opacity: 0.24; }
              }

              .sparkle-idle {
                transform-box: fill-box;
                transform-origin: center;
                animation: sparkleTwinkle 2.2s ease-in-out infinite;
              }
              .sparkle-idle-delay {
                transform-box: fill-box;
                transform-origin: center;
                animation: sparkleTwinkle 2.2s ease-in-out 0.9s infinite;
              }
              @keyframes sparkleTwinkle {
                0%, 100% { transform: scale(0.85) rotate(0deg); opacity: 0.75; }
                50%      { transform: scale(1.15) rotate(12deg); opacity: 1; }
              }

              .fx-burst {
                transform-box: fill-box;
                transform-origin: center;
                animation: fxBurstAnim 0.82s ease-in-out infinite;
              }
              .fx-burst-delay {
                transform-box: fill-box;
                transform-origin: center;
                animation: fxBurstAnim 0.82s ease-in-out 0.25s infinite;
              }
              @keyframes fxBurstAnim {
                0%, 100% { transform: scale(0.3) rotate(0deg); opacity: 0; }
                45%      { transform: scale(1.18) rotate(18deg); opacity: 1; }
                82%      { transform: scale(0.9) rotate(32deg); opacity: 0.85; }
              }

              .shine-sweep {
                animation: barShineOnce 1.2s ease-in-out infinite;
              }
              @keyframes barShineOnce {
                0%   { opacity: 0; transform: translateX(-180px) skewX(-24deg); }
                30%  { opacity: 0.7; }
                100% { opacity: 0; transform: translateX(520px) skewX(-24deg); }
              }
            `}</style>

            <clipPath id="progress-track-clip">
              <rect x="145" y="766" width="460" height="28" rx="14" />
            </clipPath>

            <linearGradient id="star-yellow" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFF839" />
              <stop offset="82%" stopColor="#FFF839" />
              <stop offset="100%" stopColor="#F2E718" />
            </linearGradient>

            <linearGradient id="overalls-blue" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#3A00F8" />
              <stop offset="80%" stopColor="#3A00F8" />
              <stop offset="100%" stopColor="#2B00BD" />
            </linearGradient>

            <linearGradient id="shine-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
              <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* BACKGROUND */}
          <rect x="0" y="0" width="750" height="1000" fill="#F9F9F9" />
          <path
            d="M 0 0 L 176 0 C 148 48 112 64 68 88 C 34 107 16 144 0 176 Z"
            fill="#FFF839"
          />
          <path
            d="M 750 1000 L 516 1000 C 548 948 598 930 648 906 C 694 884 724 852 750 822 Z"
            fill="#FFF839"
          />

          {/* TOP BRAND LOGO */}
          <g id="brand-logo" transform="translate(375, 148)">
            <g transform="rotate(-5.5)">
              <text
                x="0"
                y="0"
                textAnchor="middle"
                fill="#2A00B8"
                className="font-en"
                fontSize="74"
                fontWeight="900"
                letterSpacing="-1.5"
              >
                1st-ep
              </text>
              <path
                d="M -82 26 Q -5 8 72 16"
                fill="none"
                stroke="#FFF839"
                strokeWidth="11"
                strokeLinecap="round"
              />
            </g>
            <g stroke="#FFF839" strokeWidth="7.5" strokeLinecap="round">
              <line x1="108" y1="-8" x2="128" y2="-4" />
              <line x1="104" y1="6" x2="122" y2="18" />
              <line x1="92" y1="16" x2="100" y2="33" />
            </g>
          </g>

          {/* CENTER STAGE BACKDROP */}
          <g id="stage-backdrop">
            <ellipse cx="268" cy="422" rx="116" ry="86" fill="#EBE5FF" />
            <ellipse cx="468" cy="392" rx="134" ry="112" fill="#EBE5FF" />
            <ellipse cx="372" cy="442" rx="158" ry="82" fill="#EBE5FF" />

            <g stroke="#FFF839" strokeWidth="11" strokeLinecap="round">
              <line x1="256" y1="246" x2="266" y2="278" />
              <line x1="214" y1="268" x2="238" y2="294" />
              <line x1="196" y1="308" x2="228" y2="316" />
            </g>

            <g className="sparkle-idle">
              <path
                d="M 552 344 C 555 358 560 363 574 366 C 560 369 555 374 552 388 C 549 374 544 369 530 366 C 544 363 549 358 552 344 Z"
                fill="#F9F9F9"
                stroke="#3A00F8"
                strokeWidth="4.5"
                strokeLinejoin="round"
              />
            </g>
            <g className="sparkle-idle-delay">
              <path
                d="M 518 402 C 520 411 523 414 532 416 C 523 418 520 421 518 430 C 516 421 513 418 504 416 C 513 414 516 411 518 402 Z"
                fill="#F9F9F9"
                stroke="#3A00F8"
                strokeWidth="4"
                strokeLinejoin="round"
              />
            </g>
          </g>

          {/* CHARACTER: WALKING (loading/error) vs CELEBRATING (ready) */}
          {!isReady ? (
            <g id="phase-walking" transform="translate(203, 232) scale(0.86)">
              <ellipse
                id="walk-shadow"
                cx="200"
                cy="352"
                rx="70"
                ry="12"
                fill="#3A00F8"
                opacity="0.2"
              />
              <circle className="dust-1" cx="145" cy="342" r="9" fill="#3A00F8" opacity="0.18" />
              <circle className="dust-2" cx="162" cy="346" r="7" fill="#3A00F8" opacity="0.16" />

              <g id="walk-root">
                <g id="walk-foot-l">
                  <path
                    d="M 150 315 L 150 330 C 142 332 140 345 154 347 L 176 347 C 186 347 187 334 182 328 L 182 315 Z"
                    fill="#FFF839"
                    stroke="#1A1A1A"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
                <g id="walk-foot-r">
                  <path
                    d="M 218 315 L 218 328 C 213 334 214 347 224 347 L 246 347 C 260 345 258 332 250 330 L 250 315 Z"
                    fill="#FFF839"
                    stroke="#1A1A1A"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>

                <g id="walk-upper">
                  <g id="walk-arm-l">
                    <path
                      d="M 136 226 C 110 226 88 250 92 272 C 95 288 114 290 123 276 C 128 267 132 256 144 252 Z"
                      fill="#FFF839"
                      stroke="#1A1A1A"
                      strokeWidth="6.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                  <g id="walk-arm-r">
                    <path
                      d="M 264 226 C 290 226 312 250 308 272 C 305 288 286 290 277 276 C 272 267 268 256 256 252 Z"
                      fill="#FFF839"
                      stroke="#1A1A1A"
                      strokeWidth="6.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>

                  <rect x="160" y="236" width="80" height="36" rx="14" fill="#FFF839" />

                  <rect
                    x="155"
                    y="242"
                    width="19"
                    height="30"
                    rx="5"
                    fill="#3A00F8"
                    stroke="#1A1A1A"
                    strokeWidth="6"
                    strokeLinejoin="round"
                  />
                  <rect
                    x="226"
                    y="242"
                    width="19"
                    height="30"
                    rx="5"
                    fill="#3A00F8"
                    stroke="#1A1A1A"
                    strokeWidth="6"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M 142 266 L 258 266 C 264 282 262 308 252 320 C 246 326 218 326 210 322 C 205 318 203 313 200 313 C 197 313 195 318 190 322 C 182 326 154 326 148 320 C 138 308 136 282 142 266 Z"
                    fill="url(#overalls-blue)"
                    stroke="#1A1A1A"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle
                    cx="164.5"
                    cy="274"
                    r="5"
                    fill="#FFF839"
                    stroke="#1A1A1A"
                    strokeWidth="3.2"
                  />
                  <circle
                    cx="235.5"
                    cy="274"
                    r="5"
                    fill="#FFF839"
                    stroke="#1A1A1A"
                    strokeWidth="3.2"
                  />
                  <path
                    d="M 181 284 L 219 284 C 219 301 212 308 200 308 C 188 308 181 301 181 284 Z"
                    fill="#2B00BD"
                    stroke="#1A1A1A"
                    strokeWidth="4.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  <g id="walk-head">
                    <path
                      d="M 200 66 C 214 66 229 107 242 130 C 267 135 318 140 324 156 C 330 171 292 200 278 216 C 285 241 298 282 285 292 C 272 302 225 256 200 256 C 175 256 128 302 115 292 C 102 282 115 241 122 216 C 108 200 70 171 76 156 C 82 140 133 135 158 130 C 171 107 186 66 200 66 Z"
                      fill="url(#star-yellow)"
                      stroke="#1A1A1A"
                      strokeWidth="7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M 197 82 C 190 92 183 108 178 119"
                      fill="none"
                      stroke="#F9F9F9"
                      strokeWidth="5.5"
                      strokeLinecap="round"
                      opacity="0.72"
                    />
                    <path
                      d="M 186 184 Q 200 175 214 184"
                      fill="none"
                      stroke="#1A1A1A"
                      strokeWidth="6"
                      strokeLinecap="round"
                    />
                    <circle
                      cx="152"
                      cy="186"
                      r="35.5"
                      fill="#F9F9F9"
                      stroke="#1A1A1A"
                      strokeWidth="6"
                    />
                    <circle
                      cx="248"
                      cy="186"
                      r="35.5"
                      fill="#F9F9F9"
                      stroke="#1A1A1A"
                      strokeWidth="6"
                    />
                    <ellipse cx="163" cy="187" rx="16.5" ry="19.5" fill="#1A1A1A" />
                    <circle cx="157" cy="178" r="6" fill="#F9F9F9" />
                    <circle cx="169" cy="194" r="2.8" fill="#F9F9F9" />
                    <ellipse cx="248" cy="187" rx="16.5" ry="19.5" fill="#1A1A1A" />
                    <circle cx="242" cy="178" r="6" fill="#F9F9F9" />
                    <circle cx="254" cy="194" r="2.8" fill="#F9F9F9" />
                    <ellipse cx="122" cy="224" rx="10" ry="5.5" fill="#FF9E66" opacity="0.6" />
                    <ellipse cx="278" cy="224" rx="10" ry="5.5" fill="#FF9E66" opacity="0.6" />
                    <path
                      d="M 188 203 Q 200 203 212 203 C 212 216 206 221 200 221 C 194 221 188 216 188 203 Z"
                      fill="#1A1A1A"
                      stroke="#1A1A1A"
                      strokeWidth="3.5"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M 193 214 Q 200 211 207 214 Q 200 220 193 214 Z"
                      fill="#FF6B8B"
                    />
                  </g>
                </g>
              </g>
            </g>
          ) : (
            <g id="phase-celebrating" transform="translate(203, 232) scale(0.86)">
              <g id="cel-sparkles">
                <path
                  className="fx-burst"
                  d="M 68 92 L 75 74 L 82 92 L 100 99 L 82 106 L 75 124 L 68 106 L 50 99 Z"
                  fill="#3A00F8"
                />
                <path
                  className="fx-burst-delay"
                  d="M 322 80 L 328 64 L 334 80 L 350 86 L 334 92 L 328 108 L 322 92 L 306 86 Z"
                  fill="#FFF839"
                  stroke="#1A1A1A"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <circle className="fx-burst-delay" cx="52" cy="182" r="8" fill="#3A00F8" />
                <circle className="fx-burst" cx="350" cy="176" r="9" fill="#3A00F8" />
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
                  transform="rotate(25 120 48)"
                />
                <rect
                  className="fx-burst-delay"
                  x="278"
                  y="40"
                  width="12"
                  height="12"
                  rx="3"
                  fill="#3A00F8"
                  transform="rotate(-22 284 46)"
                />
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
                <path
                  d="M 150 315 L 150 330 C 142 332 140 345 154 347 L 176 347 C 186 347 187 334 182 328 L 182 315 Z"
                  fill="#FFF839"
                  stroke="#1A1A1A"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M 218 315 L 218 328 C 213 334 214 347 224 347 L 246 347 C 260 345 258 332 250 330 L 250 315 Z"
                  fill="#FFF839"
                  stroke="#1A1A1A"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <g id="cel-arm-l">
                  <path
                    d="M 136 226 C 110 226 88 250 92 272 C 95 288 114 290 123 276 C 128 267 132 256 144 252 Z"
                    fill="#FFF839"
                    stroke="#1A1A1A"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
                <g id="cel-arm-r">
                  <path
                    d="M 264 226 C 290 226 312 250 308 272 C 305 288 286 290 277 276 C 272 267 268 256 256 252 Z"
                    fill="#FFF839"
                    stroke="#1A1A1A"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
                <rect x="160" y="236" width="80" height="36" rx="14" fill="#FFF839" />
                <rect
                  x="155"
                  y="242"
                  width="19"
                  height="30"
                  rx="5"
                  fill="#3A00F8"
                  stroke="#1A1A1A"
                  strokeWidth="6"
                  strokeLinejoin="round"
                />
                <rect
                  x="226"
                  y="242"
                  width="19"
                  height="30"
                  rx="5"
                  fill="#3A00F8"
                  stroke="#1A1A1A"
                  strokeWidth="6"
                  strokeLinejoin="round"
                />
                <path
                  d="M 142 266 L 258 266 C 264 282 262 308 252 320 C 246 326 218 326 210 322 C 205 318 203 313 200 313 C 197 313 195 318 190 322 C 182 326 154 326 148 320 C 138 308 136 282 142 266 Z"
                  fill="url(#overalls-blue)"
                  stroke="#1A1A1A"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle
                  cx="164.5"
                  cy="274"
                  r="5"
                  fill="#FFF839"
                  stroke="#1A1A1A"
                  strokeWidth="3.2"
                />
                <circle
                  cx="235.5"
                  cy="274"
                  r="5"
                  fill="#FFF839"
                  stroke="#1A1A1A"
                  strokeWidth="3.2"
                />
                <path
                  d="M 181 284 L 219 284 C 219 301 212 308 200 308 C 188 308 181 301 181 284 Z"
                  fill="#2B00BD"
                  stroke="#1A1A1A"
                  strokeWidth="4.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                <g id="cel-head">
                  <path
                    d="M 200 66 C 214 66 229 107 242 130 C 267 135 318 140 324 156 C 330 171 292 200 278 216 C 285 241 298 282 285 292 C 272 302 225 256 200 256 C 175 256 128 302 115 292 C 102 282 115 241 122 216 C 108 200 70 171 76 156 C 82 140 133 135 158 130 C 171 107 186 66 200 66 Z"
                    fill="url(#star-yellow)"
                    stroke="#1A1A1A"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M 197 82 C 190 92 183 108 178 119"
                    fill="none"
                    stroke="#F9F9F9"
                    strokeWidth="5.5"
                    strokeLinecap="round"
                    opacity="0.72"
                  />
                  <path
                    d="M 186 184 Q 200 175 214 184"
                    fill="none"
                    stroke="#1A1A1A"
                    strokeWidth="6"
                    strokeLinecap="round"
                  />
                  <circle
                    cx="152"
                    cy="186"
                    r="35.5"
                    fill="#F9F9F9"
                    stroke="#1A1A1A"
                    strokeWidth="6"
                  />
                  <circle
                    cx="248"
                    cy="186"
                    r="35.5"
                    fill="#F9F9F9"
                    stroke="#1A1A1A"
                    strokeWidth="6"
                  />
                  <path
                    d="M 134 193 Q 152 167 170 193"
                    fill="none"
                    stroke="#1A1A1A"
                    strokeWidth="7.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 230 193 Q 248 167 266 193"
                    fill="none"
                    stroke="#1A1A1A"
                    strokeWidth="7.5"
                    strokeLinecap="round"
                  />
                  <ellipse cx="122" cy="224" rx="11.5" ry="6.5" fill="#FF8E53" opacity="0.72" />
                  <ellipse cx="278" cy="224" rx="11.5" ry="6.5" fill="#FF8E53" opacity="0.72" />
                  <path
                    d="M 184 201 Q 200 201 216 201 C 216 220 208 227 200 227 C 192 227 184 220 184 201 Z"
                    fill="#1A1A1A"
                    stroke="#1A1A1A"
                    strokeWidth="3.5"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M 191 217 Q 200 212 209 217 Q 200 225 191 217 Z"
                    fill="#FF6B8B"
                  />
                </g>
              </g>
            </g>
          )}

          {/* DYNAMIC STATUS TEXTS */}
          <g id="status-texts">
            <text
              x="375"
              y="624"
              textAnchor="middle"
              fill={isReady ? '#3A00F8' : '#2A00B8'}
              className="font-th"
              fontSize="44"
              fontWeight="800"
            >
              {resolvedTitle}
            </text>
            <text
              x="375"
              y="676"
              textAnchor="middle"
              fill="#2E2A42"
              className="font-th"
              fontSize="25"
              fontWeight="600"
            >
              {resolvedLine1}
            </text>
            <text
              x="375"
              y="712"
              textAnchor="middle"
              fill="#5A5575"
              className="font-th"
              fontSize="23"
              fontWeight="500"
            >
              {resolvedLine2}
            </text>
          </g>

          {/* PROGRESS BAR */}
          <g id="progress-bar-group">
            <rect x="145" y="766" width="460" height="28" rx="14" fill="#DCD6FA" />
            <g clipPath="url(#progress-track-clip)">
              <rect
                x="145"
                y="766"
                width="460"
                height="28"
                rx="14"
                fill="#3A00F8"
                style={{
                  transformOrigin: '145px 780px',
                  transform: `scaleX(${clampedProgress / 100})`,
                  transition: 'transform 450ms cubic-bezier(0.4, 0, 0.2, 1)',
                }}
              />
              {isReady && (
                <rect
                  className="shine-sweep"
                  x="145"
                  y="766"
                  width="140"
                  height="28"
                  fill="url(#shine-grad)"
                />
              )}
            </g>
            {typeof stepCurrent === 'number' && typeof stepTotal === 'number' && stepTotal > 0 && (
              <g id="step-counter-badge">
                <rect x="305" y="814" width="140" height="44" rx="22" fill="#EBE5FF" />
                <text
                  x="375"
                  y="844"
                  textAnchor="middle"
                  fill="#3A00F8"
                  className="font-en"
                  fontSize="24"
                  fontWeight="900"
                >
                  {`${Math.min(stepCurrent, stepTotal)} / ${stepTotal}`}
                </text>
              </g>
            )}
          </g>
        </svg>

        {isError && (
          <div className="w-full px-8 -mt-14 pb-8 space-y-2.5 z-10">
            {errorDetail && (
              <p className="text-center text-xs text-[#5A5575] break-words">
                {errorDetail}
              </p>
            )}
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#3A00F8] hover:bg-[#2900CC] text-white text-xs font-bold px-4 py-2.5 shadow-xs transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>ลองเชื่อมต่ออีกครั้ง</span>
              </button>
            )}
            {onLocalPreview && (
              <button
                type="button"
                disabled={enteringPreview}
                onClick={onLocalPreview}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-[#D3CFF4] bg-white hover:bg-[#F0EFFB] text-[#3A00F8] text-xs font-semibold px-4 py-2.5 transition-colors cursor-pointer"
              >
                {enteringPreview ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Eye className="w-3.5 h-3.5" />
                )}
                <span>เปิดดูแบบ Local Preview</span>
              </button>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
