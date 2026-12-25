'use client';

import React from 'react';
import { Brain, Clock, HelpCircle, Puzzle, Wrench } from 'lucide-react';
import { EPISODE_FORMAT_META, type EpisodeFormat, type MissionTagPayload } from '@/lib/api';

interface EpisodeExperienceHeaderProps {
  mission: MissionTagPayload;
  modeLabel: string;
}

const FORMAT_ICON_MAP: Record<EpisodeFormat, React.ComponentType<{ className?: string }>> = {
  'what-if': HelpCircle,
  'solve-it': Puzzle,
  'mind-trick': Brain,
  'build-idea': Wrench,
};

/** What this lesson is about and how long it takes. The app header already shows its title. */
export function EpisodeExperienceHeader({ mission, modeLabel }: EpisodeExperienceHeaderProps) {
  const tags = mission.tags;
  const subtitle = tags?.['[[TOPIC_SUBTITLE]]'] || '';
  const minutes = tags?.['[[ESTIMATED_MIN]]'] || 3;
  const format: EpisodeFormat =
    mission.episodeFormat || tags?.['[[EPISODE_FORMAT]]'] || 'what-if';
  const formatMeta = EPISODE_FORMAT_META[format] ?? EPISODE_FORMAT_META['what-if'];
  const FormatIcon = FORMAT_ICON_MAP[format] ?? HelpCircle;

  return (
    <div className="space-y-2">
      {subtitle && <p className="text-[15px] leading-[1.65] text-ink-2">{subtitle}</p>}
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-strong">
        <span className="inline-flex items-center gap-1">
          <FormatIcon className="h-4 w-4 text-brand" aria-hidden="true" />
          {formatMeta.thaiLabel}
        </span>
        <span>{modeLabel}</span>
        <span className="inline-flex items-center gap-1">
          <Clock className="h-4 w-4 text-brand" aria-hidden="true" />
          {minutes} นาที
        </span>
      </p>
    </div>
  );
}
