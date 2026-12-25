'use client';

import React from 'react';
import { ArrowRight } from 'lucide-react';
import { PRIMARY_BUTTON } from '@/components/LessonStages';

interface WelcomeIntroFlexCardProps {
  onStartQuiz: () => void;
}

export function WelcomeIntroFlexCard({ onStartQuiz }: WelcomeIntroFlexCardProps) {
  return (
    <div className="w-full overflow-hidden rounded-[20px] border border-line bg-white">
      <img
        src="/images/learning-guide.png"
        width={1024}
        height={1024}
        alt="1st-ep คืออะไร: เครื่องมือเรียนรู้สั้น ๆ ใน 3 นาที ปรับตามสไตล์ของคุณ และสะสมผลงานได้ มี 4 สไตล์ให้เลือก: สายดูภาพ สายฟังเล่า สายอ่านสรุป และสายลองทำจริง"
        className="block h-auto w-full select-none"
      />
      <div className="border-t border-line p-3">
        <button
          type="button"
          onClick={onStartQuiz}
          className={PRIMARY_BUTTON}
        >
          <span>หาสไตล์การเรียนของฉัน</span>
          <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
