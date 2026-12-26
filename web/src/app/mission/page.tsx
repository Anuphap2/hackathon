'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Eye,
  Headphones,
  Loader2,
  Map as MapIcon,
  Play,
  Wrench,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import {
  LESSON_CARD,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
} from '@/components/LessonStages';
import { StarCharacter } from '@/components/StarCharacter';
import type {
  EpisodeFormat,
  MissionTagPayload,
  TemplateType,
  VarkMode,
} from '@/lib/api';
import {
  EPISODE_FORMAT_META,
  PRESET_TOPICS,
  generateMission,
  getUser,
  updateVark,
} from '@/lib/api';
import {
  getStoredUserHash,
  initLiff,
  loadActiveMission,
  saveActiveMission,
} from '@/lib/liff-client';
import { saveActiveRoadmapContext } from '@/lib/api';
import '@/app/lesson.css';

const CUSTOM_TOPIC_MAX = 80;
const CUSTOM_TOPIC_SUGGESTIONS = [
  'ทำอาหารคลีนง่ายๆ ใน 15 นาที',
  'จัดกระเป๋าเดินทางแบบมินิมอล',
  'ปลูกผักสวนครัวริมระเบียง',
  'ยืดเหยียดคลายปวดคอ บ่า ไหล่',
];

const VARK_OPTIONS: {
  mode: VarkMode;
  label: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}[] = [
  { mode: 'V', label: 'สายดูภาพ', icon: Eye },
  { mode: 'A', label: 'สายฟังเล่า', icon: Headphones },
  { mode: 'R', label: 'สายอ่านสรุป', icon: BookOpen },
  { mode: 'K', label: 'สายลองทำจริง', icon: Wrench },
];

const TEMPLATE_OPTIONS: { value: 'auto' | TemplateType; label: string }[] = [
  { value: 'auto', label: 'เลือกให้เลย' },
  { value: 'matching', label: 'เกมจับคู่' },
  { value: 'visual', label: 'ภาพเคลื่อนไหว' },
  { value: 'read', label: 'สรุปอ่านง่าย' },
  { value: 'audio', label: 'ฟังเล่าเรื่อง' },
];

const FORMAT_OPTIONS: { value: 'auto' | EpisodeFormat; label: string }[] = [
  { value: 'auto', label: 'เลือกให้เลย' },
  ...(Object.keys(EPISODE_FORMAT_META) as EpisodeFormat[]).map((value) => ({
    value,
    label: EPISODE_FORMAT_META[value].thaiLabel,
  })),
];

const GENERATION_STEPS = ['ดูหัวข้อที่เลือก', 'หาข้อมูลมาสรุป', 'จัดเป็นบทเรียน 3 นาที'];

const chipClass = (active: boolean) =>
  `pressable inline-flex min-h-[44px] items-center rounded-[14px] border-[1.5px] px-4 text-sm font-semibold cursor-pointer ${
    active
      ? 'border-brand bg-brand-tint text-brand-strong'
      : 'border-line bg-white text-ink-2 hover:border-brand-soft-line'
  }`;

