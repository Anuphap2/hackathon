'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  Eye,
  Headphones,
  LayoutGrid,
  Loader2,
  Play,
  Search,
  SearchCheck,
  ShieldCheck,
  Sliders,
  Sparkles,
  Wand2,
  Wrench,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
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
  short: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { mode: 'V', label: 'V · สายดูภาพ', short: 'แผนภาพ/กราฟ', icon: Eye },
  { mode: 'A', label: 'A · สายฟังเล่า', short: 'ฟังสรุปสั้น', icon: Headphones },
  { mode: 'R', label: 'R · สายอ่านสรุป', short: 'สรุป 3 บรรทัด', icon: BookOpen },
  { mode: 'K', label: 'K · สายลองทำจริง', short: 'เกม/ทดลอง', icon: Wrench },
];

const TEMPLATE_OPTIONS: {
  value: 'auto' | TemplateType;
  label: string;
  desc: string;
}[] = [
  { value: 'auto', label: 'จัดให้อัตโนมัติ', desc: 'เลือกแบบที่เหมาะกับสไตล์คุณให้เลย' },
  { value: 'matching', label: 'เกมจับคู่', desc: 'จับคู่คำตอบ + ด่านทดสอบสนุกๆ' },
  { value: 'visual', label: 'ภาพเคลื่อนไหว', desc: 'ดูภาพประกอบ + ลองปรับค่า' },
  { value: 'read', label: 'สรุปอ่านง่าย', desc: 'สรุปสั้น 3 บรรทัด + กดฟังได้' },
  { value: 'audio', label: 'ฟังเล่าเรื่อง', desc: 'ให้น้องดาวเล่าให้ฟังสบายๆ' },
];

