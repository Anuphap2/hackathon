'use client';

import React from 'react';
import { BookOpen, ExternalLink } from 'lucide-react';
import type { MissionTagPayload } from '@/lib/api';

export interface MissionSourcesCardProps {
  mission: MissionTagPayload;
}

export function MissionSourcesCard({ mission }: MissionSourcesCardProps) {
  const sourceUrl = mission.tags?.['[[SOURCE_URL]]'];
  const sourceTitle = mission.tags?.['[[SOURCE_TITLE]]'];
  const extraSources = mission.sources ?? [];

  if (!sourceUrl && extraSources.length === 0) {
    return null;
  }

  const engineBadge =
    mission.source === 'crew_grounded'
      ? 'อ้างอิงจากแหล่งจริง'
      : mission.source === 'groq' || mission.source === 'gemini'
        ? 'สรุปเนื้อหาอัตโนมัติ'
        : 'เนื้อหาคัดสรร';

  return (
    <section
      aria-label="แหล่งข้อมูลอ้างอิงที่เชื่อถือได้"
      className="rounded-2xl border border-line bg-surface p-4 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-ink">
          <BookOpen className="w-4 h-4 text-brand" aria-hidden="true" />
          <span>แหล่งข้อมูลอ้างอิงที่เชื่อถือได้</span>
        </div>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-line text-muted-strong">
          {engineBadge}
        </span>
      </div>

      {sourceUrl && (
        <a
          href={sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between gap-2 rounded-xl bg-white border border-line px-3 py-2.5 min-h-[44px] text-xs font-medium text-ink hover:border-brand transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <span className="truncate">{sourceTitle || sourceUrl}</span>
          <ExternalLink className="w-3.5 h-3.5 text-muted shrink-0" aria-hidden="true" />
        </a>
      )}

      {extraSources
        .filter((s) => s.url !== sourceUrl)
        .slice(0, 2)
        .map((s) => (
          <a
            key={s.url}
            href={s.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-2 rounded-xl bg-white/70 border border-line/70 px-3 py-2 min-h-[44px] text-[11px] text-muted-strong hover:border-brand transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <span className="truncate">{s.title}</span>
            <ExternalLink className="w-3 h-3 text-muted shrink-0" aria-hidden="true" />
          </a>
        ))}
    </section>
  );
}
