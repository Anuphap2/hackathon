'use client';

import React from 'react';
import { BookOpen, ExternalLink } from 'lucide-react';
import type { MissionTagPayload } from '@/lib/api';
import { Disclosure } from '@/components/LessonStages';

export interface MissionSourcesCardProps {
  mission: MissionTagPayload;
}

export function MissionSourcesCard({ mission }: MissionSourcesCardProps) {
  const sourceUrl = mission.tags?.['[[SOURCE_URL]]'];
  const sourceTitle = mission.tags?.['[[SOURCE_TITLE]]'];
  const links = [
    ...(sourceUrl ? [{ url: sourceUrl, title: sourceTitle || sourceUrl }] : []),
    ...(mission.sources ?? []).filter((source) => source.url !== sourceUrl).slice(0, 2),
  ];

  if (links.length === 0) return null;

  return (
    <Disclosure
      title={`แหล่งข้อมูลอ้างอิง (${links.length})`}
      icon={<BookOpen className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />}
    >
      <ul className="divide-y divide-line">
        {links.map((link) => (
          <li key={link.url}>
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="pressable flex min-h-[44px] items-center justify-between gap-3 py-2 text-[15px] text-brand"
            >
              <span className="min-w-0 break-words">{link.title}</span>
              <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="sr-only">เปิดในหน้าต่างใหม่</span>
            </a>
          </li>
        ))}
      </ul>
    </Disclosure>
  );
}