export default function MissionPage() {
  const router = useRouter();
  const [userHash, setUserHash] = useState<string>('');
  const [varkMode, setVarkMode] = useState<VarkMode>('V');
  const [selectedTopicId, setSelectedTopicId] = useState<string>(
    PRESET_TOPICS[0]?.id || 'personal-finance-503020'
  );
  const [customTopic, setCustomTopic] = useState<string>('');
  const [templateChoice, setTemplateChoice] = useState<'auto' | TemplateType>('auto');
  const [formatChoice, setFormatChoice] = useState<'auto' | EpisodeFormat>('auto');
  const [showTemplatePicker, setShowTemplatePicker] = useState<boolean>(false);
  const [loadingUser, setLoadingUser] = useState<boolean>(true);
  const [generating, setGenerating] = useState<boolean>(false);
  const [genStep, setGenStep] = useState<number>(0);
  const [switchingVark, setSwitchingVark] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [recentMission, setRecentMission] = useState<MissionTagPayload | null>(null);

  useEffect(() => {
    if (!generating) {
      setGenStep(0);
      return;
    }
    setGenStep(0);
    const t1 = setTimeout(() => setGenStep(1), 2500);
    const t2 = setTimeout(() => setGenStep(2), 8000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [generating]);

  useEffect(() => {
    setRecentMission(loadActiveMission());
    let cancelled = false;
    initLiff().then(async (res) => {
      if (cancelled) return;
      if (res.redirecting) {
        setLoadingUser(false);
        return;
      }
      const activeUserHash = res.userHash || getStoredUserHash() || 'u_demo_guest';
      setUserHash(activeUserHash);
      try {
        const user = await getUser(activeUserHash);
        if (!cancelled && user?.varkMode) {
          setVarkMode(user.varkMode);
        }
      } catch {
        // Allow local testing even if onboarding wasn't run yet
      } finally {
        if (!cancelled) setLoadingUser(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleVarkSwitch = async (nextMode: VarkMode) => {
    setVarkMode(nextMode);
    if (!userHash) return;
    setSwitchingVark(true);
    try {
      await updateVark(userHash, nextMode);
    } catch {
      // Keep optimistic UI if user hasn't onboarded in D1 yet
    } finally {
      setSwitchingVark(false);
    }
  };

  const handleGenerate = async () => {
    if (generating) return;
    setError(null);
    setGenerating(true);
    window.scrollTo({ top: 0, behavior: 'instant' });

    const activeCustom = customTopic.trim();
    const topicIdToSend = activeCustom
      ? undefined
      : selectedTopicId;
    const activeUserHash = userHash || getStoredUserHash() || 'u_demo_guest';

    try {
      const mission = await generateMission({
        userHash: activeUserHash,
        topicId: topicIdToSend,
        customTopic: activeCustom || undefined,
        searchQuery: activeCustom || undefined,
        varkMode,
        preferredTemplate:
          templateChoice === 'auto' ? undefined : templateChoice,
        preferredFormat:
          formatChoice === 'auto' ? undefined : formatChoice,
      });

      if (!mission.safetyPassed) {
        setError(
          mission.safetyReason ||
            'หัวข้อนี้ยังทำเป็นบทเรียนให้ไม่ได้ ลองเลือกเรื่องอื่นนะ'
        );
        return;
      }

      saveActiveRoadmapContext(null);
      saveActiveMission(mission);
      router.push(mission.route);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'ยังเปิดบทเรียนไม่ได้ ลองอีกครั้งนะ'
      );
    } finally {
      setGenerating(false);
    }
  };

  const customTitle = customTopic.trim();
  const selectedTopic = PRESET_TOPICS.find((topic) => topic.id === selectedTopicId);
  const roadmapHref = customTitle
    ? `/roadmap?topicTitle=${encodeURIComponent(customTitle)}`
    : `/roadmap?topicId=${encodeURIComponent(selectedTopicId)}&topicTitle=${encodeURIComponent(
        selectedTopic?.title || ''
      )}`;
  const styleSummary = [
    VARK_OPTIONS.find((opt) => opt.mode === varkMode)?.label,
    formatChoice !== 'auto' ? EPISODE_FORMAT_META[formatChoice].thaiLabel : null,
    templateChoice !== 'auto'
      ? TEMPLATE_OPTIONS.find((opt) => opt.value === templateChoice)?.label
      : null,
  ]
    .filter(Boolean)
    .join(' · ');

  if (generating) {
    return (
      <AppShell title={customTitle || selectedTopic?.title} varkMode={varkMode}>
        <div role="status" className="lesson-stage space-y-5">
          <StarCharacter
            mood="thinking"
            size="lg"
            motion="loop"
            speech="กำลังจัดบทเรียนให้ รอประมาณ 10-20 วินาทีนะ"
          />
          <ol className={`${LESSON_CARD} space-y-1`}>
            {GENERATION_STEPS.map((text, idx) => {
              const done = idx < genStep;
              const active = idx === genStep;
              return (
                <li key={text} className="flex min-h-[44px] items-center gap-3">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold ${
                      done
                        ? 'bg-brand-tint text-brand-strong'
                        : active
                          ? 'bg-brand text-white'
                          : 'border border-line-strong text-muted-strong'
                    }`}
                  >
                    {done ? (
                      <Check className="h-4 w-4" aria-hidden="true" />
                    ) : active ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      idx + 1
                    )}
                  </span>
                  <span
                    className={`text-[15px] ${active ? 'font-bold text-ink' : 'text-muted-strong'}`}
                  >
                    {text}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="วันนี้อยากรู้เรื่องอะไร"
      subtitle="เลือกมา 1 เรื่อง ใช้เวลาแค่ 3 นาที"
      varkMode={varkMode}
      onVarkChange={(mode) => setVarkMode(mode)}
    >
      <div className="space-y-6">
        {recentMission && (
          <button
            type="button"
            onClick={() => router.push(recentMission.route)}
            className="pressable flex w-full items-center gap-3 rounded-[20px] bg-brand-tint p-4 text-left cursor-pointer"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-accent">
              <Play className="h-5 w-5 fill-current" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold text-brand-strong">เรียนต่อจากเดิม</span>
              <span className="block truncate text-base font-bold text-ink">
                {recentMission.roadmapStepTitle || recentMission.tags['[[TOPIC_TITLE]]']}
              </span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
          </button>
        )}

        <section aria-labelledby="topics-title" className="space-y-3">
          <h2 id="topics-title" className="text-xl font-bold leading-[1.35] text-ink">
            เรื่องชวนสงสัย
          </h2>
          <ul className="divide-y divide-line border-y border-line">
            {PRESET_TOPICS.map((topic) => {
              const selected = !customTitle && selectedTopicId === topic.id;
              return (
                <li key={topic.id}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setCustomTopic('');
                      setSelectedTopicId(topic.id);
                    }}
                    className="pressable flex w-full items-start gap-3 py-4 text-left cursor-pointer"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-[17px] font-semibold leading-[1.6] text-ink">
                        <span className={selected ? 'marker' : undefined}>
                          {topic.hookQuestion || topic.title}
                        </span>
                      </span>
                      <span className="mt-1 block text-[13px] leading-relaxed text-muted-strong">
                        {topic.title}
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                        selected ? 'bg-brand text-white' : 'border-2 border-line-strong'
                      }`}
                    >
                      {selected && <Check className="h-4 w-4" />}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="space-y-3">
          <label htmlFor="custom-topic" className="block text-xl font-bold leading-[1.35] text-ink">
            หรือพิมพ์เรื่องที่อยากรู้เอง
          </label>
          <div className="relative">
            <input
              id="custom-topic"
              type="text"
              enterKeyHint="go"
              maxLength={CUSTOM_TOPIC_MAX}
              value={customTopic}
              onChange={(e) => setCustomTopic(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing && customTitle) {
                  e.preventDefault();
                  handleGenerate();
                }
              }}
              placeholder="เช่น ทำไมง่วงหลังกินข้าว"
              className={`min-h-[52px] w-full rounded-[14px] border-2 bg-white py-3 pl-4 pr-12 text-base text-ink placeholder:text-muted focus:border-brand focus:outline-none focus:ring-[3px] focus:ring-brand-tint ${
                customTitle ? 'border-brand' : 'border-line'
              }`}
            />
            {customTopic && (
              <button
                type="button"
                onClick={() => setCustomTopic('')}
                aria-label="ล้างข้อความ"
                className="pressable absolute right-1 top-1 flex h-11 w-11 items-center justify-center rounded-full text-muted-strong cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {CUSTOM_TOPIC_SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                aria-pressed={customTitle === suggestion}
                onClick={() => setCustomTopic(suggestion)}
                className={chipClass(customTitle === suggestion)}
              >
                {suggestion}
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-[20px] border border-line bg-white">
          <button
            type="button"
            onClick={() => setShowTemplatePicker((prev) => !prev)}
            aria-expanded={showTemplatePicker}
            className="pressable flex min-h-[60px] w-full items-center gap-3 rounded-[20px] px-4 py-3 text-left cursor-pointer"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold text-ink">วิธีเรียน</span>
              <span className="block text-[13px] text-muted-strong">{styleSummary}</span>
            </span>
            {(loadingUser || switchingVark) && (
              <Loader2 className="h-4 w-4 animate-spin text-muted-strong" aria-hidden="true" />
            )}
            <ChevronDown
              className={`lesson-chevron h-5 w-5 shrink-0 text-muted-strong ${
                showTemplatePicker ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>
          {showTemplatePicker && (
            <div className="lesson-fade space-y-4 border-t border-line p-4">
              <div role="group" aria-labelledby="vark-label" className="space-y-2">
                <p id="vark-label" className="text-[13px] font-semibold text-muted-strong">
                  ถนัดแบบไหน
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {VARK_OPTIONS.map(({ mode, label, icon: Icon }) => (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={varkMode === mode}
                      onClick={() => handleVarkSwitch(mode)}
                      className={`${chipClass(varkMode === mode)} gap-2`}
                    >
                      <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden={true} />
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div role="group" aria-labelledby="format-label" className="space-y-2">
                <p id="format-label" className="text-[13px] font-semibold text-muted-strong">
                  วิธีเล่าเรื่อง
                </p>
                <div className="flex flex-wrap gap-2">
                  {FORMAT_OPTIONS.map(({ value, label }) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={formatChoice === value}
                      onClick={() => setFormatChoice(value)}
                      className={chipClass(formatChoice === value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div role="group" aria-labelledby="template-label" className="space-y-2">
                <p id="template-label" className="text-[13px] font-semibold text-muted-strong">
                  รูปแบบบทเรียน
                </p>
                <div className="flex flex-wrap gap-2">
                  {TEMPLATE_OPTIONS.map(({ value, label }) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={templateChoice === value}
                      onClick={() => setTemplateChoice(value)}
                      className={chipClass(templateChoice === value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>

        <Link href={roadmapHref} className={SECONDARY_BUTTON}>
          <MapIcon className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>เรียนเรื่องนี้ทีละด่าน</span>
        </Link>

        {/* Docked on top of the bottom menu. */}
        <div className="sticky bottom-[var(--nav-space)] z-30 -mx-4 -mb-6 space-y-2 border-t border-line bg-white px-4 py-3">
          {error && (
            <p
              role="alert"
              className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] leading-relaxed text-rose-700"
            >
              {error}
            </p>
          )}
          <button type="button" onClick={handleGenerate} className={PRIMARY_BUTTON}>
            <Play className="h-5 w-5 shrink-0 fill-current" aria-hidden="true" />
            <span>เริ่มเรียน 3 นาที</span>
          </button>
        </div>
      </div>
    </AppShell>
  );
}
