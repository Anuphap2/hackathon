'use client';

import React from 'react';
import { ArrowUpRight, Compass, HelpCircle, Search, Sparkles } from 'lucide-react';
import type { MissionTagPayload, NextCuriosityBlock, NextCuriosityPath } from '@/lib/api';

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
    <section className="rounded-2xl border border-brand-line bg-white p-4.5 shadow-xs space-y-4">
      <div className="space-y-1.5">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 border border-brand-line px-2.5 py-1 text-[11px] font-bold text-brand-strong">
          <Sparkles className="w-3.5 h-3.5" />
          <span>04 Spark · Episode Completed</span>
        </div>
        <h3 className="text-sm font-bold text-ink leading-snug">
          สิ่งที่คุณเพิ่งค้นพบใน 3 นาที
        </h3>
        <p className="text-xs text-ink-2 leading-relaxed">
          {curiosity.discoverySummary}
        </p>
      </div>

      {/* Teasing Unanswered Question */}
      <div className="rounded-xl bg-accent-tint/85 border border-accent-line p-3.5 flex items-start gap-2.5">
        <HelpCircle className="w-4 h-4 text-accent-icon shrink-0 mt-0.5" />
        <div className="space-y-0.5 min-w-0">
          <span className="text-[11px] font-bold text-accent-ink block">
            คำถามชวนสงสัยต่อ (Spark)
          </span>
          <p className="text-xs font-semibold text-ink leading-relaxed">
            {curiosity.teasingQuestion}
          </p>
        </div>
      </div>

      {/* Your Next Curiosity Paths */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-ink flex items-center gap-1.5">
            <Compass className="w-4 h-4 text-brand" />
            <span>Your Next Curiosity — เส้นทางไปต่อด้วยตัวเอง</span>
          </span>
        </div>
        <p className="text-[11px] text-muted leading-relaxed">
          ไม่จำเป็นต้องเรียนต่อในแอป — หยิบคำถามที่สะกิดใจไปค้นคว้าต่อได้ทันที หรือเปิดเป็น Episode 3 นาทีตอนใหม่ก็ได้
        </p>

        <div className="space-y-2">
          {curiosity.paths.map((path) => {
            const googleUrl =
              path.url ||
              `https://www.google.com/search?q=${encodeURIComponent(path.searchQuery)}`;
            const isLoadingThis = exploringTitle === path.title;
            return (
              <div
                key={path.title}
                className="rounded-xl border border-line bg-surface/70 p-3 space-y-2"
              >
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-ink leading-snug">{path.title}</p>
                  <p className="text-[11px] text-muted-strong leading-relaxed">
                    {path.question}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <a
                    href={googleUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 text-[11px] font-semibold text-ink hover:border-brand transition-colors min-h-[36px]"
                  >
                    <Search className="w-3.5 h-3.5 text-brand" />
                    <span>ค้นหาต่อนอกแอป</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-muted" />
                  </a>

                  {onExploreTopic && (
                    <button
                      type="button"
                      disabled={Boolean(exploringTitle)}
                      onClick={() => onExploreTopic(path)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-brand/10 border border-brand-line px-3 py-2 text-[11px] font-bold text-brand-strong hover:bg-brand/15 transition-colors cursor-pointer disabled:opacity-50 min-h-[36px]"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {isLoadingThis ? 'กำลังเปิด Episode...' : 'จุดประกายตอนนี้ (3 นาที)'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
