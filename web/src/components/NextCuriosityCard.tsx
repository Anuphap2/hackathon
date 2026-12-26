'use client';

import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { MissionTagPayload, NextCuriosityBlock, NextCuriosityPath } from '@/lib/api';
import { Disclosure, LessonExtras, TEXT_BUTTON } from '@/components/LessonStages';

interface NextCuriosityCardProps {
  mission?: MissionTagPayload | null;
  curiosity?: NextCuriosityBlock;
  onExploreTopic?: (path: NextCuriosityPath) => void;
  exploringTitle?: string | null;
}

export function NextCuriosityCard({
  mission,
  curiosity: propCuriosity,
  onExploreTopic,
  exploringTitle,
}: NextCuriosityCardProps) {
  const curiosity =
    propCuriosity ||
    mission?.nextCuriosity ||
    mission?.tags?.['[[NEXT_CURIOSITY]]'];

  if (!curiosity) return null;

  return (
    <LessonExtras>
      <Disclosure title="เรื่องที่น่ารู้ต่อ">
        <p className="text-[15px] leading-[1.65] text-ink-2">{curiosity.discoverySummary}</p>
        <p className="mt-3 text-[15px] font-semibold leading-[1.65] text-ink">
          {curiosity.teasingQuestion}
        </p>

        <ul className="mt-3 divide-y divide-line border-t border-line">
          {curiosity.paths.map((path) => {
            const searchUrl =
              path.url ||
              `https://www.google.com/search?q=${encodeURIComponent(path.searchQuery)}`;
            return (
              <li key={path.title} className="py-3">
                <p className="text-[15px] font-semibold leading-normal text-ink">{path.title}</p>
                <p className="text-[13px] leading-relaxed text-muted-strong">{path.question}</p>
                <div className="-ml-3 mt-1 flex flex-wrap gap-x-2">
                  {onExploreTopic && (
                    <button
                      type="button"
                      disabled={Boolean(exploringTitle)}
                      onClick={() => onExploreTopic(path)}
                      className={TEXT_BUTTON}
                    >
                      {exploringTitle === path.title ? 'กำลังเปิดบทเรียน' : 'เรียนเรื่องนี้'}
                    </button>
                  )}
                  <a href={searchUrl} target="_blank" rel="noopener noreferrer" className={TEXT_BUTTON}>
                    <span>ค้นใน Google</span>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                </div>
              </li>
            );
          })}
        </ul>
      </Disclosure>
    </LessonExtras>
  );
}
