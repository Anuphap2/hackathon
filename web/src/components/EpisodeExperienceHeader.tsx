'use client';

import React from 'react';
import {
  Brain,
  Clock,
  HelpCircle,
  Puzzle,
  Sparkles,
  Wrench,
} from 'lucide-react';
import {
  EPISODE_FORMAT_META,
  type EpisodeFormat,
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

export function EpisodeExperienceHeader({
  mission,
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

  return (
    <div className="bg-white rounded-2xl p-4 shadow-2xs space-y-2.5">
      <div className="flex items-center justify-between gap-2 text-xs text-muted">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="inline-flex items-center gap-1 rounded-full bg-brand-tint px-2.5 py-0.5 text-[11px] font-bold text-brand-strong">
            <FormatIcon className="w-3.5 h-3.5" />
            <span>{formatMeta.label}</span>
          </span>
          <span className="font-semibold text-muted-strong flex items-center gap-1 text-[11px]">
            {icon}
            <span>{modeLabel}</span>
          </span>
        </div>
        <span className="inline-flex items-center gap-1 font-medium bg-surface-2 px-2.5 py-0.5 rounded-full shrink-0">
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
    </div>
  );
}
