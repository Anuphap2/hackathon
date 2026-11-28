'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { SparkLoadingScreen } from '@/components/SparkLoadingScreen';
import { getUser } from '@/lib/api';
import {
  clearLocalPreviewMode,
  enableLocalPreviewMode,
  getStoredUserHash,
  initLiff,
} from '@/lib/liff-client';

export default function HomePage() {
  const router = useRouter();
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading');
  const [stepCurrent, setStepCurrent] = useState<number>(1);
  const [progress, setProgress] = useState<number>(18);
  const [statusLine1, setStatusLine1] = useState<string>('กำลังเชื่อมต่อ LINE MINI App');
  const [statusLine2, setStatusLine2] = useState<string>('กำลังโหลด LINE ID และข้อมูลที่จำเป็น');
  const [liffError, setLiffError] = useState<string | null>(null);
  const [needsHttps, setNeedsHttps] = useState<boolean>(false);
  const [enteringPreview, setEnteringPreview] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    let redirectTimer: ReturnType<typeof setTimeout> | undefined;

    async function bootstrap() {
      try {
        setProgress(24);
        setStatusLine1('กำลังเชื่อมต่อ LINE MINI App');
        setStatusLine2('กำลังโหลด LINE ID ของคุณ...');

        const liff = await initLiff();
        if (cancelled) return;

        if (liff.redirecting) {
          setPhase('loading');
          setProgress(35);
          setStatusLine1('กำลังพาไปเข้าสู่ระบบ LINE');
          setStatusLine2('กรุณารอสักครู่...');
          return;
        }

        if (liff.needsHttpsForRealLine || liff.error) {
          setPhase('error');
          setProgress(25);
          setNeedsHttps(Boolean(liff.needsHttpsForRealLine));
          setLiffError(liff.error || 'ไม่สามารถเชื่อมต่อ LINE LIFF ได้');
          setStatusLine1('เชื่อมต่อ LINE ID ไม่สำเร็จ');
          setStatusLine2('กรุณาลองเชื่อมต่อใหม่อีกครั้ง');
          return;
        }

        setStepCurrent(2);
        setProgress(65);
        setStatusLine1(
          liff.displayName ? `สวัสดี ${liff.displayName}` : 'เชื่อมต่อ LINE ID สำเร็จ'
        );
        setStatusLine2('กำลังตรวจสอบสิทธิ์ PDPA และโหมด VARK...');

        const user = await getUser(liff.userHash);
        if (cancelled) return;

        const next = user && user.consentCore ? '/mission' : '/onboarding';
        setPhase('ready');
        setProgress(100);
        setStatusLine1('เชื่อมต่อ LINE MINI App เรียบร้อยแล้ว');
        setStatusLine2(
          next === '/mission'
            ? 'กำลังพาไปหน้าภารกิจการเรียนของคุณ'
            : 'ไปเริ่มก้าวแรกของคุณกันเลย'
        );

        redirectTimer = setTimeout(() => {
          if (!cancelled) {
            router.replace(next);
          }
        }, 650);
      } catch (err) {
        if (cancelled) return;
        setPhase('error');
        setProgress(25);
        setLiffError(err instanceof Error ? err.message : 'เชื่อมต่อ API ไม่สำเร็จ');
        setStatusLine1('ไม่สามารถโหลดข้อมูลโปรไฟล์ได้');
        setStatusLine2('กรุณาลองเชื่อมต่อใหม่อีกครั้ง');
      }
    }

    bootstrap();
    return () => {
      cancelled = true;
      if (redirectTimer) clearTimeout(redirectTimer);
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
    <SparkLoadingScreen
      phase={phase}
      stepCurrent={stepCurrent}
      stepTotal={2}
      progress={progress}
      statusLine1={statusLine1}
      statusLine2={statusLine2}
      errorDetail={liffError}
      onRetry={handleRetry}
      onLocalPreview={needsHttps ? handleEnterLocalPreview : undefined}
      enteringPreview={enteringPreview}
    />
  );
}
