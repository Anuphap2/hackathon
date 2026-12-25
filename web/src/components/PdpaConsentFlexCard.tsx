'use client';

import React from 'react';
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/LessonStages';

interface PdpaConsentFlexCardProps {
  onAccept: () => void;
  onViewPolicy: () => void;
}

export function PdpaConsentFlexCard({
  onAccept,
  onViewPolicy,
}: PdpaConsentFlexCardProps) {
  return (
    <div className="w-full overflow-hidden rounded-[20px] border border-line bg-white">
      {/* The picture holds the whole notice, so the alt text repeats it for screen readers. */}
      <img
        src="/images/pdpa-consent.png"
        width={1024}
        height={1024}
        alt="ขอความยินยอมใช้ข้อมูลส่วนบุคคล ข้อมูลที่เก็บ: บัญชี LINE เช่น User ID, ผลแบบทดสอบสไตล์การเรียนรู้, ข้อมูลการเรียนและผลงาน ใช้เพื่อปรับบทเรียนให้เหมาะกับคุณ ติดตามความก้าวหน้าและสะสมผลงาน และพัฒนาบริการ เก็บไว้สูงสุด 90 วัน ดูรายละเอียดนโยบาย จัดการหรือลบข้อมูลได้ทุกเมื่อ"
        className="block h-auto w-full select-none"
      />
      <div className="space-y-2 border-t border-line p-3">
        <button
          type="button"
          onClick={onAccept}
          className={PRIMARY_BUTTON}
        >
          ยินยอมและไปต่อ
        </button>
        <button
          type="button"
          onClick={onViewPolicy}
          className={SECONDARY_BUTTON}
        >
          อ่านนโยบายความเป็นส่วนตัว
        </button>
      </div>
    </div>
  );
}
