'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Eye, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { getUser } from '@/lib/api';
import {
  clearLocalPreviewMode,
  enableLocalPreviewMode,
  getStoredUserHash,
  initLiff,
} from '@/lib/liff-client';

export default function HomePage() {
  const router = useRouter();
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [message, setMessage] = useState('กำลังโหลด LINE ID และโปรไฟล์ของคุณ...');
  const [liffError, setLiffError] = useState<string | null>(null);
  const [needsHttps, setNeedsHttps] = useState<boolean>(false);
  const [displayName, setDisplayName] = useState<string>('');
  const [enteringPreview, setEnteringPreview] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      try {
        const liff = await initLiff();
        if (cancelled) return;

        if (liff.redirecting) {
          setStatus('loading');
          setMessage('กำลังเข้าสู่ระบบ LINE...');
          return;
        }

        if (liff.needsHttpsForRealLine || liff.error) {
          setStatus('error');
          setNeedsHttps(Boolean(liff.needsHttpsForRealLine));
          setLiffError(
            liff.error || 'ไม่สามารถเชื่อมต่อ LINE LIFF ได้'
          );
          setMessage('เชื่อมต่อ LINE ID ไม่สำเร็จ');
          return;
        }

        setDisplayName(liff.displayName);
        setMessage('กำลังตรวจสอบโปรไฟล์ของคุณ...');

        const user = await getUser(liff.userHash);
        if (cancelled) return;

        const next = user && user.consentCore ? '/mission' : '/onboarding';
        setStatus('ready');
        setMessage('กำลังพาไปยังหน้าถัดไป...');
        router.replace(next);
      } catch (err) {
        if (cancelled) return;
        setStatus('error');
        setLiffError(err instanceof Error ? err.message : 'เชื่อมต่อ API ไม่สำเร็จ');
        setMessage('ไม่สามารถโหลด LINE ID ได้');
      }
    }

    bootstrap();
    return () => {
      cancelled = true;
    };
  }, [router]);

  const handleEnterLocalPreview = async () => {
    setEnteringPreview(true);
    enableLocalPreviewMode();
    try {
      const demoHash = getStoredUserHash();
      const existing = await getUser(demoHash).catch(() => null);
      router.push(existing && existing.consentCore ? '/mission' : '/onboarding');
    } catch {
      router.push('/onboarding');
    }
  };

  const handleRetry = () => {
    clearLocalPreviewMode();
    window.location.reload();
  };

  return (
    <main className="min-h-dvh w-full bg-surface flex items-center justify-center p-6">
      <div className="w-full max-w-xs rounded-3xl border border-line bg-white p-7 shadow-sm flex flex-col items-center text-center space-y-4">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-brand px-3.5 py-1 text-xs font-extrabold text-white">
          <Sparkles className="w-3.5 h-3.5 text-accent" />
          <span>1st-ep</span>
        </div>

        {status === 'error' ? (
          <div className="w-full space-y-3 pt-1">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-accent-tint border border-accent-line flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-brand" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-ink">{message}</p>
              {liffError && (
                <p className="text-xs text-muted-strong break-words leading-relaxed">
                  {liffError}
                </p>
              )}
            </div>
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={handleRetry}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-brand hover:bg-brand-strong text-white text-xs font-bold px-4 py-2.5 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>ลองโหลดอีกครั้ง</span>
              </button>
              {needsHttps && (
                <button
                  type="button"
                  disabled={enteringPreview}
                  onClick={handleEnterLocalPreview}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-brand-line bg-brand-tint hover:bg-brand/12 disabled:opacity-60 text-brand text-xs font-semibold px-4 py-2.5 transition-colors cursor-pointer"
                >
                  {enteringPreview ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                  <span>เปิดดูแบบ Local Preview</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center space-y-3.5 py-2">
            <div className="w-14 h-14 rounded-2xl bg-brand-tint flex items-center justify-center">
              <Loader2 className="w-7 h-7 text-brand animate-spin" />
            </div>
            <div className="space-y-1">
              {displayName && (
                <p className="text-sm font-bold text-ink">
                  สวัสดี {displayName}
                </p>
              )}
              <p className="text-xs font-medium text-muted-strong leading-relaxed">
                {message}
              </p>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
