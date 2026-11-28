'use client';

import React from 'react';
import {
  Brain,
  Clock,
  Compass,
  HelpCircle,
  Lightbulb,
  Puzzle,
  Sparkles,
  Wrench,
} from 'lucide-react';
import {
  EPISODE_FORMAT_META,
  type EpisodeFormat,
  type ExperienceBeat,
  type ExperienceBeatPhase,
  type MissionTagPayload,
} from '@/lib/api';

interface EpisodeExperienceHeaderProps {
  mission: MissionTagPayload;
  activeBeat?: ExperienceBeatPhase;
  icon?: React.ReactNode;
  modeLabel: string;
}

const FORMAT_ICON_MAP: Record<EpisodeFormat, React.ComponentType<{ className?: string }>> = {
  'what-if': HelpCircle,
  'solve-it': Puzzle,
  'mind-trick': Brain,
  'build-idea': Wrench,
};

const DEFAULT_BEATS: ExperienceBeat[] = [
  { phase: 'hook', timeWindow: '0:00–0:20', title: 'Hook', prompt: 'หยุดคิดกับคำถามเปิด' },
  { phase: 'explore', timeWindow: '0:20–1:40', title: 'Explore', prompt: 'สำรวจแก่นเรื่อง' },
  { phase: 'challenge', timeWindow: '1:40–2:30', title: 'Challenge', prompt: 'ลองคิดด้วยตัวเอง' },
  { phase: 'spark', timeWindow: '2:30–3:00', title: 'Spark', prompt: 'ได้คำถามไปต่อ' },
];

export function EpisodeExperienceHeader({
  mission,
  activeBeat = 'explore',
  icon,
  modeLabel,
}: EpisodeExperienceHeaderProps) {
  const tags = mission.tags;
  const topicTitle = tags?.['[[TOPIC_TITLE]]'] || 'Episode 3 นาที';
  const topicSubtitle = tags?.['[[TOPIC_SUBTITLE]]'] || '';
  const estimatedMin = tags?.['[[ESTIMATED_MIN]]'] || 3;
  const episodeFormat: EpisodeFormat =
    mission.episodeFormat || tags?.['[[EPISODE_FORMAT]]'] || 'what-if';
  const formatMeta = EPISODE_FORMAT_META[episodeFormat];
  const FormatIcon = FORMAT_ICON_MAP[episodeFormat] || Sparkles;
  const hookQuestion = tags?.['[[HOOK_QUESTION]]'];
  const analogyText = tags?.['[[ELI12_ANALOGY]]'];
  const beats =
    tags?.['[[EXPERIENCE_BEATS]]'] && tags['[[EXPERIENCE_BEATS]]'].length === 4
      ? tags['[[EXPERIENCE_BEATS]]']
      : DEFAULT_BEATS;

  const activeIdx = Math.max(
    0,
    beats.findIndex((b) => b.phase === activeBeat)
  );
  const currentBeat = beats[activeIdx];

  return (
    <div className="space-y-3">
      {/* Main Episode Card + Hook */}
      <div className="bg-white rounded-2xl p-4 border border-line shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2 text-xs text-muted">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 rounded-full bg-brand/10 border border-brand-line px-2.5 py-0.5 text-[11px] font-bold text-brand-strong">
              <FormatIcon className="w-3.5 h-3.5" />
              <span>{formatMeta.label}</span>
            </span>
            <span className="font-semibold text-muted-strong flex items-center gap-1 text-[11px]">
              {icon}
              <span>{modeLabel}</span>
            </span>
          </div>
          <span className="inline-flex items-center gap-1 font-medium bg-surface px-2 py-0.5 rounded-md border border-line shrink-0">
            <Clock className="w-3 h-3 text-brand" />
            <span>{estimatedMin} นาที</span>
          </span>
        </div>

        <div>
          <h1 className="text-sm font-bold text-ink leading-snug">{topicTitle}</h1>
          {topicSubtitle && (
            <p className="text-xs text-muted mt-1 leading-relaxed">{topicSubtitle}</p>
          )}
        </div>

        {/* 01 — Hook Callout (0:00–0:20) */}
        {hookQuestion && (
          <div className="rounded-xl bg-brand/6 border border-brand-line p-3 flex items-start gap-2.5">
            <Compass className="w-4 h-4 text-brand shrink-0 mt-0.5" />
            <div className="min-w-0">
              <span className="text-[11px] font-bold text-brand-strong block">
                01 Hook (0:00–0:20) · {formatMeta.thaiLabel}
              </span>
              <p className="text-xs font-semibold text-ink leading-relaxed mt-0.5">
                {hookQuestion}
              </p>
            </div>
          </div>
        )}

        {/* ELI12 10-Second Analogy Highlight */}
        {analogyText && (
          <div className="bg-accent-tint/70 border border-accent-line rounded-xl p-3 flex items-start gap-2.5">
            <Lightbulb className="w-4 h-4 text-accent-icon shrink-0 mt-0.5" />
            <div className="min-w-0">
              <span className="text-[11px] font-bold text-accent-ink block">
                เห็นภาพใน 10 วินาที
              </span>
              <p className="text-xs text-accent-ink-strong font-medium leading-relaxed mt-0.5">
                &ldquo;{analogyText}&rdquo;
              </p>
            </div>
          </div>
        )}
      </div>

      {/* 3-Minute 4-Beat Pacing Strip */}
      <div className="bg-white rounded-2xl p-3 border border-line shadow-xs space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-bold text-ink">จังหวะ 180 วินาที (The 3-Minute Arc)</span>
          <span className="font-semibold text-brand-strong">
            {currentBeat?.timeWindow} · {currentBeat?.title}
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {beats.map((beat, idx) => {
            const isCurrent = idx === activeIdx;
            const isDone = idx < activeIdx;
            return (
              <div
                key={beat.phase}
                className={`rounded-xl border px-2 py-1.5 transition-colors ${
                  isCurrent
                    ? 'border-brand bg-brand/10 text-brand-strong'
                    : isDone
                      ? 'border-brand-line bg-surface text-ink'
                      : 'border-line bg-surface/60 text-muted'
                }`}
              >
                <span className="text-[10px] font-bold block leading-tight">
                  0{idx + 1} {beat.phase.toUpperCase()}
                </span>
                <span className="text-[10px] opacity-85 block truncate">{beat.timeWindow}</span>
              </div>
            );
          })}
        </div>
        {currentBeat?.prompt && (
          <p className="text-[11px] text-muted-strong leading-relaxed px-0.5">
            {currentBeat.prompt}
          </p>
        )}
      </div>
    </div>
  );
}
