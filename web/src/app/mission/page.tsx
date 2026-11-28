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
import type { MissionTagPayload, TemplateType, VarkMode } from '@/lib/api';
import {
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
      title="ภารกิจ 3 นาทีวันนี้"
      subtitle="เลือกหัวข้อที่อยากเริ่ม — น้องดาวช่วยจัดบทเรียน 3 นาทีให้"
      varkMode={varkMode}
      onVarkChange={(mode) => setVarkMode(mode)}
    >
      <div className="space-y-5">
        {/* Companion Character & Streak */}
        <div className="px-1">
          <StarCharacter
            mood={generating ? 'thinking' : error ? 'encourage' : 'idle'}
            streakCount={streakCount}
            size="md"
            speech={
              error && !generating
                ? 'ไม่เป็นไรนะ ระบบสะดุดนิดหน่อย ลองกดเริ่มอีกครั้งได้เลย'
                : streakCount > 0
                ? `สุดยอด! คุณเรียนต่อเนื่องมา ${streakCount} วันแล้ว วันนี้มาต่อยอดอีก 3 นาทีกัน!`
                : 'สวัสดี! เลือกหัวข้อที่สนใจด้านล่าง แล้วมาเริ่มก้าวแรกใน 3 นาทีกันเลย'
            }
          />
        </div>

        {/* Active VARK Mode Switcher */}
        <section className="rounded-2xl border border-line bg-white p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-ink">
              <Sparkles className="w-4 h-4 text-brand" />
              <span>สไตล์การเรียน VARK ของคุณ (สลับได้ตลอด)</span>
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

        {/* Preset Topic Cards */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-xs font-bold uppercase tracking-wide text-muted-strong flex items-center gap-1.5">
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>4 หัวข้อแนะนำพร้อมเล่นทันที</span>
            </h2>
            <span className="text-[11px] text-muted flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>~3 นาที</span>
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            {PRESET_TOPICS.map((topic) => {
              const selected =
                !customTopic.trim() && selectedTopicId === topic.id;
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
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="inline-flex items-center rounded-full bg-surface border border-line px-2 py-0.5 text-[10px] font-semibold text-muted-strong">
                      {topic.category}
                    </span>
                    <span className="text-[11px] font-semibold text-brand-strong">
                      {topic.estimatedMin} นาที
                    </span>
                  </div>
                  <p className="text-sm font-bold text-ink leading-snug">
                    {topic.title}
                  </p>
                  <p className="text-xs text-muted-strong mt-1 leading-relaxed">
                    {topic.subtitle}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Custom Topic Input */}
        {(() => {
          const hasCustomTopic = customTopic.trim().length > 0;
          return (
            <section
              className={`rounded-2xl border p-4 space-y-3 transition-all ${
                hasCustomTopic
                  ? 'border-brand bg-white ring-2 ring-brand/20 shadow-xs'
                  : 'border-line bg-white'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="custom-topic"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-ink"
                  >
                    <Wand2 className="w-4 h-4 text-brand shrink-0" />
                    <span>หรือพิมพ์หัวข้อที่อยากเริ่มเรียนเอง</span>
                  </label>
                  {hasCustomTopic && (
                    <span className="inline-flex items-center rounded-full bg-brand-tint px-2 py-0.5 text-[10px] font-bold text-brand">
                      กำลังใช้หัวข้อนี้
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-muted-strong leading-relaxed">
                  ระบบจะค้นหาข้อมูลจากแหล่งที่น่าเชื่อถือและย่อยเป็นบทเรียน 3 นาทีตามสไตล์ VARK ของคุณ
                </p>
              </div>

              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-muted absolute left-3.5 pointer-events-none" />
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
                  placeholder="เช่น วิธีออมเงินฉุกเฉิน, ดูแลสุขภาพการนอน, จัดเวลาอ่านหนังสือ..."
                  className={`w-full rounded-xl border border-line bg-surface pl-9 py-2.5 text-xs text-ink placeholder:text-muted focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all ${
                    hasCustomTopic ? 'pr-28' : 'pr-3.5'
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
                      className="inline-flex items-center gap-1 rounded-lg bg-brand hover:bg-brand-strong disabled:opacity-50 text-white text-[11px] font-bold px-2.5 py-1.5 transition-colors cursor-pointer"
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

              <div className="space-y-1.5">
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
                        className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors cursor-pointer ${
                          isPicked
                            ? 'border-brand bg-brand-tint text-brand font-bold'
                            : 'border-line bg-surface text-muted-strong hover:border-brand/50 hover:text-ink font-medium'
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

        {/* Optional Template Override (Collapsed by default) */}
        <section className="rounded-2xl border border-line bg-white overflow-hidden">
          <button
            type="button"
            onClick={() => setShowTemplatePicker((prev) => !prev)}
            aria-expanded={showTemplatePicker}
            className="w-full flex items-center justify-between gap-2 px-4 py-3 text-xs font-bold text-ink hover:bg-surface transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-muted-strong" />
              <span>ปรับรูปแบบบทเรียนเอง (ไม่บังคับ)</span>
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted">
              {templateChoice !== 'auto' && (
                <span className="text-brand-strong font-semibold">
                  {TEMPLATE_OPTIONS.find((t) => t.value === templateChoice)?.label}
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
            <div className="px-4 pb-4 pt-1 border-t border-line/70">
              <div className="grid grid-cols-2 gap-2 pt-2">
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
              <span>เริ่มภารกิจ 3 นาทีเลย</span>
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
