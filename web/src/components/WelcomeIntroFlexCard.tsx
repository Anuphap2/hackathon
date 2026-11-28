'use client';

import React from 'react';
import { ChevronRight, ClipboardCheck } from 'lucide-react';

interface WelcomeIntroFlexCardProps {
  onStartQuiz: () => void;
}

export function WelcomeIntroFlexCard({ onStartQuiz }: WelcomeIntroFlexCardProps) {
  return (
    <div className="w-full rounded-[22px] overflow-hidden shadow-md bg-white border border-[#E5E7F5]">
      <img
        src="/images/learning-guide.png"
        alt="1st-ep (SparkStep) · เครื่องมือเรียนรู้สั้น ๆ ใน 3 นาที ที่เหมาะกับสไตล์ VARK ของคุณ"
        className="w-full h-auto block select-none"
      />
      <div className="px-3.5 pb-3.5 pt-2.5 bg-white border-t border-[#F0EFFB]">
        <button
          type="button"
          onClick={onStartQuiz}
          className="w-full flex items-center justify-between gap-2 rounded-full bg-[#3A00F8] hover:bg-[#2900CC] active:opacity-90 text-white px-4 py-2.5 shadow-xs transition-colors cursor-pointer"
        >
          <span className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center shrink-0">
            <ClipboardCheck className="w-4 h-4 text-[#FFF839]" />
          </span>
          <span className="flex flex-col items-center leading-tight min-w-0">
            <span className="text-sm font-extrabold">เริ่มแบบทดสอบ</span>
            <span className="text-[11px] font-bold text-[#FFF839]">
              ค้นหาสไตล์การเรียนรู้ของคุณ
            </span>
          </span>
          <ChevronRight className="w-5 h-5 shrink-0 text-white" />
        </button>
      </div>
    </div>
  );
}
