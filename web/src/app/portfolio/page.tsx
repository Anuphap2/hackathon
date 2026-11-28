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
import type { ProofArtifact, VarkMode } from '@/lib/api';
import { deleteUser, getPortfolio } from '@/lib/api';
import {
  clearAllLocalData,
  initLiff,
  sendLiffMessages,
} from '@/lib/liff-client';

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
        err instanceof Error ? err.message : 'ไม่สามารถโหลดคลัง Skill Proof ได้'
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
      title="คลัง Skill Proof"
      subtitle="หลักฐานความเข้าใจ 1 บรรทัด (PII-Redacted)"
      varkMode={stats.varkMode}
    >
      <div className="space-y-5">
        {/* Star Character & Growth */}
        <section className="rounded-2xl border border-[#E7E1D4] bg-white p-4 shadow-xs">
          <StarCharacter
            mood={stats.streakCount > 0 ? 'celebrate' : 'idle'}
            streakCount={stats.streakCount}
            size="sm"
            speech={
              stats.totalProofs > 0
                ? `คุณสะสมบันทึกการเรียนไปแล้ว ${stats.totalProofs} ชิ้น! ไปต่อขั้นถัดไปบน Roadmap กันไหม?`
                : 'มาเริ่มภารกิจแรก 3 นาทีเพื่อปลดล็อกเลเวลของน้องดาวกัน!'
            }
          />
          <div className="mt-3 pt-3 border-t border-[#E7E1D4]/70 flex justify-end">
            <Link
              href="/roadmap"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#05A847] hover:underline"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>ไปภารกิจถัดไปบน Roadmap</span>
            </Link>
          </div>
        </section>

        {/* Summary Stats */}
        <section className="grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl border border-[#E7E1D4] bg-white p-3.5 text-center">
            <div className="w-7 h-7 mx-auto mb-1.5 rounded-lg bg-[#06C755]/12 text-[#06C755] flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
            <p className="text-lg font-bold text-[#18181B]">
              {stats.totalProofs}
            </p>
            <p className="text-[11px] text-[#71717A]">การ์ดผลงาน</p>
          </div>

          <div className="rounded-2xl border border-[#E7E1D4] bg-white p-3.5 text-center">
            <div className="w-7 h-7 mx-auto mb-1.5 rounded-lg bg-[#F59E0B]/15 text-[#D97706] flex items-center justify-center">
              <Flame className="w-4 h-4" />
            </div>
            <p className="text-lg font-bold text-[#18181B]">
              {stats.streakCount}
            </p>
            <p className="text-[11px] text-[#71717A]">ก้าวต่อเนื่อง</p>
          </div>

          <div className="rounded-2xl border border-[#E7E1D4] bg-white p-3.5 text-center">
            <div className="w-7 h-7 mx-auto mb-1.5 rounded-lg bg-[#18181B]/8 text-[#18181B] flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <p className="text-lg font-bold text-[#18181B]">
              {stats.varkMode}
            </p>
            <p className="text-[11px] text-[#71717A]">โหมด VARK</p>
          </div>
        </section>

        {/* Artifact List */}
        {loading ? (
          <div className="rounded-2xl border border-[#E7E1D4] bg-white p-8 flex flex-col items-center justify-center gap-2 text-xs text-[#71717A]">
            <Loader2 className="w-5 h-5 animate-spin text-[#06C755]" />
            <span>กำลังโหลดบันทึกการเรียน...</span>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
            {error}
          </div>
        ) : artifacts.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#D8D0C0] bg-white p-7 text-center space-y-3">
            <div className="w-11 h-11 mx-auto rounded-2xl bg-[#FAF8F5] border border-[#E7E1D4] flex items-center justify-center text-[#52525B]">
              <Award className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-[#18181B]">
                ยังไม่มี Skill Proof ในคลังของคุณ
              </p>
              <p className="text-xs text-[#52525B]">
                ทำภารกิจ 3 นาทีแล้วสรุปความเข้าใจ 1 บรรทัดเพื่อรับการ์ดใบแรก
              </p>
            </div>
            <Link
              href="/mission"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#06C755] hover:bg-[#05A847] text-white text-xs font-bold px-4 py-2.5 transition-colors"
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
                className="rounded-2xl border border-[#E7E1D4] bg-white p-4 shadow-2xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#06C755]/12 px-2 py-0.5 text-[10px] font-bold text-[#05A847]">
                        <CheckCircle2 className="w-3 h-3" />
                        สำเร็จแล้ว
                      </span>
                      <span className="rounded-full bg-[#FAF8F5] border border-[#E7E1D4] px-2 py-0.5 text-[10px] font-semibold text-[#52525B]">
                        {art.templateType} · {art.varkMode}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-[#18181B] leading-snug">
                      {art.topicTitle}
                    </h3>
                  </div>
                </div>

                <div className="rounded-xl bg-[#FAF8F5] border border-[#E7E1D4] p-3 text-xs text-[#18181B] leading-relaxed">
                  “{art.sanitizedSummary}”
                </div>

                {art.redactedPiiTypes && art.redactedPiiTypes.length > 0 && (
                  <div className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1 text-[11px] font-medium text-amber-800">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#F59E0B]" />
                    <span>
                      ตัดข้อมูลส่วนบุคคลอัตโนมัติ: {art.redactedPiiTypes.join(', ')}
                    </span>
                  </div>
                )}

                <p className="text-xs text-[#52525B] leading-relaxed">
                  <strong className="text-[#18181B]">คำแนะนำเพื่อนคู่เรียน:</strong>{' '}
                  {art.auditorFeedback}
                </p>

                <div className="pt-1 border-t border-[#F0ECE3] flex items-center justify-between gap-2">
                  <span className="text-[10px] text-[#71717A]">
                    {new Date(art.createdAt).toLocaleString('th-TH', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSendFlexCard(art.flexMessage)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#E7E1D4] bg-[#FAF8F5] px-2.5 py-1.5 text-[11px] font-semibold text-[#18181B] hover:border-[#06C755] hover:text-[#05A847] transition-colors cursor-pointer"
                  >
                    <Send className="w-3 h-3" />
                    <span>ส่งเข้าแชท LINE OA</span>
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
            <div>
              <h2 className="text-xs font-bold text-[#18181B]">
                สิทธิในการลบข้อมูล (PDPA มาตรา 33)
              </h2>
              <p className="text-[11px] text-[#52525B] mt-0.5 leading-relaxed">
                ข้อมูลทั้งหมดมีอายุอัตโนมัติ 90 วัน หรือกดลบข้อมูลทั้งหมดของคุณออกจากฐานข้อมูลและเบราว์เซอร์ได้ทันที
              </p>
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
          <div className="w-full max-w-sm rounded-3xl bg-white border border-[#E7E1D4] p-5 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#18181B]">
                  ยืนยันลบข้อมูลทั้งหมดทันที?
                </h3>
                <p className="text-xs text-[#52525B] mt-1 leading-relaxed">
                  โปรไฟล์ VARK และการ์ด Skill Proof ทั้งหมดของคุณจะถูกลบถาวรตามสิทธิ PDPA มาตรา 33 และไม่สามารถกู้คืนได้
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
                className="rounded-xl border border-[#E7E1D4] bg-[#FAF8F5] px-4 py-2.5 text-xs font-semibold text-[#18181B] hover:bg-[#EFECE6] cursor-pointer"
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
