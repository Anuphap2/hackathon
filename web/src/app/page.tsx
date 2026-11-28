'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { getUser } from '@/lib/api';
import {
  clearLocalPreviewMode,
  enableLocalPreviewMode,
  getStoredUserHash,
  initLiff,
  isLiffConfigured,
  isLocalPreviewMode,
} from '@/lib/liff-client';

export default function HomePage() {
  const router = useRouter();
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [message, setMessage] = useState('กำลังเชื่อมต่อ LINE MINI App และตรวจโปรไฟล์...');
  const [liffError, setLiffError] = useState<string | null>(null);
  const [needsHttps, setNeedsHttps] = useState<boolean>(false);
  const [targetRoute, setTargetRoute] = useState<'/onboarding' | '/mission'>('/onboarding');
  const [displayName, setDisplayName] = useState<string>('');
  const [isMock, setIsMock] = useState<boolean>(
    () => !isLiffConfigured() || isLocalPreviewMode()
  );
  const [enteringPreview, setEnteringPreview] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      try {
        const liff = await initLiff();
        if (cancelled) return;
        setIsMock(liff.isMock);

        if (liff.redirecting) {
          setStatus('loading');
          setMessage('กำลังพาไปยังหน้าเข้าสู่ระบบ LINE Login...');
          return;
        }

        if (liff.needsHttpsForRealLine || liff.error) {
          setStatus('error');
          setNeedsHttps(Boolean(liff.needsHttpsForRealLine));
          setLiffError(
            liff.error ||
              'ไม่สามารถเริ่มต้น LINE LIFF SDK บน http://localhost:3000 ได้'
          );
          setMessage('ต้องเปิดผ่าน HTTPS เพื่อเชื่อมต่อ LINE Login / MINI App จริง');
          return;
        }

        setDisplayName(liff.displayName);
        setMessage('กำลังตรวจสอบสิทธิ์ PDPA และโหมด VARK...');

        const user = await getUser(liff.userHash);
        if (cancelled) return;

        const next = user && user.consentCore ? '/mission' : '/onboarding';
        setTargetRoute(next);
        setStatus('ready');
        setMessage(
          next === '/mission'
            ? 'พบโปรไฟล์การเรียนของคุณแล้ว กำลังพาไปหน้าภารกิจ...'
            : 'ยินดีต้อนรับสู่ 1st-ep! กำลังพาไปตั้งค่า PDPA และ VARK 15 วินาที...'
        );
        router.replace(next);
      } catch (err) {
        if (cancelled) return;
        setStatus('error');
        setMessage(
          err instanceof Error
            ? `เชื่อมต่อ API ยังไม่สำเร็จ (${err.message}) — คุณสามารถเข้าใช้งานต่อด้วยปุ่มด้านล่างได้`
            : 'ไม่สามารถตรวจสอบโปรไฟล์ได้ กรุณาเลือกขั้นตอนถัดไป'
        );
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

  const handleRetryRealLiff = () => {
    clearLocalPreviewMode();
    window.location.reload();
  };

  return (
    <AppShell showBottomNav={false}>
      <div className="min-h-[72dvh] flex flex-col justify-center">
        <div className="rounded-3xl border border-[#E7E1D4] bg-white p-6 shadow-xs space-y-5">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#06C755]/12 px-3 py-1 text-xs font-bold text-[#05A847]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>1st-ep · SparkStep</span>
            </div>
            <span className="text-[11px] font-medium text-[#71717A]">
              {isMock ? 'Local Preview / Mock' : 'LINE LIFF Live'}
            </span>
          </div>

          <div className="space-y-2">
            <h1 className="text-xl font-bold tracking-tight text-[#18181B]">
              เพื่อนคู่เรียน 3 นาทีใน LINE OA
            </h1>
            <p className="text-sm text-[#52525B] leading-relaxed">
              เริ่มเรียนเรื่องใหม่แบบไม่กดดัน เลือกรูปแบบ VARK ที่ชอบ
              และเก็บ Skill Proof ที่ปลอดภัยตามมาตรฐาน PDPA
            </p>
          </div>

          {liffError ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-3.5">
              <div className="flex items-start gap-2.5 text-amber-950">
                <AlertTriangle className="w-5 h-5 text-[#F59E0B] shrink-0 mt-0.5" />
                <div className="space-y-1 min-w-0">
                  <p className="text-xs font-bold">
                    {needsHttps
                      ? 'LINE OAuth ปฏิเสธ http://localhost:3000 (400 Bad Request: invalid url)'
                      : 'เชื่อมต่อ LINE LIFF SDK ไม่สำเร็จ'}
                  </p>
                  <p className="text-xs text-amber-900 break-words leading-relaxed">
                    {liffError}
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-white border border-[#E7E1D4] p-3.5 space-y-2 text-[11px] text-[#3F3F46] leading-relaxed">
                <p className="font-bold text-[#18181B] flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5 text-[#06C755]" />
                  <span>วิธีทดสอบกับ LINE Login LIFF จริง (2 ขั้นตอน):</span>
                </p>
                <div>
                  <p className="font-semibold text-[#18181B]">
                    1. เปิด HTTPS tunnel ชี้มาที่พอร์ต 3000:
                  </p>
                  <code className="mt-1 block rounded-lg bg-[#FAF8F5] border border-[#E7E1D4] px-2.5 py-1.5 font-mono text-[11px] text-[#18181B] break-all">
                    cloudflared tunnel --url http://localhost:3000
                  </code>
                </div>
                <p>
                  <strong>2. ตั้งค่า URL ที่ LINE Developers Console:</strong>{' '}
                  นำ URL <code className="font-mono">https://...</code> ไปใส่ในทั้ง{' '}
                  <strong>LINE Login LIFF Endpoint URL</strong> และ{' '}
                  <strong>LINE Login Callback URL</strong> แล้วเปิดผ่าน{' '}
                  <code className="font-mono break-all">
                    {`https://liff.line.me/${process.env.NEXT_PUBLIC_LIFF_ID || '2012846576-MnNh2nK5'}`}
                  </code>{' '}
                  หรือเปิดลิงก์ HTTPS tunnel โดยตรง
                </p>
              </div>

              <div className="space-y-2 pt-0.5">
                <button
                  type="button"
                  disabled={enteringPreview}
                  onClick={handleEnterLocalPreview}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#06C755] hover:bg-[#05A847] disabled:opacity-60 text-white text-xs font-bold px-4 py-3 transition-colors shadow-xs cursor-pointer"
                >
                  {enteringPreview ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                  <span>ลองเปิดดูหน้าตา UI บน localhost ชั่วคราว</span>
                </button>

                <button
                  type="button"
                  onClick={handleRetryRealLiff}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#E7E1D4] bg-white hover:bg-[#FAF8F5] text-[#18181B] text-xs font-semibold px-4 py-2.5 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>ลองเชื่อมต่อ LINE LIFF อีกครั้ง</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="rounded-2xl bg-[#FAF8F5] border border-[#E7E1D4] p-4 flex items-center gap-3">
                {status === 'loading' ? (
                  <Loader2 className="w-5 h-5 text-[#06C755] animate-spin shrink-0" />
                ) : status === 'ready' ? (
                  <CheckCircle2 className="w-5 h-5 text-[#06C755] shrink-0" />
                ) : (
                  <ShieldCheck className="w-5 h-5 text-[#F59E0B] shrink-0" />
                )}
                <div className="min-w-0">
                  {displayName && (
                    <p className="text-xs font-semibold text-[#18181B]">
                      สวัสดี {displayName}
                    </p>
                  )}
                  <p className="text-xs text-[#52525B] leading-relaxed">{message}</p>
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                <Link
                  href={targetRoute}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#06C755] hover:bg-[#05A847] text-white font-bold text-sm px-4 py-3.5 transition-colors shadow-xs"
                >
                  <span>
                    {targetRoute === '/mission'
                      ? 'ไปหน้าเลือกภารกิจ 3 นาที'
                      : 'เริ่มตั้งค่า PDPA & แบบทดสอบ VARK 15 วิ'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/onboarding"
                    className="inline-flex items-center justify-center rounded-xl border border-[#E7E1D4] bg-[#FAF8F5] px-3 py-2.5 text-xs font-semibold text-[#18181B] hover:border-[#06C755] transition-colors"
                  >
                    หน้า Onboarding
                  </Link>
                  <Link
                    href="/mission"
                    className="inline-flex items-center justify-center rounded-xl border border-[#E7E1D4] bg-[#FAF8F5] px-3 py-2.5 text-xs font-semibold text-[#18181B] hover:border-[#06C755] transition-colors"
                  >
                    หน้า Mission
                  </Link>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}
