'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, ChevronDown, Flame, Loader2, RefreshCw, Send, ShieldCheck, Trash2 } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import {
  LESSON_CARD,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
  TEXT_BUTTON,
} from '@/components/LessonStages';
import { StarCharacter } from '@/components/StarCharacter';
import type { ProofArtifact, TemplateType, VarkMode } from '@/lib/api';
import { deleteUser, displaySummary, getPortfolio } from '@/lib/api';
import {
  clearAllLocalData,
  initLiff,
  sendLiffMessages,
  canSendToLine,
} from '@/lib/liff-client';
import '@/app/lesson.css';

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
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [sending, setSending] = useState<string | null>(null);
  const [sendResult, setSendResult] = useState<{ id: string; ok: boolean; text: string } | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  // showModal keeps focus inside, closes on Escape and returns focus afterwards.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (showDeleteModal && !dialog.open) dialog.showModal();
    if (!showDeleteModal && dialog.open) dialog.close();
  }, [showDeleteModal]);

  const loadData = useCallback(async (hash: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await getPortfolio(hash);
      setArtifacts(data.artifacts);
      setStats(data.stats);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'ยังเปิดคลังผลงานไม่ได้ ลองอีกครั้งนะ'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    initLiff().then((res) => {
      if (res.redirecting) return;
      if (res.error || !res.userHash) {
        setError('ยังเชื่อมกับ LINE ไม่ได้ ลองเปิดใหม่อีกครั้งนะ');
        setLoading(false);
        return;
      }
      setUserHash(res.userHash);
      loadData(res.userHash);
    });
  }, [loadData]);

  const handleSendFlexCard = async (artifact: ProofArtifact) => {
    setSending(artifact.id);
    setSendResult(null);
    const res = await sendLiffMessages([artifact.flexMessage]);
    setSendResult({
      id: artifact.id,
      ok: res.ok,
      text: res.ok ? 'ส่งเข้าแชท LINE แล้ว' : res.error || 'ยังส่งไม่ได้ ลองอีกครั้งนะ',
    });
    setSending(null);
  };

  const handleConfirmDelete = async () => {
    if (!userHash || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteUser(userHash);
      clearAllLocalData();
      setShowDeleteModal(false);
      router.push('/onboarding');
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : 'ยังลบข้อมูลไม่ได้ ลองอีกครั้งนะ'
      );
      setDeleting(false);
    }
  };

  const hasArtifacts = artifacts.length > 0;

  return (
    <AppShell title="คลังผลงาน" subtitle="สรุปที่คุณเขียนไว้ทั้งหมด" varkMode={stats.varkMode}>
      <div className="space-y-6">
        {loading ? (
          <div role="status">
            <StarCharacter mood="thinking" size="md" speech="กำลังเปิดคลังผลงาน" />
          </div>
        ) : error ? (
          <div className="space-y-4">
            <StarCharacter mood="encourage" size="md" speech="สะดุดนิดหน่อย ลองอีกครั้งได้เลย" />
            <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-[13px] leading-relaxed text-rose-700">
              {error}
            </p>
            <button
              type="button"
              onClick={() => (userHash ? loadData(userHash) : window.location.reload())}
              className={SECONDARY_BUTTON}
            >
              <RefreshCw className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>ลองอีกครั้ง</span>
            </button>
          </div>
        ) : !hasArtifacts ? (
          <div className="lesson-stage space-y-5">
            <StarCharacter mood="sleepy" size="lg" speech="ยังไม่มีผลงานเลย มาทำชิ้นแรกกันไหม" />
            <p className="text-[15px] leading-[1.65] text-ink-2">
              เรียนจบ 1 เรื่องแล้วเขียนสรุปสั้น ๆ สรุปนั้นจะมาเก็บไว้ที่นี่
            </p>
            <Link href="/mission" className={PRIMARY_BUTTON}>
              <span>เลือกเรื่องแรก</span>
              <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <>
            <section aria-label="ภาพรวม" className="flex items-center justify-between gap-3">
              <p className="text-base font-bold text-ink">
                <span className="mr-1.5 text-3xl tabular-nums text-brand">{stats.totalProofs}</span>
                ผลงาน
              </p>
              {stats.streakCount > 0 && (
                <p className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-ink">
                  <Flame className="h-4 w-4 text-brand" aria-hidden="true" />
                  ต่อเนื่อง {stats.streakCount} วัน
                </p>
              )}
            </section>

            <Link href="/roadmap" className={PRIMARY_BUTTON}>
              <span>ไปที่เส้นทางเรียน</span>
              <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
            </Link>

            <ul className="space-y-3">
              {artifacts.map((art) => (
                <li key={art.id}>
                  <article className={LESSON_CARD}>
                    <h2 className="text-[13px] font-semibold leading-relaxed text-brand-strong">
                      {art.topicTitle}
                    </h2>
                    <p className="mt-1 break-words text-base font-semibold leading-[1.65] text-ink">
                      {displaySummary(art.sanitizedSummary)}
                    </p>
                    {art.auditorFeedback && (
                      <details className="group mt-2">
                        <summary className="flex min-h-[44px] cursor-pointer select-none list-none items-center gap-1 text-sm font-semibold text-brand">
                          คำแนะนำ
                          <ChevronDown
                            className="lesson-chevron h-4 w-4 group-open:rotate-180"
                            aria-hidden="true"
                          />
                        </summary>
                        <p className="pb-2 text-[15px] leading-[1.65] text-ink-2">{displaySummary(art.auditorFeedback)}</p>
                      </details>
                    )}
                    {(art.redactedPiiTypes?.length ?? 0) > 0 && (
                      <p className="mt-1 flex items-start gap-2 text-[13px] leading-relaxed text-muted-strong">
                        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                        ซ่อนข้อมูลส่วนตัวให้แล้ว
                      </p>
                    )}
                    <div className="mt-2 flex items-center justify-between gap-2 min-h-11 border-t border-line pt-1">
                      <p className="text-xs leading-relaxed text-muted-strong">
                        {new Date(art.createdAt).toLocaleDateString('th-TH', { dateStyle: 'medium' })} ·{' '}
                        {TEMPLATE_LABELS[art.templateType] || art.templateType}
                      </p>
                      {canSendToLine() && (
                        <button
                          type="button"
                          onClick={() => handleSendFlexCard(art)}
                          disabled={sending !== null}
                          className={`${TEXT_BUTTON} -mr-3 shrink-0`}
                        >
                          {sending === art.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          ) : (
                            <Send className="h-4 w-4" aria-hidden="true" />
                          )}
                          ส่งเข้า LINE
                        </button>
                      )}
                    </div>
                    <p
                      role="status"
                      className={`text-[13px] leading-relaxed empty:hidden ${
                        sendResult?.ok ? 'font-semibold text-brand-strong' : 'text-rose-700'
                      }`}
                    >
                      {sendResult?.id === art.id ? sendResult.text : null}
                    </p>
                  </article>
                </li>
              ))}
            </ul>
          </>
        )}

        {!loading && userHash && (
          <details className="text-[13px] leading-relaxed text-muted-strong">
            <summary className="flex min-h-[44px] cursor-pointer select-none items-center font-semibold">
              ข้อมูลส่วนบุคคลของฉัน
            </summary>
            <p>ข้อมูลจะถูกลบเองใน 90 วัน หรือจะลบทั้งหมดตอนนี้ก็ได้ ตามสิทธิ์ใน PDPA มาตรา 33</p>
            <Link href="/onboarding" className={`${SECONDARY_BUTTON} mt-3`}>
              เปลี่ยนวิธีเรียนและความยินยอม
            </Link>
            <button
              type="button"
              onClick={() => {
                setDeleteError(null);
                setShowDeleteModal(true);
              }}
              className="pressable mt-3 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[14px] border-[1.5px] border-rose-200 bg-white px-4 text-[15px] font-bold text-rose-700 cursor-pointer"
            >
              <Trash2 className="h-5 w-5" aria-hidden="true" />
              ลบข้อมูลทั้งหมด
            </button>
          </details>
        )}
      </div>

      <dialog
        ref={dialogRef}
        aria-labelledby="delete-title"
        onClose={() => setShowDeleteModal(false)}
        onCancel={(e) => {
          if (deleting) e.preventDefault();
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-[20px] bg-white p-5 text-ink backdrop:bg-black/50"
      >
        <h2 id="delete-title" className="text-xl font-bold leading-[1.35]">
          ลบข้อมูลทั้งหมดไหม
        </h2>
        <p className="mt-2 text-[15px] leading-[1.65] text-ink-2">
          ความคืบหน้า สรุป และการตั้งค่าของคุณจะหายไปถาวร กู้คืนไม่ได้
        </p>
        {deleteError && (
          <p role="alert" className="mt-3 rounded-2xl bg-rose-50 px-4 py-3 text-[13px] leading-relaxed text-rose-700">
            {deleteError}
          </p>
        )}
        <div className="mt-5 space-y-2">
          <button
            type="button"
            disabled={deleting}
            onClick={() => setShowDeleteModal(false)}
            className={SECONDARY_BUTTON}
          >
            ยกเลิก
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={handleConfirmDelete}
            className="pressable inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-rose-700 px-6 text-base font-bold text-white cursor-pointer disabled:opacity-60"
          >
            {deleting && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
            {deleting ? 'กำลังลบ' : 'ลบถาวร'}
          </button>
        </div>
      </dialog>
    </AppShell>
  );
}
