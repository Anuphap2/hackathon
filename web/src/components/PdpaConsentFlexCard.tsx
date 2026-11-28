'use client';

import React from 'react';
import { CheckCircle2, ChevronRight, FileText } from 'lucide-react';

interface PdpaConsentFlexCardProps {
  onAccept: () => void;
  onViewPolicy: () => void;
}

export function PdpaConsentFlexCard({
  onAccept,
  onViewPolicy,
}: PdpaConsentFlexCardProps) {
  return (
    <div className="w-full rounded-[22px] overflow-hidden shadow-md bg-white border border-[#E5E7F5]">
      <img
        src="/images/pdpa-consent.png"
        alt="ขอความยินยอมการใช้ข้อมูลส่วนบุคคล (PDPA) · 1st-ep (SparkStep)"
        className="w-full h-auto block select-none"
      />
      <div className="px-3.5 pb-3.5 pt-2.5 bg-white space-y-2 border-t border-[#F0EFFB]">
        <button
          type="button"
          onClick={onAccept}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[#3A00F8] hover:bg-[#2900CC] active:opacity-90 text-white px-4 py-2.5 text-xs font-bold shadow-xs transition-colors cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>ยินยอมและดำเนินการต่อ</span>
          <ChevronRight className="w-4 h-4 shrink-0" />
        </button>
        <button
          type="button"
          onClick={onViewPolicy}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[#F4F5FB] hover:bg-[#ECEAF8] border border-[#D3CFF4] text-[#3A00F8] px-4 py-2 text-[11px] font-semibold transition-colors cursor-pointer"
        >
          <FileText className="w-3.5 h-3.5 shrink-0" />
          <span>อ่านรายละเอียดนโยบายความเป็นส่วนตัว (PDPA)</span>
        </button>
      </div>
    </div>
  );
}
