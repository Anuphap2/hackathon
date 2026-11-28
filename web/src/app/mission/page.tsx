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
        <section className="rounded-2xl border border-[#E7E1D4] bg-white p-4 shadow-xs">
          <StarCharacter
            mood={generating ? 'thinking' : 'idle'}
            streakCount={streakCount}
            size="sm"
            speech={
              streakCount > 0
                ? `สุดยอด! คุณเรียนต่อเนื่องมา ${streakCount} วันแล้ว วันนี้มาต่อยอดอีก 3 นาทีกัน!`
                : 'สวัสดี! เลือกหัวข้อที่สนใจด้านล่าง แล้วมาเริ่มก้าวแรกใน 3 นาทีกันเลย'
            }
          />
        </section>

        {/* Active VARK Mode Switcher */}
        <section className="rounded-2xl border border-[#E7E1D4] bg-white p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#18181B]">
              <Sparkles className="w-4 h-4 text-[#F59E0B]" />
              <span>รูปแบบการเรียนของคุณ (สลับได้ตลอด)</span>
            </div>
            {(loadingUser || switchingVark) && (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#71717A]" />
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
                      ? 'border-[#06C755] bg-[#06C755]/10 text-[#05A847]'
                      : 'border-[#E7E1D4] bg-[#FAF8F5] text-[#52525B] hover:border-[#18181B]/30'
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
            <h2 className="text-xs font-bold uppercase tracking-wide text-[#52525B] flex items-center gap-1.5">
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>4 หัวข้อแนะนำพร้อมเล่นทันที</span>
            </h2>
            <span className="text-[11px] text-[#71717A] flex items-center gap-1">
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
                      ? 'border-[#06C755] bg-white ring-2 ring-[#06C755]/20 shadow-xs'
                      : 'border-[#E7E1D4] bg-white/80 hover:border-[#18181B]/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="inline-flex items-center rounded-full bg-[#FAF8F5] border border-[#E7E1D4] px-2 py-0.5 text-[10px] font-semibold text-[#52525B]">
                      {topic.category}
                    </span>
                    <span className="text-[11px] font-semibold text-[#05A847]">
                      {topic.estimatedMin} นาที
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[#18181B] leading-snug">
                    {topic.title}
                  </p>
                  <p className="text-xs text-[#52525B] mt-1 leading-relaxed">
                    {topic.subtitle}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Custom Topic Input */}
        <section className="rounded-2xl border border-[#E7E1D4] bg-white p-4 space-y-2">
          <label
            htmlFor="custom-topic"
            className="block text-xs font-bold text-[#18181B]"
          >
            หรือพิมพ์หัวข้อที่อยากเริ่มเรียนเอง
          </label>
          <input
            id="custom-topic"
            type="text"
            value={customTopic}
            onChange={(e) => setCustomTopic(e.target.value)}
            placeholder="เช่น การเขียนอีเมลภาษาอังกฤษ, SQL JOIN พื้นฐาน..."
            className="w-full rounded-xl border border-[#E7E1D4] bg-[#FAF8F5] px-3.5 py-2.5 text-xs text-[#18181B] placeholder:text-[#71717A] focus:outline-none focus:border-[#06C755]"
          />
        </section>

        {/* Optional Template Override (Collapsed by default) */}
        <section className="rounded-2xl border border-[#E7E1D4] bg-white overflow-hidden">
          <button
            type="button"
            onClick={() => setShowTemplatePicker((prev) => !prev)}
            aria-expanded={showTemplatePicker}
            className="w-full flex items-center justify-between gap-2 px-4 py-3 text-xs font-bold text-[#18181B] hover:bg-[#FAF8F5] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-[#52525B]" />
              <span>ปรับรูปแบบบทเรียนเอง (ไม่บังคับ)</span>
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#71717A]">
              {templateChoice !== 'auto' && (
                <span className="text-[#05A847] font-semibold">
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
            <div className="px-4 pb-4 pt-1 border-t border-[#E7E1D4]/70">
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
                          ? 'border-[#18181B] bg-[#18181B] text-white'
                          : 'border-[#E7E1D4] bg-[#FAF8F5] text-[#18181B] hover:border-[#18181B]/30'
                      }`}
                    >
                      <p className="text-xs font-bold">{tpl.label}</p>
                      <p
                        className={`text-[10px] mt-0.5 ${
                          active ? 'text-zinc-300' : 'text-[#71717A]'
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
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 flex items-start gap-2.5 text-xs text-amber-900">
            <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
            <p className="leading-relaxed">{error}</p>
          </div>
        )}

        {recentMission && (
          <section className="rounded-2xl border border-[#D8E8DD] bg-white p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#06C755]/12 px-2.5 py-0.5 text-[10px] font-bold text-[#05A847]">
                <SearchCheck className="w-3 h-3" />
                <span>บทเรียนล่าสุด</span>
              </span>
              <button
                type="button"
                onClick={() => router.push(recentMission.route)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#05A847] hover:underline cursor-pointer"
              >
                <span>เล่นภารกิจล่าสุดต่อ</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            <p className="text-xs font-bold text-[#18181B] truncate">
              {recentMission.tags['[[TOPIC_TITLE]]']}
            </p>
          </section>
        )}

        <div className="rounded-2xl border border-[#E7E1D4] bg-[#FAF8F5] px-3.5 py-2.5 flex items-start gap-2 text-[11px] text-[#52525B] leading-relaxed">
          <SearchCheck className="w-4 h-4 text-[#06C755] shrink-0 mt-0.5" />
          <span>
            <strong className="text-[#18181B]">เนื้อหาจากแหล่งความรู้ที่เชื่อถือได้:</strong>{' '}
            น้องดาวจะค้นหาข้อมูลน่าเชื่อถือมาสรุปเป็นบทเรียน 3 นาที พร้อมลิงก์ให้คุณกดอ่านต่อได้ทุกบทเรียน
          </span>
        </div>

        {generating ? (
          <div className="rounded-2xl border border-[#06C755]/35 bg-white p-4 shadow-xs space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#05A847]">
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
                        ? 'bg-[#06C755]/10 text-[#18181B] font-semibold'
                        : done
                          ? 'bg-[#FAF8F5] text-[#05A847]'
                          : 'bg-[#FAF8F5]/60 text-[#A1A1AA]'
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="w-4 h-4 text-[#06C755] shrink-0" />
                    ) : active ? (
                      <Loader2 className="w-4 h-4 text-[#06C755] animate-spin shrink-0" />
                    ) : (
                      <ShieldCheck className="w-4 h-4 text-[#D4D4D8] shrink-0" />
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
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#06C755] hover:bg-[#05A847] disabled:opacity-60 text-white font-bold text-sm px-4 py-4 shadow-sm transition-colors cursor-pointer min-h-[44px]"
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
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-[#E7E1D4] bg-white hover:border-[#06C755] text-[#18181B] font-bold text-xs px-4 py-3 transition-colors min-h-[44px]"
            >
              <Compass className="w-4 h-4 text-[#06C755]" />
              <span>ดูแผนการเรียนทีละขั้น</span>
            </Link>
          </div>
        )}
      </div>
    </AppShell>
  );
}
