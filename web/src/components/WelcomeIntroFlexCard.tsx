'use client';

import React from 'react';

interface WelcomeIntroFlexCardProps {
  onStartQuiz: () => void;
}

export function WelcomeIntroFlexCard({ onStartQuiz }: WelcomeIntroFlexCardProps) {
  return (
    <div className="w-full rounded-[22px] overflow-hidden shadow-md bg-[#F4F5FB]">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="80 0 808 1040"
        className="w-full h-auto block select-none"
        role="img"
        aria-label="1st-ep SparkStep Introductory Flex Message"
      >
        <defs>
          <style>{`
            @import url('https://fonts.googleapis.com/css2?family=Prompt:wght@500;600;700;800&family=Nunito:wght@800;900&display=swap');
            .font-th { font-family: 'Prompt', 'Sukhumvit Set', 'Thonburi', sans-serif; }
            .font-en { font-family: 'Nunito', 'Prompt', sans-serif; }
          `}</style>

          <filter id="card-shadow" x="-5%" y="-3%" width="110%" height="108%">
            <feDropShadow
              dx="0"
              dy="8"
              stdDeviation="14"
              floodColor="#220099"
              floodOpacity="0.09"
            />
          </filter>

          <filter id="mini-shadow" x="-8%" y="-8%" width="116%" height="120%">
            <feDropShadow
              dx="0"
              dy="3"
              stdDeviation="4"
              floodColor="#3A00F8"
              floodOpacity="0.06"
            />
          </filter>

          <clipPath id="card-clip">
            <rect x="104" y="20" width="760" height="996" rx="52" />
          </clipPath>

          <linearGradient id="header-blue" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#3A00F8" />
            <stop offset="100%" stopColor="#2800C7" />
          </linearGradient>

          <linearGradient id="cta-blue" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#3A00F8" />
            <stop offset="100%" stopColor="#2900CC" />
          </linearGradient>

          <linearGradient id="star-yellow" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFF839" />
            <stop offset="85%" stopColor="#FFF839" />
            <stop offset="100%" stopColor="#F2E614" />
          </linearGradient>
        </defs>

        {/* Subtle Canvas Background */}
        <rect x="80" y="0" width="808" height="1040" fill="#F4F5FB" />

        {/* MAIN FLEX MESSAGE CARD CONTAINER */}
        <g filter="url(#card-shadow)">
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
        <g clipPath="url(#card-clip)">
          {/* SECTION 1: INTRODUCTION HEADER (1st-ep / SparkStep) */}
          <g id="section-intro-header">
            <rect x="104" y="20" width="760" height="260" fill="url(#header-blue)" />

            {/* Yellow Sparkle / Burst Lines Next to Mascot */}
            <g stroke="#FFF839" strokeWidth="7.5" strokeLinecap="round">
              <line x1="298" y1="62" x2="306" y2="38" />
              <line x1="316" y1="70" x2="336" y2="50" />
              <line x1="324" y1="84" x2="348" y2="79" />
            </g>

            {/* Star Mascot Character */}
            <g
              id="hero-star-mascot"
              transform="translate(226, 152) rotate(-7) scale(0.76) translate(-200, -195)"
            >
              <path
                d="M 262 222 C 296 208 326 172 346 184 C 364 195 352 232 326 254 C 304 272 276 268 258 256 Z"
                fill="#FFF839"
                stroke="#18181B"
                strokeWidth="7"
                strokeLinejoin="round"
              />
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
              <circle
                cx="164"
                cy="278"
                r="5"
                fill="#FFF839"
                stroke="#18181B"
                strokeWidth="3.5"
              />
              <circle
                cx="236"
                cy="278"
                r="5"
                fill="#FFF839"
                stroke="#18181B"
                strokeWidth="3.5"
              />
              <path
                d="M 180 288 L 220 288 C 220 306 212 314 200 314 C 188 314 180 306 180 288 Z"
                fill="#2D00CC"
                stroke="#18181B"
                strokeWidth="5"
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
                fill="url(#star-yellow)"
                stroke="#18181B"
                strokeWidth="7.5"
                strokeLinejoin="round"
              />

              <path
                d="M 196 78 C 189 90 182 106 177 118"
                fill="none"
                stroke="#F9F9F9"
                strokeWidth="6.5"
                strokeLinecap="round"
                opacity="0.7"
              />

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
            </g>

            {/* White Curved Foreground Body Layer */}
            <path
              d="M 104 274 Q 126 226 208 224 Q 484 214 760 224 Q 842 226 864 274 L 864 1016 L 104 1016 Z"
              fill="#FFFFFF"
            />

            {/* Brand Title: 1st-ep (SparkStep) */}
            <g transform="translate(492, 128) rotate(-5)">
              <text
                x="0"
                y="0"
                textAnchor="middle"
                fill="#FFFFFF"
                className="font-en"
                fontSize="90"
                fontWeight="900"
                letterSpacing="-1"
              >
                1st-ep
              </text>
              <path
                d="M -98 28 Q -6 6 88 18"
                fill="none"
                stroke="#FFF839"
                strokeWidth="14"
                strokeLinecap="round"
              />
            </g>
            <text
              x="504"
              y="186"
              textAnchor="middle"
              fill="#FFFFFF"
              className="font-en"
              fontSize="29"
              fontWeight="800"
              opacity="0.96"
            >
              (SparkStep)
            </text>

            {/* Yellow Sparkle Burst Lines Right of Title */}
            <g stroke="#FFF839" strokeWidth="6.5" strokeLinecap="round">
              <line x1="604" y1="126" x2="626" y2="122" />
              <line x1="604" y1="142" x2="624" y2="152" />
              <line x1="594" y1="154" x2="604" y2="170" />
            </g>

            {/* Fluffy Cloud Speech Bubble (Top-Right) */}
            <g id="intro-cloud-bubble">
              <path
                d="M 672 192 C 650 184 646 156 658 140 C 642 114 654 74 686 58 C 714 34 764 34 794 56 C 832 68 852 108 844 150 C 840 190 806 218 764 218 C 734 222 706 214 686 202 C 668 208 648 212 630 208 C 644 198 656 188 662 178 Z"
                fill="#1E0099"
                opacity="0.22"
                transform="translate(0, 6)"
              />
              <path
                d="M 672 192 C 650 184 646 156 658 140 C 642 114 654 74 686 58 C 714 34 764 34 794 56 C 832 68 852 108 844 150 C 840 190 806 218 764 218 C 734 222 706 214 686 202 C 668 208 648 212 630 208 C 644 198 656 188 662 178 Z"
                fill="#F9F9F9"
              />
              <text
                x="748"
                y="96"
                textAnchor="middle"
                fill="#18181B"
                className="font-th"
                fontSize="25"
                fontWeight="700"
              >
                เครื่องมือ
              </text>
              <text
                x="748"
                y="128"
                textAnchor="middle"
                fill="#18181B"
                className="font-th"
                fontSize="25"
                fontWeight="700"
              >
                เรียนรู้สั้น ๆ
              </text>
              <text
                x="748"
                y="160"
                textAnchor="middle"
                fill="#18181B"
                className="font-th"
                fontSize="25"
                fontWeight="700"
              >
                ที่เหมาะกับ
              </text>
              <text
                x="748"
                y="192"
                textAnchor="middle"
                fill="#18181B"
                className="font-th"
                fontSize="25"
                fontWeight="700"
              >
                สไตล์ของคุณ
              </text>
            </g>
          </g>

          {/* SECTION 2: WHAT CAN YOU DO? */}
          <g id="section-what-can-you-do">
            <rect x="336" y="246" width="366" height="52" rx="26" fill="#FFF839" />
            <text
              x="519"
              y="282"
              textAnchor="middle"
              fill="#2500BD"
              className="font-th"
              fontSize="30"
              fontWeight="800"
            >
              1st-ep ช่วยคุณทำอะไร?
            </text>

            <g stroke="#BDB6F2" strokeWidth="6.5" strokeLinecap="round">
              <line x1="774" y1="286" x2="790" y2="264" />
              <line x1="786" y1="300" x2="814" y2="286" />
              <line x1="792" y1="316" x2="818" y2="314" />
            </g>

            <g stroke="#FFF839" strokeWidth="7.5" strokeLinecap="round">
              <line x1="158" y1="306" x2="180" y2="314" />
              <line x1="176" y1="278" x2="194" y2="296" />
              <line x1="205" y1="268" x2="210" y2="290" />
            </g>

            {/* Laptop with Graduation Cap Vector Icon */}
            <g id="laptop-icon" transform="translate(242, 344) rotate(-8)">
              <rect
                x="-56"
                y="-44"
                width="112"
                height="72"
                rx="10"
                fill="#FFFFFF"
                stroke="#18182E"
                strokeWidth="5.5"
              />
              <polygon points="0,-24 34,-11 0,2 -34,-11" fill="#3A00F8" />
              <path
                d="M -20,-4 L -20,10 C -10,17 10,17 20,10 L 20,-4 L 0,4 Z"
                fill="#3A00F8"
              />
              <line
                x1="26"
                y1="-8"
                x2="26"
                y2="12"
                stroke="#3A00F8"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <circle cx="26" cy="14" r="3.5" fill="#3A00F8" />
              <path
                d="M -56 28 L 56 28 L 70 43 C 73 46 70 50 65 50 L -65 50 C -70 50 -73 46 -70 43 Z"
                fill="#FFFFFF"
                stroke="#18182E"
                strokeWidth="5.5"
                strokeLinejoin="round"
              />
              <line
                x1="-16"
                y1="40"
                x2="16"
                y2="40"
                stroke="#9B96D8"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
            </g>

            {/* Main Description Copy */}
            <text
              x="348"
              y="334"
              fill="#1E2030"
              className="font-th"
              fontSize="22"
              fontWeight="500"
            >
              ช่วยให้คุณเรียนรู้ทักษะหรือความรู้ใหม่ได้อย่างรวดเร็ว
            </text>
            <text
              x="348"
              y="365"
              fill="#1E2030"
              className="font-th"
              fontSize="22"
              fontWeight="500"
            >
              ใน{' '}
              <tspan fontWeight="800" fill="#18181B">
                3 นาที
              </tspan>{' '}
              พร้อมเนื้อหาและกิจกรรมที่ปรับตาม
            </text>
            <text
              x="348"
              y="396"
              fill="#1E2030"
              className="font-th"
              fontSize="22"
              fontWeight="500"
            >
              สไตล์การเรียนรู้ (VARK) ของคุณ
            </text>

            {/* 3-Column Feature Summary Bar */}
            <g id="feature-highlights-bar">
              <rect x="134" y="422" width="700" height="98" rx="30" fill="#F0EFFB" />

              <line
                x1="364"
                y1="440"
                x2="364"
                y2="502"
                stroke="#D3CFF4"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <line
                x1="598"
                y1="440"
                x2="598"
                y2="502"
                stroke="#D3CFF4"
                strokeWidth="2.5"
                strokeLinecap="round"
              />

              {/* Feature 1: Stopwatch */}
              <g transform="translate(172, 444)">
                <circle
                  cx="26"
                  cy="30"
                  r="22"
                  fill="#FFFFFF"
                  stroke="#3A00F8"
                  strokeWidth="5"
                />
                <line
                  x1="18"
                  y1="3"
                  x2="34"
                  y2="3"
                  stroke="#3A00F8"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <line x1="26" y1="3" x2="26" y2="8" stroke="#3A00F8" strokeWidth="5" />
                <line
                  x1="42"
                  y1="10"
                  x2="47"
                  y2="15"
                  stroke="#3A00F8"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
                <polyline
                  points="26,18 26,30 18,36"
                  fill="none"
                  stroke="#3A00F8"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
              <text
                x="236"
                y="466"
                fill="#18181B"
                className="font-th"
                fontSize="20.5"
                fontWeight="700"
              >
                เรียนรู้สั้น
              </text>
              <text
                x="236"
                y="492"
                fill="#18181B"
                className="font-th"
                fontSize="20.5"
                fontWeight="700"
              >
                เพียง 3 นาที
              </text>

              {/* Feature 2: Target */}
              <g transform="translate(396, 444)">
                <circle
                  cx="26"
                  cy="28"
                  r="23"
                  fill="#FFFFFF"
                  stroke="#3A00F8"
                  strokeWidth="4.5"
                />
                <circle
                  cx="26"
                  cy="28"
                  r="13.5"
                  fill="none"
                  stroke="#3A00F8"
                  strokeWidth="4.5"
                />
                <circle cx="26" cy="28" r="4.5" fill="#3A00F8" />
                <line
                  x1="26"
                  y1="28"
                  x2="49"
                  y2="5"
                  stroke="#3A00F8"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
                <polygon
                  points="40,5 49,5 49,14 55,8 55,0 47,0"
                  fill="#3A00F8"
                />
              </g>
              <text
                x="462"
                y="466"
                fill="#18181B"
                className="font-th"
                fontSize="20.5"
                fontWeight="700"
              >
                ปรับตาม
              </text>
              <text
                x="462"
                y="492"
                fill="#18181B"
                className="font-th"
                fontSize="20.5"
                fontWeight="700"
              >
                สไตล์ VARK
              </text>

              {/* Feature 3: Star Medal */}
              <g transform="translate(624, 440)">
                <path
                  d="M 16 42 L 10 60 L 22 54 L 27 61 L 27 42 Z"
                  fill="#FFFFFF"
                  stroke="#3A00F8"
                  strokeWidth="4"
                  strokeLinejoin="round"
                />
                <path
                  d="M 38 42 L 44 60 L 32 54 L 27 61 L 27 42 Z"
                  fill="#FFFFFF"
                  stroke="#3A00F8"
                  strokeWidth="4"
                  strokeLinejoin="round"
                />
                <circle
                  cx="27"
                  cy="24"
                  r="21"
                  fill="#FFF839"
                  stroke="#3A00F8"
                  strokeWidth="4.5"
                />
                <path
                  d="M 27 12 L 30.5 19.2 L 38.5 20.3 L 32.7 25.9 L 34.1 33.8 L 27 30 L 19.9 33.8 L 21.3 25.9 L 15.5 20.3 L 23.5 19.2 Z"
                  fill="#3A00F8"
                />
              </g>
              <text
                x="688"
                y="454"
                fill="#18181B"
                className="font-th"
                fontSize="19.5"
                fontWeight="700"
              >
                สร้าง
              </text>
              <text
                x="688"
                y="478"
                fill="#18181B"
                className="font-en"
                fontSize="20.5"
                fontWeight="900"
              >
                Skill Proof
              </text>
              <text
                x="688"
                y="502"
                fill="#18181B"
                className="font-th"
                fontSize="19.5"
                fontWeight="700"
              >
                สะสมผลงานได้
              </text>
            </g>
          </g>

          {/* SECTION 3: VARK LEARNING STYLES */}
          <g id="section-vark">
            <path
              d="M 164 538 L 494 538 A 26 26 0 0 1 494 590 L 182 590 L 154 606 L 158 589 A 26 26 0 0 1 164 538 Z"
              fill="#FFF839"
            />
            <text
              x="328"
              y="574"
              textAnchor="middle"
              fill="#18181B"
              className="font-th"
              fontSize="28.5"
              fontWeight="800"
            >
              รู้จักสไตล์การเรียนรู้{' '}
              <tspan className="font-en" fontWeight="900">
                VARK
              </tspan>
            </text>

            <g stroke="#FFF839" strokeWidth="6" strokeLinecap="round">
              <line x1="534" y1="546" x2="546" y2="534" />
              <line x1="542" y1="558" x2="558" y2="554" />
              <line x1="540" y1="572" x2="556" y2="574" />
            </g>

            <rect x="128" y="596" width="712" height="244" rx="28" fill="#F5F5FB" />

            {/* CARD 1: VISUAL */}
            <g id="vark-visual" transform="translate(140, 608)">
              <rect
                width="163"
                height="220"
                rx="22"
                fill="#FFFFFF"
                filter="url(#mini-shadow)"
              />
              <g transform="translate(18, 12)">
                <g stroke="#FFF839" strokeWidth="4.5" strokeLinecap="round">
                  <line x1="100" y1="16" x2="108" y2="4" />
                  <line x1="108" y1="24" x2="122" y2="18" />
                  <line x1="110" y1="34" x2="124" y2="34" />
                </g>
                <path
                  d="M 22 82 C 6 82 2 64 14 44 C 24 26 38 8 60 8 C 82 8 98 26 106 46 C 114 66 106 82 88 82 Z"
                  fill="#FFC2DE"
                />
                <ellipse cx="48" cy="36" rx="5.5" ry="7" fill="#FFFFFF" />
                <circle cx="49" cy="37" r="3.5" fill="#18181B" />
                <ellipse cx="66" cy="36" rx="5.5" ry="7" fill="#FFFFFF" />
                <circle cx="67" cy="37" r="3.5" fill="#18181B" />
                <g transform="translate(90, 62) rotate(-8)">
                  <rect
                    x="-26"
                    y="-18"
                    width="52"
                    height="36"
                    rx="6"
                    fill="#FFFFFF"
                    stroke="#2D1B69"
                    strokeWidth="3.5"
                  />
                  <polygon points="-20,12 -6,-5 6,12" fill="#7D7AF5" />
                  <polygon points="-2,12 10,0 20,12" fill="#3A00F8" />
                  <circle cx="11" cy="-7" r="4.5" fill="#FFF839" />
                </g>
              </g>
              <rect x="30" y="102" width="103" height="32" rx="16" fill="#FFF839" />
              <text
                x="81.5"
                y="124"
                textAnchor="middle"
                fill="#18181B"
                className="font-en"
                fontSize="19.5"
                fontWeight="900"
              >
                Visual
              </text>
              <text
                x="81.5"
                y="156"
                textAnchor="middle"
                fill="#232536"
                className="font-th"
                fontSize="15.5"
                fontWeight="600"
              >
                เรียนรู้จากภาพ
              </text>
              <text
                x="81.5"
                y="178"
                textAnchor="middle"
                fill="#232536"
                className="font-th"
                fontSize="15.5"
                fontWeight="600"
              >
                แผนภาพ สี และ
              </text>
              <text
                x="81.5"
                y="200"
                textAnchor="middle"
                fill="#232536"
                className="font-th"
                fontSize="15.5"
                fontWeight="600"
              >
                สื่อแบบ Visual
              </text>
            </g>

            {/* CARD 2: AUDITORY */}
            <g id="vark-auditory" transform="translate(315, 608)">
              <rect
                width="163"
                height="220"
                rx="22"
                fill="#FFFFFF"
                filter="url(#mini-shadow)"
              />
              <g transform="translate(18, 12)">
                <path
                  d="M 14 26 L 14 8 L 24 12"
                  fill="none"
                  stroke="#18181B"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="10.5" cy="27" r="4.5" fill="#18181B" />
                <path
                  d="M 24 82 C 6 82 4 64 18 46 C 28 24 44 12 66 12 C 90 12 108 30 112 52 C 116 74 102 82 84 82 Z"
                  fill="#3DB84A"
                />
                <path
                  d="M 22 46 C 22 10 106 10 106 46"
                  fill="none"
                  stroke="#18181B"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
                <rect
                  x="13"
                  y="37"
                  width="16"
                  height="26"
                  rx="8"
                  fill="#3A00F8"
                  stroke="#18181B"
                  strokeWidth="3"
                />
                <rect x="19" y="41" width="6" height="18" rx="3" fill="#F9F9F9" />
                <rect
                  x="99"
                  y="37"
                  width="16"
                  height="26"
                  rx="8"
                  fill="#3A00F8"
                  stroke="#18181B"
                  strokeWidth="3"
                />
                <rect x="103" y="41" width="6" height="18" rx="3" fill="#F9F9F9" />
                <ellipse cx="55" cy="36" rx="5.5" ry="7" fill="#FFFFFF" />
                <circle cx="56" cy="37" r="3.5" fill="#18181B" />
                <ellipse cx="73" cy="36" rx="5.5" ry="7" fill="#FFFFFF" />
                <circle cx="74" cy="37" r="3.5" fill="#18181B" />
              </g>
              <rect x="22" y="102" width="119" height="32" rx="16" fill="#FFF839" />
              <text
                x="81.5"
                y="124"
                textAnchor="middle"
                fill="#18181B"
                className="font-en"
                fontSize="19.5"
                fontWeight="900"
              >
                Auditory
              </text>
              <text
                x="81.5"
                y="156"
                textAnchor="middle"
                fill="#232536"
                className="font-th"
                fontSize="15.5"
                fontWeight="600"
              >
                เรียนรู้จากการฟัง
              </text>
              <text
                x="81.5"
                y="178"
                textAnchor="middle"
                fill="#232536"
                className="font-th"
                fontSize="15.5"
                fontWeight="600"
              >
                เสียง บทสนทนา
              </text>
              <text
                x="81.5"
                y="200"
                textAnchor="middle"
                fill="#232536"
                className="font-th"
                fontSize="15.5"
                fontWeight="600"
              >
                หรือจังหวะ
              </text>
            </g>

            {/* CARD 3: READ / WRITE */}
            <g id="vark-read-write" transform="translate(490, 608)">
              <rect
                width="163"
                height="220"
                rx="22"
                fill="#FFFFFF"
                filter="url(#mini-shadow)"
              />
              <g transform="translate(18, 12)">
                <g stroke="#FFF839" strokeWidth="4.5" strokeLinecap="round">
                  <line x1="14" y1="24" x2="4" y2="16" />
                  <line x1="12" y1="35" x2="0" y2="32" />
                  <line x1="12" y1="45" x2="2" y2="48" />
                </g>
                <path
                  d="M 26 82 C 12 82 14 58 24 38 C 34 18 48 10 66 10 C 86 10 100 22 106 42 C 114 66 106 82 90 82 Z"
                  fill="#4654FA"
                />
                <ellipse cx="56" cy="30" rx="5.5" ry="7" fill="#FFFFFF" />
                <circle cx="57" cy="32" r="3.5" fill="#18181B" />
                <ellipse cx="74" cy="30" rx="5.5" ry="7" fill="#FFFFFF" />
                <circle cx="75" cy="32" r="3.5" fill="#18181B" />
                <path
                  d="M 28 48 L 65 57 L 102 48 L 98 82 L 65 89 L 32 82 Z"
                  fill="#FFFFFF"
                  stroke="#2D1B69"
                  strokeWidth="3.5"
                  strokeLinejoin="round"
                />
                <line
                  x1="65"
                  y1="57"
                  x2="65"
                  y2="89"
                  stroke="#2D1B69"
                  strokeWidth="3"
                />
                <circle
                  cx="28"
                  cy="67"
                  r="7"
                  fill="#4654FA"
                  stroke="#2D1B69"
                  strokeWidth="3"
                />
                <circle
                  cx="102"
                  cy="67"
                  r="7"
                  fill="#4654FA"
                  stroke="#2D1B69"
                  strokeWidth="3"
                />
              </g>
              <rect x="14" y="102" width="135" height="32" rx="16" fill="#FFF839" />
              <text
                x="81.5"
                y="124"
                textAnchor="middle"
                fill="#18181B"
                className="font-en"
                fontSize="18.5"
                fontWeight="900"
              >
                Read / Write
              </text>
              <text
                x="81.5"
                y="156"
                textAnchor="middle"
                fill="#232536"
                className="font-th"
                fontSize="15.5"
                fontWeight="600"
              >
                เรียนรู้จากการอ่าน
              </text>
              <text
                x="81.5"
                y="178"
                textAnchor="middle"
                fill="#232536"
                className="font-th"
                fontSize="15.5"
                fontWeight="600"
              >
                สรุป และการเขียน
              </text>
              <text
                x="81.5"
                y="200"
                textAnchor="middle"
                fill="#232536"
                className="font-th"
                fontSize="15.5"
                fontWeight="600"
              >
                จดโน้ต
              </text>
            </g>

            {/* CARD 4: KINESTHETIC */}
            <g id="vark-kinesthetic" transform="translate(665, 608)">
              <rect
                width="163"
                height="220"
                rx="22"
                fill="#FFFFFF"
                filter="url(#mini-shadow)"
              />
              <g transform="translate(18, 12)">
                <g stroke="#FFF839" strokeWidth="4.5" strokeLinecap="round">
                  <line x1="108" y1="16" x2="114" y2="4" />
                  <line x1="116" y1="24" x2="128" y2="16" />
                  <line x1="118" y1="34" x2="130" y2="34" />
                </g>
                <path
                  d="M 38 82 C 16 82 2 52 10 34 C 18 16 48 10 72 12 C 98 14 114 34 110 58 C 106 78 88 82 68 82 Z"
                  fill="#F58D35"
                />
                <ellipse cx="56" cy="34" rx="5.5" ry="7" fill="#FFFFFF" />
                <circle cx="57" cy="35" r="3.5" fill="#18181B" />
                <ellipse cx="74" cy="34" rx="5.5" ry="7" fill="#FFFFFF" />
                <circle cx="75" cy="35" r="3.5" fill="#18181B" />
                <path
                  d="M 62 50 Q 69 47 76 50"
                  fill="none"
                  stroke="#18181B"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <g transform="translate(96, 56) rotate(36)">
                  <rect
                    x="-10"
                    y="-26"
                    width="20"
                    height="40"
                    rx="3"
                    fill="#FFF839"
                    stroke="#2D1B69"
                    strokeWidth="3.2"
                  />
                  <rect
                    x="-10"
                    y="-34"
                    width="20"
                    height="10"
                    rx="3"
                    fill="#B692FF"
                    stroke="#2D1B69"
                    strokeWidth="3.2"
                  />
                  <polygon
                    points="-10,14 10,14 0,30"
                    fill="#F9F9F9"
                    stroke="#2D1B69"
                    strokeWidth="3.2"
                    strokeLinejoin="round"
                  />
                  <polygon points="-4,24 4,24 0,30" fill="#2D1B69" />
                </g>
              </g>
              <rect x="14" y="102" width="135" height="32" rx="16" fill="#FFF839" />
              <text
                x="81.5"
                y="124"
                textAnchor="middle"
                fill="#18181B"
                className="font-en"
                fontSize="18.5"
                fontWeight="900"
              >
                Kinesthetic
              </text>
              <text
                x="81.5"
                y="156"
                textAnchor="middle"
                fill="#232536"
                className="font-th"
                fontSize="15.5"
                fontWeight="600"
              >
                เรียนรู้จากการลงมือทำ
              </text>
              <text
                x="81.5"
                y="178"
                textAnchor="middle"
                fill="#232536"
                className="font-th"
                fontSize="15.5"
                fontWeight="600"
              >
                ทดลอง เล่นเกม
              </text>
              <text
                x="81.5"
                y="200"
                textAnchor="middle"
                fill="#232536"
                className="font-th"
                fontSize="15.5"
                fontWeight="600"
              >
                หรือแบบฝึกหัด
              </text>
            </g>
          </g>

          {/* SECTION 4: CTA BUTTON */}
          <g
            id="section-cta"
            role="button"
            tabIndex={0}
            aria-label="เริ่มแบบทดสอบ ค้นหาสไตล์การเรียนรู้ของคุณ"
            onClick={onStartQuiz}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onStartQuiz();
              }
            }}
            className="cursor-pointer transition-opacity hover:opacity-95 active:opacity-85"
          >
            <rect
              x="136"
              y="866"
              width="696"
              height="122"
              rx="61"
              fill="url(#cta-blue)"
            />

            <g stroke="#FFF839" strokeWidth="6.5" strokeLinecap="round">
              <line x1="204" y1="908" x2="224" y2="914" />
              <line x1="212" y1="886" x2="232" y2="900" />
              <line x1="234" y1="876" x2="242" y2="894" />
            </g>

            <g transform="translate(292, 926) rotate(-10)">
              <rect
                x="-36"
                y="-40"
                width="72"
                height="82"
                rx="12"
                fill="#FFFFFF"
                stroke="#18182E"
                strokeWidth="5"
              />
              <rect
                x="-18"
                y="-48"
                width="36"
                height="16"
                rx="6"
                fill="#FFF839"
                stroke="#18182E"
                strokeWidth="4.5"
              />
              <rect
                x="-22"
                y="-12"
                width="14"
                height="14"
                rx="4"
                fill="#E9E6FF"
                stroke="#3A00F8"
                strokeWidth="3"
              />
              <polyline
                points="-19,-5 -15,-1 -10,-9"
                fill="none"
                stroke="#3A00F8"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <line
                x1="0"
                y1="-5"
                x2="22"
                y2="-5"
                stroke="#3A00F8"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
              <rect
                x="-22"
                y="12"
                width="14"
                height="14"
                rx="4"
                fill="#E9E6FF"
                stroke="#3A00F8"
                strokeWidth="3"
              />
              <polyline
                points="-19,19 -15,23 -10,15"
                fill="none"
                stroke="#3A00F8"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <line
                x1="0"
                y1="19"
                x2="22"
                y2="19"
                stroke="#3A00F8"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
            </g>

            <text
              x="530"
              y="920"
              textAnchor="middle"
              fill="#FFFFFF"
              className="font-th"
              fontSize="45"
              fontWeight="800"
            >
              เริ่มแบบทดสอบ
            </text>
            <text
              x="530"
              y="960"
              textAnchor="middle"
              fill="#FFF839"
              className="font-th"
              fontSize="27.5"
              fontWeight="700"
            >
              ค้นหาสไตล์การเรียนรู้ของคุณ
            </text>

            <polyline
              points="742,906 764,927 742,948"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </g>
      </svg>
    </div>
  );
}
