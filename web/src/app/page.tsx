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
  const [progress, setProgress] = useState<number>(18);
  const [statusLine1, setStatusLine1] = useState<string>('กำลังเชื่อมต่อกับ LINE');
  const [statusLine2, setStatusLine2] = useState<string>('รอสักครู่นะ');
  const [liffError, setLiffError] = useState<string | null>(null);
  const [needsHttps, setNeedsHttps] = useState<boolean>(false);
  const [enteringPreview, setEnteringPreview] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    let redirectTimer: ReturnType<typeof setTimeout> | undefined;

    async function bootstrap() {
      try {
        setProgress(24);
        setStatusLine1('กำลังเชื่อมต่อกับ LINE');
        setStatusLine2('รอสักครู่นะ');

        const liff = await initLiff();
        if (cancelled) return;

        if (liff.redirecting) {
          setPhase('loading');
          setProgress(35);
          setStatusLine1('กำลังพาไปเข้าสู่ระบบ LINE');
          setStatusLine2('รอสักครู่นะ');
          return;
        }

        if (liff.needsHttpsForRealLine || liff.error) {
          setPhase('error');
          setProgress(25);
          setNeedsHttps(Boolean(liff.needsHttpsForRealLine));
          setLiffError(liff.error || null);
          setStatusLine1('ยังเข้าสู่ระบบ LINE ไม่ได้');
          setStatusLine2('แตะปุ่มด้านล่างเพื่อลองใหม่');
          return;
        }

        setProgress(65);
        setStatusLine1(
          liff.displayName ? `สวัสดี ${liff.displayName}` : 'เชื่อมต่อกับ LINE แล้ว'
        );
        setStatusLine2('กำลังเปิดข้อมูลการเรียนของคุณ');

        const user = await getUser(liff.userHash);
        if (cancelled) return;

        const next = user && user.consentCore ? '/mission' : '/onboarding';
        setPhase('ready');
        setProgress(100);
        setStatusLine1('เชื่อมต่อกับ LINE แล้ว');
        setStatusLine2(
          next === '/mission' ? 'กำลังพาไปเลือกเรื่องเรียน' : 'มาตั้งค่าครั้งแรกกัน'
        );

        redirectTimer = setTimeout(() => {
          if (!cancelled) {
            router.replace(next);
          }
        }, 650);
      } catch (err) {
        if (cancelled) return;
        console.error('Failed to load profile', err);
        setPhase('error');
        setProgress(25);
        setLiffError(null);
        setStatusLine1('ยังเปิดข้อมูลของคุณไม่ได้');
        setStatusLine2('เช็กอินเทอร์เน็ต แล้วแตะลองใหม่');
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
