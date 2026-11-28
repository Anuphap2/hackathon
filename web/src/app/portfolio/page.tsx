'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Award,
  CheckCircle2,
  Compass,
  Flame,
  Loader2,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StarCharacter } from '@/components/StarCharacter';
import type { ProofArtifact, TemplateType, VarkMode } from '@/lib/api';
import { deleteUser, getPortfolio } from '@/lib/api';
import {
  clearAllLocalData,
  initLiff,
  sendLiffMessages,
} from '@/lib/liff-client';

const VARK_LABELS: Record<VarkMode, string> = {
  V: 'V · สายดูภาพ',
  A: 'A · สายฟังเล่า',
  R: 'R · สายอ่านสรุป',
  K: 'K · สายลองทำจริง',
};

const TEMPLATE_LABELS: Record<TemplateType, string> = {
  matching: 'เกมจับคู่',
  visual: 'ภาพเคลื่อนไหว',
  read: 'สรุปอ่านง่าย',
  audio: 'ฟังเล่าเรื่อง',
};

export default function PortfolioPage() {
  const router = useRouter();
  const [userHash, setUserHash] = useState<string>('');
  const [artifacts, setArtifacts] = useState<ProofArtifact[]>([]);
  const [stats, setStats] = useState<{
    totalProofs: number;
    streakCount: number;
    varkMode: VarkMode;
  }>({
    totalProofs: 0,
    streakCount: 0,
    varkMode: 'V',
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async (hash: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await getPortfolio(hash);
      setArtifacts(data.artifacts);
      setStats(data.stats);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'ไม่สามารถโหลดคลังสรุปการเรียนได้'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    initLiff().then((res) => {
      if (res.error || res.redirecting || !res.userHash) {
        setLoading(false);
        return;
      }
      setUserHash(res.userHash);
      loadData(res.userHash);
    });
  }, [loadData]);

  const handleSendFlexCard = async (flexMessage: Record<string, unknown>) => {
    const res = await sendLiffMessages([flexMessage]);
    if (!res.ok && res.error) {
      setError(res.error);
    }
  };

  const handleConfirmDelete = async () => {
    if (!userHash || deleting) return;
    setDeleting(true);
    try {
      await deleteUser(userHash);
      clearAllLocalData();
      setShowDeleteModal(false);
      router.push('/onboarding');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'ลบข้อมูลไม่สำเร็จ กรุณาลองใหม่'
      );
      setDeleting(false);
    }
  };

  return (
    <AppShell
      title="คลังสรุปการเรียน"
      subtitle="การ์ดสรุป 1 บรรทัดของคุณ ซ่อนข้อมูลส่วนตัวให้อัตโนมัติ"
      varkMode={stats.varkMode}
    >
      <div className="space-y-5">
        {/* Star Character & Growth */}
        <div className="px-1 space-y-2">
          <StarCharacter
            mood={
              loading
                ? 'thinking'
                : error
                  ? 'encourage'
                  : stats.streakCount > 0
                    ? 'celebrate'
                    : 'sleepy'
            }
            streakCount={stats.streakCount}
            size="md"
            speech={
              loading
                ? 'กำลังเปิดคลังสรุปการเรียนให้อยู่นะ รอแป๊บเดียว...'
                : error
                  ? 'ไม่เป็นไรนะ โหลดคลังไม่ขึ้นชั่วคราว ลองรีเฟรชหรือเริ่มภารกิจใหม่ดูก่อนได้'
                  : stats.streakCount > 0
                    ? `คุณสะสมสรุปการเรียนไปแล้ว ${stats.totalProofs} ชิ้น! ไปต่อขั้นถัดไปบนแผนการเรียนกันไหม?`
                    : stats.totalProofs > 0
                      ? `น้องดาวคิดถึงนะ เก็บสรุปการเรียนไว้แล้ว ${stats.totalProofs} ชิ้น มาต่ออีก 3 นาทีกันไหม?`
                      : 'คลังยังว่างอยู่เลย น้องดาวรออยู่นะ มาเริ่มภารกิจแรก 3 นาทีกัน'
            }
          />
          <div className="flex justify-end">
            <Link
              href="/roadmap"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-strong hover:underline"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>ไปขั้นถัดไปบนแผนการเรียน</span>
            </Link>
          </div>
        </div>

        {/* Summary Stats */}
        <section className="grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl border border-line bg-white p-3.5 text-center">
            <div className="w-7 h-7 mx-auto mb-1.5 rounded-lg bg-brand/12 text-brand flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
            <p className="text-lg font-bold text-ink">
              {stats.totalProofs}
            </p>
            <p className="text-[11px] text-muted">การ์ดสรุป</p>
          </div>

          <div className="rounded-2xl border border-line bg-white p-3.5 text-center">
            <div className="w-7 h-7 mx-auto mb-1.5 rounded-lg bg-accent/15 text-accent-icon flex items-center justify-center">
              <Flame className="w-4 h-4" />
            </div>
            <p className="text-lg font-bold text-ink">
              {stats.streakCount}
            </p>
            <p className="text-[11px] text-muted">ก้าวต่อเนื่อง</p>
          </div>

          <div className="rounded-2xl border border-line bg-white p-3.5 text-center">
            <div className="w-7 h-7 mx-auto mb-1.5 rounded-lg bg-ink/8 text-ink flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <p className="text-xs font-bold text-ink leading-tight py-1">
              {VARK_LABELS[stats.varkMode]}
            </p>
            <p className="text-[11px] text-muted">สไตล์ที่ชอบ</p>
          </div>
        </section>

        {/* Artifact List */}
        {loading ? (
          <div className="rounded-2xl border border-line bg-white p-8 flex flex-col items-center justify-center gap-2 text-xs text-muted">
            <Loader2 className="w-5 h-5 animate-spin text-brand" />
            <span>กำลังโหลดบันทึกการเรียน...</span>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
            {error}
          </div>
        ) : artifacts.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-line-strong bg-white p-7 text-center space-y-3">
            <div className="w-11 h-11 mx-auto rounded-2xl bg-surface border border-line flex items-center justify-center text-muted-strong">
              <Award className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-ink">
                ยังไม่มีสรุปการเรียนในคลังของคุณ
              </p>
              <p className="text-xs text-muted-strong">
                ทำภารกิจ 3 นาทีแล้วสรุปความเข้าใจ 1 บรรทัดเพื่อรับการ์ดใบแรก
              </p>
            </div>
            <Link
              href="/mission"
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand hover:bg-brand-strong text-white text-xs font-bold px-4 py-2.5 transition-colors"
            >
              <Compass className="w-4 h-4" />
              <span>เริ่มภารกิจแรก</span>
            </Link>
          </div>
        ) : (
          <section className="space-y-3">
            {artifacts.map((art) => (
              <article
                key={art.id}
                className="rounded-2xl border border-line bg-white p-4 shadow-2xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="inline-flex items-center gap-1 rounded-full bg-brand/12 px-2 py-0.5 text-[10px] font-bold text-brand-strong">
                        <CheckCircle2 className="w-3 h-3" />
                        สำเร็จแล้ว
                      </span>
                      <span className="rounded-full bg-surface border border-line px-2 py-0.5 text-[10px] font-semibold text-muted-strong">
                        {TEMPLATE_LABELS[art.templateType] || art.templateType} ·{' '}
                        {VARK_LABELS[art.varkMode] || art.varkMode}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-ink leading-snug">
                      {art.topicTitle}
                    </h3>
                  </div>
                </div>

                <div className="rounded-xl bg-surface border border-line p-3 text-xs text-ink leading-relaxed">
                  “{art.sanitizedSummary}”
                </div>

                {art.redactedPiiTypes && art.redactedPiiTypes.length > 0 && (
                  <div className="inline-flex items-center gap-1.5 rounded-lg bg-accent-tint border border-accent-line px-2.5 py-1 text-[11px] font-medium text-ink">
                    <ShieldCheck className="w-3.5 h-3.5 text-brand" />
                    <span>ซ่อนเบอร์โทร/อีเมลให้อัตโนมัติเพื่อความปลอดภัย</span>
                  </div>
                )}

                <p className="text-xs text-muted-strong leading-relaxed">
                  <strong className="text-ink">คำแนะนำจากเพื่อนคู่เรียน:</strong>{' '}
                  {art.auditorFeedback}
                </p>

                <div className="pt-1 border-t border-surface-3 flex items-center justify-between gap-2">
                  <span className="text-[10px] text-muted">
                    {new Date(art.createdAt).toLocaleString('th-TH', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSendFlexCard(art.flexMessage)}
                    className="inline-flex items-center gap-1 rounded-xl border border-line bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-ink hover:border-brand hover:text-brand-strong transition-colors cursor-pointer"
                  >
                    <Send className="w-3 h-3" />
                    <span>ส่งการ์ดเก็บไว้ในแชท LINE</span>
                  </button>
                </div>
              </article>
            ))}
          </section>
        )}

        {/* PDPA Article 33 Right to Erasure */}
        <section className="rounded-2xl border border-red-200/80 bg-white p-4 space-y-3">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div className="space-y-1">
              <h2 className="text-xs font-bold text-ink">
                ลบข้อมูลทั้งหมดของคุณ
              </h2>
              <p className="text-[11px] text-muted-strong leading-relaxed">
                ข้อมูลจะถูกลบอัตโนมัติใน 90 วัน หรือคุณสามารถกดลบข้อมูลทั้งหมดได้ทุกเมื่อ
              </p>
              <details className="text-[11px] text-muted">
                <summary className="cursor-pointer font-semibold select-none">
                  รายละเอียดเพิ่มเติมด้านความปลอดภัย (PDPA)
                </summary>
                <p className="mt-1 leading-relaxed">
                  ใช้สิทธิในการลบข้อมูลส่วนบุคคลตาม PDPA มาตรา 33 ระบบจะลบโปรไฟล์และคลังสรุปการเรียนทั้งหมดออกจากฐานข้อมูลและเบราว์เซอร์ของคุณทันที
                </p>
              </details>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowDeleteModal(true)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs px-4 py-2.5 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>ลบข้อมูลทั้งหมดของฉันทันที</span>
          </button>
        </section>
      </div>

      {/* Confirmation Modal */}
      {showDeleteModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="ยืนยันการลบข้อมูลทั้งหมด"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white border border-line p-5 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-ink">
                  ยืนยันลบข้อมูลทั้งหมดทันที?
                </h3>
                <p className="text-xs text-muted-strong mt-1 leading-relaxed">
                  โปรไฟล์ สไตล์การเรียน และการ์ดสรุปการเรียนทั้งหมดของคุณจะถูกลบถาวรและไม่สามารถกู้คืนได้
                </p>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 px-3 py-2.5 text-xs font-bold text-white cursor-pointer"
              >
                {deleting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>{deleting ? 'กำลังลบ...' : 'ยืนยันลบถาวร'}</span>
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setShowDeleteModal(false)}
                className="rounded-xl border border-line bg-surface px-4 py-2.5 text-xs font-semibold text-ink hover:bg-page cursor-pointer"
              >
                ยกเลิก
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
