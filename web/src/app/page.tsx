'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { SparkLoadingScreen } from '@/components/SparkLoadingScreen';
import { getUser } from '@/lib/api';
import {
  getLiffStatePath,
  initLiff,
  isLineApp,
} from '@/lib/liff-client';

export default function HomePage() {
  const router = useRouter();
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading');
  const [progress, setProgress] = useState<number>(18);
  const [statusLine1, setStatusLine1] = useState<string>('กำลังเปิด 1st-ep');
  const [statusLine2, setStatusLine2] = useState<string>('รอสักครู่นะ');
  const [liffError, setLiffError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let redirectTimer: ReturnType<typeof setTimeout> | undefined;

    async function bootstrap() {
      const inLine = isLineApp();
      try {
        setProgress(24);
        if (inLine) setStatusLine1('กำลังเชื่อมต่อกับ LINE');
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

        if (liff.error) {
          setPhase('error');
          setProgress(25);
          setLiffError(liff.error);
          setStatusLine1('ยังเข้าสู่ระบบ LINE ไม่ได้');
          setStatusLine2('แตะปุ่มด้านล่างเพื่อลองใหม่');
          return;
        }

        setProgress(65);
        setStatusLine1(`สวัสดี ${liff.displayName}`);
        setStatusLine2('กำลังเปิดข้อมูลการเรียนของคุณ');

        const user = await getUser(liff.userHash);
        if (cancelled) return;

        const home = user && user.consentCore ? '/mission' : '/onboarding';
        const next = (home === '/mission' && getLiffStatePath()) || home;
        setPhase('ready');
        setProgress(100);
        if (inLine) setStatusLine1('เชื่อมต่อกับ LINE แล้ว');
        setStatusLine2(
          home === '/mission' ? 'กำลังพาไปหน้าเรียน' : 'มาตั้งค่าครั้งแรกกัน'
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

  const handleRetry = () => window.location.reload();

  return (
    <SparkLoadingScreen
      phase={phase}
      progress={progress}
      statusLine1={statusLine1}
      statusLine2={statusLine2}
      errorDetail={liffError}
      onRetry={handleRetry}
    />
  );
}
