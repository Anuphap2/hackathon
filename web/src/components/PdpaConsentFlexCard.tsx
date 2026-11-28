'use client';

import React from 'react';

interface PdpaConsentFlexCardProps {
  onAccept: () => void;
  onViewPolicy: () => void;
}

export function PdpaConsentFlexCard({
  onAccept,
  onViewPolicy,
}: PdpaConsentFlexCardProps) {
  return (
    <div className="w-full rounded-[22px] overflow-hidden shadow-md bg-[#F4F5FB]">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="80 0 808 1040"
        className="w-full h-auto block select-none"
        role="img"
        aria-label="1st-ep SparkStep PDPA Consent Flex Message"
      >
        <defs>
          <style>{`
            @import url('https://fonts.googleapis.com/css2?family=Prompt:wght@500;600;700;800&family=Nunito:wght@800;900&display=swap');
            .font-th { font-family: 'Prompt', 'Sukhumvit Set', 'Thonburi', sans-serif; }
            .font-en { font-family: 'Nunito', 'Prompt', sans-serif; }
          `}</style>

          <filter id="pdpa-card-shadow" x="-5%" y="-3%" width="110%" height="108%">
            <feDropShadow
              dx="0"
              dy="8"
              stdDeviation="14"
              floodColor="#220099"
              floodOpacity="0.09"
            />
          </filter>

          <clipPath id="pdpa-card-clip">
            <rect x="104" y="20" width="760" height="996" rx="52" />
          </clipPath>

          <linearGradient id="pdpa-header-blue" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#3A00F8" />
            <stop offset="100%" stopColor="#2800C7" />
          </linearGradient>

          <linearGradient id="pdpa-cta-blue" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#3A00F8" />
            <stop offset="100%" stopColor="#2900CC" />
          </linearGradient>

          <linearGradient id="pdpa-star-yellow" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFF839" />
            <stop offset="85%" stopColor="#FFF839" />
            <stop offset="100%" stopColor="#F2E614" />
          </linearGradient>
        </defs>

        {/* Subtle Canvas Background */}
        <rect x="80" y="0" width="808" height="1040" fill="#F4F5FB" />

        {/* MAIN FLEX MESSAGE CARD CONTAINER */}
        <g filter="url(#pdpa-card-shadow)">
          <rect
            x="104"
            y="20"
            width="760"
            height="996"
            rx="52"
            fill="#FFFFFF"
            stroke="#E5E7F5"
            strokeWidth="2"
          />
        </g>

        {/* All Card Content Clipped Cleanly Inside Rounded Corners */}
        <g clipPath="url(#pdpa-card-clip)">
          {/* SECTION 1: HEADER (PDPA CONSENT) */}
          <g id="pdpa-header">
            <rect x="104" y="20" width="760" height="276" fill="url(#pdpa-header-blue)" />

            {/* White Curved Foreground Body Layer */}
            <path
              d="M 104 282 Q 126 238 208 236 Q 484 228 760 236 Q 842 238 864 282 L 864 1016 L 104 1016 Z"
              fill="#FFFFFF"
            />

            {/* Yellow Sparkle Lines Next to Mascot */}
            <g stroke="#FFF839" strokeWidth="7.5" strokeLinecap="round">
              <line x1="286" y1="62" x2="294" y2="38" />
              <line x1="304" y1="70" x2="324" y2="50" />
              <line x1="312" y1="86" x2="334" y2="81" />
            </g>

            {/* Star Mascot Character Holding Clipboard */}
            <g
              id="pdpa-star-mascot"
              transform="translate(216, 152) rotate(-7) scale(0.72) translate(-200, -195)"
            >
              <rect x="158" y="242" width="84" height="34" rx="14" fill="#FFF839" />
              <rect
                x="154"
                y="244"
                width="20"
                height="32"
                rx="5"
                fill="#3A00F8"
                stroke="#18181B"
                strokeWidth="6"
              />
              <rect
                x="226"
                y="244"
                width="20"
                height="32"
                rx="5"
                fill="#3A00F8"
                stroke="#18181B"
                strokeWidth="6"
              />
              <path
                d="M 140 268 L 260 268 C 266 290 264 316 252 328 L 148 328 C 136 316 134 290 140 268 Z"
                fill="#3A00F8"
                stroke="#18181B"
                strokeWidth="6.5"
                strokeLinejoin="round"
              />

              {/* 5-Pointed Rounded Yellow Star Head */}
              <path
                d="M 200 60
                   C 215 60 231 105 245 128
                   C 272 133 324 139 330 156
                   C 336 172 296 202 281 219
                   C 289 245 302 286 288 297
                   C 274 308 226 260 200 260
                   C 174 260 126 308 112 297
                   C 98 286 111 245 119 219
                   C 104 202 64 172 70 156
                   C 76 139 128 133 155 128
                   C 169 105 185 60 200 60 Z"
                fill="url(#pdpa-star-yellow)"
                stroke="#18181B"
                strokeWidth="7.5"
                strokeLinejoin="round"
              />

              {/* Glasses Bridge & Lenses */}
              <path
                d="M 185 186 Q 200 176 215 186"
                fill="none"
                stroke="#18181B"
                strokeWidth="6.5"
                strokeLinecap="round"
              />
              <circle
                cx="150"
                cy="188"
                r="37"
                fill="#F9F9F9"
                stroke="#18181B"
                strokeWidth="6.5"
              />
              <circle
                cx="250"
                cy="188"
                r="37"
                fill="#F9F9F9"
                stroke="#18181B"
                strokeWidth="6.5"
              />

              <ellipse cx="157" cy="189" rx="18" ry="21" fill="#18181B" />
              <circle cx="151" cy="180" r="6.5" fill="#F9F9F9" />
              <circle cx="164" cy="196" r="3" fill="#F9F9F9" />

              <ellipse cx="243" cy="189" rx="18" ry="21" fill="#18181B" />
              <circle cx="237" cy="180" r="6.5" fill="#F9F9F9" />
              <circle cx="250" cy="196" r="3" fill="#F9F9F9" />

              <ellipse
                cx="200"
                cy="209"
                rx="10"
                ry="7.5"
                fill="#FFA928"
                stroke="#18181B"
                strokeWidth="4.5"
              />

              {/* Clipboard with Checkmark */}
              <g transform="translate(298, 266) rotate(12)">
                <rect
                  x="-42"
                  y="-48"
                  width="84"
                  height="98"
                  rx="14"
                  fill="#FFFFFF"
                  stroke="#18181B"
                  strokeWidth="6"
                />
                <rect
                  x="-22"
                  y="-58"
                  width="44"
                  height="18"
                  rx="7"
                  fill="#FFF839"
                  stroke="#18181B"
                  strokeWidth="5.5"
                />
                <polyline
                  points="-18,4 -4,20 22,-14"
                  fill="none"
                  stroke="#3A00F8"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            </g>

            {/* Shield with Yellow Padlock Icon */}
            <g transform="translate(404, 128)">
              <path
                d="M 0 -54 L 46 -36 L 46 8 C 46 38 24 56 0 66 C -24 56 -46 38 -46 8 L -46 -36 Z"
                fill="#2E00D6"
                stroke="#FFFFFF"
                strokeWidth="7"
                strokeLinejoin="round"
              />
              {/* Padlock Shackle */}
              <path
                d="M -12 -6 L -12 -16 C -12 -24 12 -24 12 -16 L 12 -6"
                fill="none"
                stroke="#FFF839"
                strokeWidth="6"
                strokeLinecap="round"
              />
              {/* Padlock Body */}
              <rect x="-18" y="-6" width="36" height="28" rx="6" fill="#FFF839" />
              <circle cx="0" cy="6" r="4" fill="#2E00D6" />
              <rect x="-2" y="8" width="4" height="8" rx="2" fill="#2E00D6" />
            </g>

            {/* Header Title + (PDPA) Badge */}
            <text
              x="474"
              y="88"
              fill="#FFFFFF"
              className="font-th"
              fontSize="44"
              fontWeight="800"
            >
              ขอความยินยอม
            </text>
            <text
              x="474"
              y="136"
              fill="#FFFFFF"
              className="font-th"
              fontSize="42"
              fontWeight="800"
            >
              การใช้ข้อมูลส่วนบุคคล
            </text>
            <rect x="474" y="156" width="204" height="62" rx="31" fill="#FFF839" />
            <text
              x="576"
              y="200"
              textAnchor="middle"
              fill="#18181B"
              className="font-en"
              fontSize="40"
              fontWeight="900"
            >
              (PDPA)
            </text>
          </g>

          {/* SECTION 2: INTRO TEXT WITH SPARKLES */}
          <g id="pdpa-intro">
            <g stroke="#FFF839" strokeWidth="7" strokeLinecap="round">
              <line x1="176" y1="316" x2="196" y2="324" />
              <line x1="184" y1="290" x2="202" y2="306" />
              <line x1="176" y1="342" x2="196" y2="338" />
            </g>
            <g stroke="#FFF839" strokeWidth="7" strokeLinecap="round">
              <line x1="774" y1="306" x2="792" y2="290" />
              <line x1="778" y1="324" x2="798" y2="316" />
              <line x1="778" y1="338" x2="798" y2="342" />
            </g>

            <text
              x="484"
              y="292"
              textAnchor="middle"
              fill="#18181B"
              className="font-th"
              fontSize="24"
              fontWeight="700"
            >
              เพื่อให้ 1st-ep (SparkStep) ให้บริการการเรียนรู้
            </text>
            <text
              x="484"
              y="326"
              textAnchor="middle"
              fill="#18181B"
              className="font-th"
              fontSize="24"
              fontWeight="700"
            >
              แบบเฉพาะบุคคล และบันทึกผลงาน (Skill Proof)
            </text>
            <text
              x="484"
              y="360"
              textAnchor="middle"
              fill="#18181B"
              className="font-th"
              fontSize="24"
              fontWeight="700"
            >
              เราขอความยินยอมในการเก็บและใช้ข้อมูลของคุณ
            </text>
          </g>

          {/* SECTION 3: ข้อมูลที่เก็บ */}
          <g id="pdpa-data-collected">
            <rect x="130" y="394" width="176" height="44" rx="22" fill="#FFF839" />
            <text
              x="218"
              y="424"
              textAnchor="middle"
              fill="#18181B"
              className="font-th"
              fontSize="24"
              fontWeight="800"
            >
              ข้อมูลที่เก็บ
            </text>

            <rect x="128" y="424" width="712" height="114" rx="28" fill="#F0EFFB" />

            {/* Re-draw yellow pill on top so it overlaps cleanly like the mockup */}
            <rect x="130" y="394" width="176" height="44" rx="22" fill="#FFF839" />
            <text
              x="218"
              y="424"
              textAnchor="middle"
              fill="#18181B"
              className="font-th"
              fontSize="24"
              fontWeight="800"
            >
              ข้อมูลที่เก็บ
            </text>

            {/* Vertical Dividers */}
            <line
              x1="364"
              y1="450"
              x2="364"
              y2="518"
              stroke="#D3CFF4"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <line
              x1="608"
              y1="450"
              x2="608"
              y2="518"
              stroke="#D3CFF4"
              strokeWidth="2.5"
              strokeLinecap="round"
            />

            {/* Col 1: LINE Account */}
            <g transform="translate(178, 484)">
              <ellipse cx="0" cy="-2" rx="28" ry="23" fill="#06C755" />
              <polygon points="-6,17 4,28 10,16" fill="#06C755" />
              <text
                x="0"
                y="4"
                textAnchor="middle"
                fill="#FFFFFF"
                className="font-en"
                fontSize="15"
                fontWeight="900"
              >
                LINE
              </text>
            </g>
            <text
              x="218"
              y="478"
              fill="#18181B"
              className="font-th"
              fontSize="19"
              fontWeight="700"
            >
              ข้อมูลบัญชี LINE
            </text>
            <text
              x="218"
              y="504"
              fill="#232536"
              className="font-th"
              fontSize="18"
              fontWeight="600"
            >
              (เช่น User ID)
            </text>

            {/* Col 2: VARK Quiz */}
            <g transform="translate(408, 484)">
              <rect
                x="-22"
                y="-26"
                width="44"
                height="52"
                rx="8"
                fill="#FFFFFF"
                stroke="#3A00F8"
                strokeWidth="4.2"
              />
              <rect
                x="-11"
                y="-32"
                width="22"
                height="11"
                rx="4"
                fill="#FFF839"
                stroke="#3A00F8"
                strokeWidth="3.5"
              />
              <circle cx="-9" cy="-8" r="3" fill="#3A00F8" />
              <line x1="-1" y1="-8" x2="13" y2="-8" stroke="#3A00F8" strokeWidth="3.5" strokeLinecap="round" />
              <circle cx="-9" cy="4" r="3" fill="#3A00F8" />
              <line x1="-1" y1="4" x2="13" y2="4" stroke="#3A00F8" strokeWidth="3.5" strokeLinecap="round" />
              <circle cx="-9" cy="16" r="3" fill="#3A00F8" />
              <line x1="-1" y1="16" x2="13" y2="16" stroke="#3A00F8" strokeWidth="3.5" strokeLinecap="round" />
            </g>
            <text
              x="442"
              y="478"
              fill="#18181B"
              className="font-th"
              fontSize="19"
              fontWeight="700"
            >
              ผลแบบทดสอบ
            </text>
            <text
              x="442"
              y="504"
              fill="#232536"
              className="font-th"
              fontSize="17.5"
              fontWeight="600"
            >
              สไตล์การเรียนรู้ (VARK)
            </text>

            {/* Col 3: Learning & Skill Proof */}
            <g transform="translate(652, 484)">
              <polygon
                points="0,-22 26,-9 0,4 -26,-9"
                fill="#FFFFFF"
                stroke="#3A00F8"
                strokeWidth="4"
                strokeLinejoin="round"
              />
              <polyline
                points="-22,3 0,14 22,3"
                fill="none"
                stroke="#3A00F8"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <polyline
                points="-22,14 0,25 22,14"
                fill="none"
                stroke="#3A00F8"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
            <text
              x="686"
              y="478"
              fill="#18181B"
              className="font-th"
              fontSize="19"
              fontWeight="700"
            >
              ข้อมูลการเรียนรู้
            </text>
            <text
              x="686"
              y="504"
              fill="#232536"
              className="font-th"
              fontSize="17"
              fontWeight="600"
            >
              และผลงาน (Skill Proof)
            </text>
          </g>

          {/* SECTION 4: วัตถุประสงค์ในการใช้ข้อมูล */}
          <g id="pdpa-purpose">
            <rect x="128" y="582" width="712" height="114" rx="28" fill="#F0EFFB" />

            <rect x="130" y="552" width="320" height="44" rx="22" fill="#FFF839" />
            <text
              x="290"
              y="582"
              textAnchor="middle"
              fill="#18181B"
              className="font-th"
              fontSize="24"
              fontWeight="800"
            >
              วัตถุประสงค์ในการใช้ข้อมูล
            </text>

            {/* Vertical Dividers */}
            <line
              x1="392"
              y1="608"
              x2="392"
              y2="676"
              stroke="#D3CFF4"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <line
              x1="646"
              y1="608"
              x2="646"
              y2="676"
              stroke="#D3CFF4"
              strokeWidth="2.5"
              strokeLinecap="round"
            />

            {/* Col 1: Target Icon */}
            <g transform="translate(178, 642)">
              <circle cx="0" cy="0" r="22" fill="#FFFFFF" stroke="#3A00F8" strokeWidth="4.2" />
              <circle cx="0" cy="0" r="13" fill="none" stroke="#3A00F8" strokeWidth="4" />
              <circle cx="0" cy="0" r="4.5" fill="#3A00F8" />
              <line x1="0" y1="0" x2="22" y2="-22" stroke="#3A00F8" strokeWidth="4.2" strokeLinecap="round" />
              <polygon points="14,-22 22,-22 22,-14 28,-20 28,-28 20,-28" fill="#3A00F8" />
            </g>
            <text
              x="214"
              y="636"
              fill="#18181B"
              className="font-th"
              fontSize="19"
              fontWeight="700"
            >
              ปรับรูปแบบการเรียนรู้
            </text>
            <text
              x="214"
              y="662"
              fill="#232536"
              className="font-th"
              fontSize="19"
              fontWeight="600"
            >
              ให้เหมาะกับคุณ
            </text>

            {/* Col 2: Bar Chart Icon */}
            <g transform="translate(432, 642)">
              <rect x="-20" y="2" width="10" height="18" rx="3" fill="#FFFFFF" stroke="#3A00F8" strokeWidth="3.8" />
              <rect x="-5" y="-8" width="10" height="28" rx="3" fill="#FFFFFF" stroke="#3A00F8" strokeWidth="3.8" />
              <rect x="10" y="-20" width="10" height="40" rx="3" fill="#FFFFFF" stroke="#3A00F8" strokeWidth="3.8" />
            </g>
            <text
              x="466"
              y="636"
              fill="#18181B"
              className="font-th"
              fontSize="19"
              fontWeight="700"
            >
              ติดตามความก้าวหน้า
            </text>
            <text
              x="466"
              y="662"
              fill="#232536"
              className="font-th"
              fontSize="19"
              fontWeight="600"
            >
              และสะสมผลงาน
            </text>

            {/* Col 3: Sparkle Icon */}
            <g transform="translate(686, 642)">
              <path
                d="M 0 -24 C 4 -8 8 -4 24 0 C 8 4 4 8 0 24 C -4 8 -8 4 -24 0 C -8 -4 -4 -8 0 -24 Z"
                fill="#FFF839"
                stroke="#3A00F8"
                strokeWidth="4.2"
                strokeLinejoin="round"
              />
            </g>
            <text
              x="722"
              y="636"
              fill="#18181B"
              className="font-th"
              fontSize="19"
              fontWeight="700"
            >
              พัฒนาคุณภาพ
            </text>
            <text
              x="722"
              y="662"
              fill="#232536"
              className="font-th"
              fontSize="19"
              fontWeight="600"
            >
              การให้บริการ
            </text>
          </g>

          {/* SECTION 5: 90-DAY RETENTION NOTICE */}
          <g id="pdpa-retention">
            <rect x="128" y="718" width="712" height="96" rx="28" fill="#FEF9DC" />

            {/* Calendar Icon */}
            <g transform="translate(178, 766)">
              <rect
                x="-22"
                y="-18"
                width="44"
                height="40"
                rx="8"
                fill="#FFFFFF"
                stroke="#18181B"
                strokeWidth="4"
              />
              <line x1="-22" y1="-5" x2="22" y2="-5" stroke="#18181B" strokeWidth="4" />
              <line x1="-10" y1="-24" x2="-10" y2="-12" stroke="#18181B" strokeWidth="4" strokeLinecap="round" />
              <line x1="10" y1="-24" x2="10" y2="-12" stroke="#18181B" strokeWidth="4" strokeLinecap="round" />
            </g>

            <text
              x="218"
              y="756"
              fill="#18181B"
              className="font-th"
              fontSize="22"
              fontWeight="700"
            >
              เราจะเก็บข้อมูลของคุณไว้สูงสุด
            </text>
            <rect x="498" y="728" width="102" height="38" rx="19" fill="#FFF839" />
            <text
              x="549"
              y="755"
              textAnchor="middle"
              fill="#3A00F8"
              className="font-th"
              fontSize="23"
              fontWeight="800"
            >
              90 วัน
            </text>
            <text
              x="218"
              y="792"
              fill="#232536"
              className="font-th"
              fontSize="18.5"
              fontWeight="600"
            >
              คุณสามารถดูรายละเอียดนโยบายความเป็นส่วนตัวและจัดการหรือลบข้อมูลได้ทุกเมื่อ
            </text>
          </g>

          {/* SECTION 6: CTA BUTTONS */}
          <g
            id="pdpa-accept-cta"
            role="button"
            tabIndex={0}
            aria-label="ยินยอมและดำเนินการต่อ"
            onClick={onAccept}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onAccept();
              }
            }}
            className="cursor-pointer transition-opacity hover:opacity-95 active:opacity-85"
          >
            <rect
              x="136"
              y="840"
              width="696"
              height="84"
              rx="42"
              fill="url(#pdpa-cta-blue)"
            />
            <text
              x="484"
              y="894"
              textAnchor="middle"
              fill="#FFFFFF"
              className="font-th"
              fontSize="31"
              fontWeight="800"
            >
              ✓ ยินยอมและดำเนินการต่อ  ›
            </text>
          </g>

          <g
            id="pdpa-policy-cta"
            role="button"
            tabIndex={0}
            aria-label="อ่านนโยบายความเป็นส่วนตัวเพิ่มเติม"
            onClick={onViewPolicy}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onViewPolicy();
              }
            }}
            className="cursor-pointer transition-opacity hover:opacity-80"
          >
            <rect
              x="252"
              y="938"
              width="464"
              height="52"
              rx="26"
              fill="#F4F5FB"
              stroke="#D3CFF4"
              strokeWidth="2"
            />
            <text
              x="484"
              y="972"
              textAnchor="middle"
              fill="#3A00F8"
              className="font-th"
              fontSize="21"
              fontWeight="700"
            >
              อ่านรายละเอียดนโยบายความเป็นส่วนตัว (PDPA)
            </text>
          </g>
        </g>
      </svg>
    </div>
  );
}