const GENERATION_STEPS = [
  'กำลังเช็กหัวข้อให้เหมาะกับการเรียน...',
  'กำลังหาข้อมูลน่าเชื่อถือมาสรุปให้...',
  'กำลังจัดบทเรียน 3 นาทีให้คุณ...',
];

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
  const [streakCount, setStreakCount] = useState<number>(0);

  useEffect(() => {
    if (!generating) {
      setGenStep(0);
      return;
    }
    setGenStep(0);
    const t1 = setTimeout(() => setGenStep(1), 600);
    const t2 = setTimeout(() => setGenStep(2), 2100);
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
          setStreakCount(user.streakCount ?? 0);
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

  const handleGenerate = async (overrideTopicId?: string) => {
    if (generating) return;
    setError(null);
    setGenerating(true);

    const activeCustom = customTopic.trim();
    const topicIdToSend = activeCustom
      ? undefined
      : overrideTopicId || selectedTopicId;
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
            'หัวข้อนี้ไม่ผ่านการตรวจสอบความปลอดภัย กรุณาลองเลือกหัวข้อการเรียนรู้อื่น'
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
          : 'ไม่สามารถสร้างภารกิจได้ กรุณาลองใหม่'
      );
    } finally {
      setGenerating(false);
    }
  };

  return (
    <AppShell
      title="1st-ep · 3 Minutes to Spark Curiosity"
      subtitle="เลือก 1 ตอนเพื่อจุดประกายความอยากรู้ใน 3 นาที"
      varkMode={varkMode}
      onVarkChange={(mode) => setVarkMode(mode)}
    >
      <div className="space-y-6">
        {/* 1st-ep Brand Banner */}
        <div className="rounded-2xl overflow-hidden shadow-2xs bg-white">
          <img
            src="/images/banner.png"
            alt="1st-ep — เพื่อนคู่เรียน 3 นาทีใน LINE OA"
            className="w-full h-auto block object-cover"
          />
        </div>

        {/* Companion Character & Curiosity Greeting */}
        <div className="px-1">
          <StarCharacter
            mood={generating ? 'thinking' : error ? 'encourage' : 'idle'}
            streakCount={streakCount}
            size="md"
            speech={
              error && !generating
                ? 'ไม่เป็นไรนะ ระบบสะดุดนิดหน่อย ลองกดเริ่มอีกครั้งได้เลย'
                : 'สวัสดี! เลือก 1 ตอนที่สะกิดใจด้านล่าง — ไม่ต้องเรียนจบคอร์ส แค่ 3 นาทีให้ได้คำถามใหม่ที่อยากไปค้นต่อ!'
            }
          />
        </div>

        {/* Active VARK Mode Switcher (borderless) */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-ink">
              <Sparkles className="w-4 h-4 text-brand" />
              <span>สไตล์การเรียน VARK ของคุณ (สลับได้ตลอด)</span>
            </div>
            {(loadingUser || switchingVark) && (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-muted" />
            )}
          </div>

          <div className="grid grid-cols-4 gap-2">
            {VARK_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = varkMode === opt.mode;
              return (
                <button
                  key={opt.mode}
                  type="button"
                  onClick={() => handleVarkSwitch(opt.mode)}
                  className={`flex flex-col items-center justify-center rounded-2xl py-2.5 px-1.5 transition-all cursor-pointer ${
                    active
                      ? 'bg-brand-tint text-brand-strong ring-2 ring-brand/25 shadow-2xs'
                      : 'bg-white text-muted-strong shadow-2xs hover:bg-white/80 hover:text-ink'
                  }`}
                >
                  <Icon className="w-4 h-4 mb-1" />
                  <span className="text-[11px] font-bold leading-tight">{opt.label}</span>
                  <span className="text-[10px] truncate max-w-full opacity-80">
                    {opt.short}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Preset Curiosity Episode Cards (borderless) */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-xs font-bold text-ink flex items-center gap-1.5">
              <LayoutGrid className="w-3.5 h-3.5 text-brand" />
              <span>เลือก Episode ชวนสงสัย (180 วินาที)</span>
            </h2>
            <span className="text-[11px] text-muted flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>Hook → Explore → Challenge → Spark</span>
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            {PRESET_TOPICS.map((topic) => {
              const selected =
                !customTopic.trim() && selectedTopicId === topic.id;
              const formatMeta = topic.episodeFormat
                ? EPISODE_FORMAT_META[topic.episodeFormat]
                : null;
              return (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => {
                    setCustomTopic('');
                    setSelectedTopicId(topic.id);
                  }}
                  className={`rounded-2xl p-4 text-left transition-all cursor-pointer ${
                    selected
                      ? 'bg-white ring-2 ring-brand/30 shadow-sm'
                      : 'bg-white/85 shadow-2xs hover:bg-white hover:shadow-xs'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {formatMeta && (
                        <span className="inline-flex items-center rounded-full bg-brand/10 px-2.5 py-0.5 text-[10px] font-bold text-brand-strong">
                          {formatMeta.label}
                        </span>
                      )}
                      <span className="inline-flex items-center rounded-full bg-surface-2 px-2.5 py-0.5 text-[10px] font-semibold text-muted-strong">
                        {topic.category}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-brand-strong shrink-0">
                      {topic.estimatedMin} นาที
                    </span>
                  </div>
                  <p className="text-sm font-bold text-ink leading-snug">
                    {topic.hookQuestion || topic.title}
                  </p>
                  <p className="text-xs text-muted-strong mt-1 leading-relaxed">
                    {topic.title}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Custom Topic Input (borderless) */}
        {(() => {
          const hasCustomTopic = customTopic.trim().length > 0;
          return (
            <section className="space-y-2.5">
              <div className="space-y-0.5 px-0.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="custom-topic"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-ink"
                  >
                    <Wand2 className="w-4 h-4 text-brand shrink-0" />
                    <span>หรือพิมพ์เรื่องที่คุณกำลังสงสัยอยากรู้ใน 3 นาที</span>
                  </label>
                  {hasCustomTopic && (
                    <span className="inline-flex items-center rounded-full bg-brand-tint px-2 py-0.5 text-[10px] font-bold text-brand">
                      กำลังใช้หัวข้อนี้
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-muted-strong leading-relaxed">
                  ระบบจะค้นหาข้อมูลจากแหล่งที่น่าเชื่อถือและจัดจังหวะ 3 นาทีให้คุณทดลองและค้นต่อ
                </p>
              </div>

              <div className="relative flex items-center">
                <Search className="w-4 h-4 text-muted absolute left-3.5 pointer-events-none" />
                <input
                  id="custom-topic"
                  type="text"
                  maxLength={CUSTOM_TOPIC_MAX}
                  value={customTopic}
                  onChange={(e) => setCustomTopic(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && hasCustomTopic && !generating) {
                      e.preventDefault();
                      handleGenerate();
                    }
                  }}
                  placeholder="เช่น วิธีออมเงินฉุกเฉิน, ทำไมง่วงหลังกินข้าว, จัดเวลาอ่านหนังสือ..."
                  className={`w-full rounded-2xl bg-white pl-10 py-3 text-xs text-ink placeholder:text-muted shadow-2xs focus:outline-none focus:ring-2 focus:ring-brand/30 transition-all ${
                    hasCustomTopic ? 'pr-28 ring-2 ring-brand/25 shadow-xs' : 'pr-4'
                  }`}
                />
                {hasCustomTopic && (
                  <div className="absolute right-1.5 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setCustomTopic('')}
                      aria-label="ล้างหัวข้อที่พิมพ์"
                      className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-surface-2 transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={generating}
                      onClick={() => handleGenerate()}
                      className="inline-flex items-center gap-1 rounded-xl bg-brand hover:bg-brand-strong disabled:opacity-50 text-white text-[11px] font-bold px-2.5 py-1.5 transition-colors cursor-pointer"
                    >
                      {generating ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <>
                          <span>เริ่มเลย</span>
                          <ArrowRight className="w-3 h-3" />
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-1.5 px-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold text-muted">
                    ลองแตะหัวข้อตัวอย่าง:
                  </span>
                  {customTopic.length >= 60 && (
                    <span className="text-[10px] text-muted tabular-nums">
                      {customTopic.length}/{CUSTOM_TOPIC_MAX} ตัวอักษร
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {CUSTOM_TOPIC_SUGGESTIONS.map((suggestion) => {
                    const isPicked = customTopic.trim() === suggestion;
                    return (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => setCustomTopic(suggestion)}
                        className={`rounded-full px-3 py-1.5 text-[11px] transition-all cursor-pointer ${
                          isPicked
                            ? 'bg-brand-tint text-brand font-bold ring-1 ring-brand/25'
                            : 'bg-white text-muted-strong shadow-2xs hover:text-ink hover:shadow-xs font-medium'
                        }`}
                      >
                        {suggestion}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          );
        })()}

        {/* Optional Experience & Template Override (borderless, collapsed by default) */}
        <section className="rounded-2xl bg-white/85 shadow-2xs overflow-hidden">
          <button
            type="button"
            onClick={() => setShowTemplatePicker((prev) => !prev)}
            aria-expanded={showTemplatePicker}
            className="w-full flex items-center justify-between gap-2 px-4 py-3 text-xs font-bold text-ink hover:bg-white transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-muted-strong" />
              <span>ปรับสไตล์ Episode และรูปแบบเอง (ไม่บังคับ)</span>
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted">
              {(templateChoice !== 'auto' || formatChoice !== 'auto') && (
                <span className="text-brand-strong font-semibold">
                  {[
                    formatChoice !== 'auto' ? EPISODE_FORMAT_META[formatChoice].label : null,
                    templateChoice !== 'auto'
                      ? TEMPLATE_OPTIONS.find((t) => t.value === templateChoice)?.label
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              )}
              <ChevronDown
                className={`w-4 h-4 transition-transform ${
                  showTemplatePicker ? 'rotate-180' : ''
                }`}
              />
            </span>
          </button>
          {showTemplatePicker && (
            <div className="px-4 pb-4 pt-1 space-y-3">
              <div>
                <p className="text-[11px] font-bold text-muted-strong mb-1.5">
                  สไตล์การเล่า (Episode Format)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setFormatChoice('auto')}
                    className={`rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                      formatChoice === 'auto'
                        ? 'bg-brand text-white shadow-xs'
                        : 'bg-surface text-ink hover:bg-surface-2'
                    }`}
                  >
                    เลือกให้อัตโนมัติ
                  </button>
                  {(Object.keys(EPISODE_FORMAT_META) as EpisodeFormat[]).map((fmt) => {
                    const active = formatChoice === fmt;
                    return (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setFormatChoice(fmt)}
                        className={`rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                          active
                            ? 'bg-brand text-white shadow-xs'
                            : 'bg-surface text-ink hover:bg-surface-2'
                        }`}
                      >
                        {EPISODE_FORMAT_META[fmt].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-[11px] font-bold text-muted-strong mb-1.5">
                  รูปแบบการเล่น (Interactive Engine)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {TEMPLATE_OPTIONS.map((tpl) => {
                    const active = templateChoice === tpl.value;
                    return (
                      <button
                        key={tpl.value}
                        type="button"
                        onClick={() => setTemplateChoice(tpl.value)}
                        className={`rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-brand text-white shadow-xs'
                            : 'bg-surface text-ink hover:bg-surface-2'
                        }`}
                      >
                        <p className="text-xs font-bold">{tpl.label}</p>
                        <p
                          className={`text-[10px] mt-0.5 ${
                            active ? 'text-white/80' : 'text-muted'
                          }`}
                        >
                          {tpl.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </section>

        {error && (
          <div className="rounded-2xl bg-accent-tint p-3.5 flex items-start gap-2.5 text-xs text-ink">
            <AlertTriangle className="w-4 h-4 text-brand shrink-0 mt-0.5" />
            <p className="leading-relaxed">{error}</p>
          </div>
        )}

        {recentMission && (
          <section className="rounded-2xl bg-brand-tint/55 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-0.5 text-[10px] font-bold text-brand-strong">
                <SearchCheck className="w-3 h-3" />
                <span>บทเรียนล่าสุด</span>
              </span>
              <button
                type="button"
                onClick={() => router.push(recentMission.route)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-strong hover:underline cursor-pointer"
              >
                <span>เล่นภารกิจล่าสุดต่อ</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            <p className="text-xs font-bold text-ink truncate">
              {recentMission.tags['[[TOPIC_TITLE]]']}
            </p>
          </section>
        )}

        <div className="px-1 flex items-start gap-2 text-[11px] text-muted-strong leading-relaxed">
          <SearchCheck className="w-4 h-4 text-brand shrink-0 mt-0.5" />
          <span>
            <strong className="text-ink">เนื้อหาจากแหล่งความรู้ที่เชื่อถือได้:</strong>{' '}
            น้องดาวจะค้นหาข้อมูลน่าเชื่อถือมาสรุปเป็นบทเรียน 3 นาที พร้อมลิงก์ให้คุณกดอ่านต่อได้ทุกบทเรียน
          </span>
        </div>

        {generating ? (
          <div className="rounded-2xl bg-white p-4 shadow-xs space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-brand-strong">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span>น้องดาวกำลังจัดบทเรียน 3 นาทีให้คุณ...</span>
            </div>
            <div className="space-y-2">
              {GENERATION_STEPS.map((stepText, idx) => {
                const done = idx < genStep;
                const active = idx === genStep;
                return (
                  <div
                    key={stepText}
                    className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs transition-colors ${
                      active
                        ? 'bg-brand/10 text-ink font-semibold'
                        : done
                          ? 'bg-surface text-brand-strong'
                          : 'bg-surface/60 text-subtle'
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="w-4 h-4 text-brand shrink-0" />
                    ) : active ? (
                      <Loader2 className="w-4 h-4 text-brand animate-spin shrink-0" />
                    ) : (
                      <ShieldCheck className="w-4 h-4 text-subtle-line shrink-0" />
                    )}
                    <span>{stepText}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={generating}
              onClick={() => handleGenerate()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-brand hover:bg-brand-strong disabled:opacity-60 text-white font-bold text-sm px-4 py-4 shadow-sm transition-colors cursor-pointer min-h-[48px]"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>เริ่มเรียน (3 นาที)</span>
            </button>
            <div className="text-center pt-0.5">
              <Link
                href={
                  customTopic.trim()
                    ? `/roadmap?topicTitle=${encodeURIComponent(customTopic.trim())}`
                    : `/roadmap?topicId=${encodeURIComponent(selectedTopicId)}&topicTitle=${encodeURIComponent(
                        PRESET_TOPICS.find((t) => t.id === selectedTopicId)?.title || ''
                      )}`
                }
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-brand transition-colors"
              >
                <Compass className="w-3.5 h-3.5 text-brand" />
                <span>ดูแผนการเรียนทีละขั้น</span>
              </Link>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
