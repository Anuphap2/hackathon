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
  SearchCheck,
  ShieldCheck,
  Sliders,
  Sparkles,
  Wrench,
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
  initLiff,
  loadActiveMission,
  saveActiveMission,
} from '@/lib/liff-client';

const VARK_OPTIONS: {
  mode: VarkMode;
  label: string;
  short: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { mode: 'V', label: 'สายดูภาพ', short: 'แผนภาพ/กราฟ', icon: Eye },
  { mode: 'A', label: 'สายฟังเล่า', short: 'ฟังสรุปสั้น', icon: Headphones },
  { mode: 'R', label: 'สายอ่านสรุป', short: 'สรุป 3 บรรทัด', icon: BookOpen },
  { mode: 'K', label: 'สายลองทำจริง', short: 'เกม/ทดลอง', icon: Wrench },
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
    PRESET_TOPICS[0]?.id || 'ai-prompting'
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
      if (res.error || res.redirecting || !res.userHash) {
        setLoadingUser(false);
        return;
      }
      setUserHash(res.userHash);
      try {
        const user = await getUser(res.userHash);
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

    try {
      const mission = await generateMission({
        userHash: userHash || 'u_demo_guest',
        topicId: topicIdToSend,
        customTopic: activeCustom || undefined,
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
      <div className="space-y-5">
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

        {/* Active VARK Mode Switcher */}
        <section className="rounded-2xl border border-line bg-white p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-ink">
              <Sparkles className="w-4 h-4 text-brand" />
              <span>รูปแบบการเรียนของคุณ (สลับได้ตลอด)</span>
            </div>
            {(loadingUser || switchingVark) && (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-muted" />
            )}
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {VARK_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = varkMode === opt.mode;
              return (
                <button
                  key={opt.mode}
                  type="button"
                  onClick={() => handleVarkSwitch(opt.mode)}
                  className={`flex flex-col items-center justify-center rounded-xl border py-2 px-1 transition-colors cursor-pointer ${
                    active
                      ? 'border-brand bg-brand/10 text-brand-strong'
                      : 'border-line bg-surface text-muted-strong hover:border-ink/30'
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

        {/* Preset Curiosity Episode Cards */}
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
                  className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                    selected
                      ? 'border-brand bg-white ring-2 ring-brand/20 shadow-xs'
                      : 'border-line bg-white/80 hover:border-ink/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {formatMeta && (
                        <span className="inline-flex items-center rounded-full bg-brand/10 border border-brand-line px-2 py-0.5 text-[10px] font-bold text-brand-strong">
                          {formatMeta.label}
                        </span>
                      )}
                      <span className="inline-flex items-center rounded-full bg-surface border border-line px-2 py-0.5 text-[10px] font-semibold text-muted-strong">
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

        {/* Custom Topic Input */}
        <section className="rounded-2xl border border-line bg-white p-4 space-y-2">
          <label
            htmlFor="custom-topic"
            className="block text-xs font-bold text-ink"
          >
            หรือพิมพ์เรื่องที่คุณกำลังสงสัยอยากรู้ใน 3 นาที
          </label>
          <input
            id="custom-topic"
            type="text"
            value={customTopic}
            onChange={(e) => setCustomTopic(e.target.value)}
            placeholder="เช่น ทำไมท้องฟ้าสีฟ้า, SQL JOIN ต่างกันยังไง..."
            className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-xs text-ink placeholder:text-muted focus:outline-none focus:border-brand"
          />
        </section>

        {/* Optional Experience & Template Override (Collapsed by default) */}
        <section className="rounded-2xl border border-line bg-white overflow-hidden">
          <button
            type="button"
            onClick={() => setShowTemplatePicker((prev) => !prev)}
            aria-expanded={showTemplatePicker}
            className="w-full flex items-center justify-between gap-2 px-4 py-3 text-xs font-bold text-ink hover:bg-surface transition-colors cursor-pointer"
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
            <div className="px-4 pb-4 pt-2 border-t border-line/70 space-y-3">
              <div>
                <p className="text-[11px] font-bold text-muted-strong mb-1.5">
                  สไตล์การเล่า (Episode Format)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setFormatChoice('auto')}
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                      formatChoice === 'auto'
                        ? 'border-brand bg-brand text-white'
                        : 'border-line bg-surface text-ink hover:border-ink/30'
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
                        className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                          active
                            ? 'border-brand bg-brand text-white'
                            : 'border-line bg-surface text-ink hover:border-ink/30'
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
                        className={`rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-brand bg-brand text-white'
                            : 'border-line bg-surface text-ink hover:border-ink/30'
                        }`}
                      >
                        <p className="text-xs font-bold">{tpl.label}</p>
                        <p
                          className={`text-[10px] mt-0.5 ${
                            active ? 'text-zinc-300' : 'text-muted'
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
          <div className="rounded-2xl border border-accent-line bg-accent-tint p-3.5 flex items-start gap-2.5 text-xs text-ink">
            <AlertTriangle className="w-4 h-4 text-brand shrink-0 mt-0.5" />
            <p className="leading-relaxed">{error}</p>
          </div>
        )}

        {recentMission && (
          <section className="rounded-2xl border border-brand-line bg-white p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/12 px-2.5 py-0.5 text-[10px] font-bold text-brand-strong">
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

        <div className="rounded-2xl border border-line bg-surface px-3.5 py-2.5 flex items-start gap-2 text-[11px] text-muted-strong leading-relaxed">
          <SearchCheck className="w-4 h-4 text-brand shrink-0 mt-0.5" />
          <span>
            <strong className="text-ink">เนื้อหาจากแหล่งความรู้ที่เชื่อถือได้:</strong>{' '}
            น้องดาวจะค้นหาข้อมูลน่าเชื่อถือมาสรุปเป็นบทเรียน 3 นาที พร้อมลิงก์ให้คุณกดอ่านต่อได้ทุกบทเรียน
          </span>
        </div>

        {generating ? (
          <div className="rounded-2xl border border-brand/35 bg-white p-4 shadow-xs space-y-3">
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
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-brand hover:bg-brand-strong disabled:opacity-60 text-white font-bold text-sm px-4 py-4 shadow-sm transition-colors cursor-pointer min-h-[44px]"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>เริ่ม Episode 3 นาทีเลย</span>
            </button>
            <Link
              href={
                customTopic.trim()
                  ? `/roadmap?topicTitle=${encodeURIComponent(customTopic.trim())}`
                  : `/roadmap?topicId=${encodeURIComponent(selectedTopicId)}`
              }
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-line bg-white hover:border-brand text-ink font-bold text-xs px-4 py-3 transition-colors min-h-[44px]"
            >
              <Compass className="w-4 h-4 text-brand" />
              <span>ดูแผนการเรียนทีละขั้น</span>
            </Link>
          </div>
        )}
      </div>
    </AppShell>
  );
}
