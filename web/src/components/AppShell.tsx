'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Compass,
  MessageSquare,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { isSfxEnabled, playSfx, setSfxEnabled } from '@/lib/sfx-client';
import type { VarkMode } from '@/lib/api';
import { getUser } from '@/lib/api';
import {
  initLiff,
  isLiffConfigured,
  isLocalPreviewMode,
  subscribeSimUpdates,
} from '@/lib/liff-client';
import { LineSimulatorDrawer } from './LineSimulatorDrawer';

interface AppShellProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  varkMode?: VarkMode;
  onVarkChange?: (mode: VarkMode) => void;
  backHref?: string;
  showBottomNav?: boolean;
}

const VARK_BADGE_TEXT: Record<VarkMode, string> = {
  V: 'V · สายดูภาพ',
  A: 'A · สายฟังเล่า',
  R: 'R · สายอ่านสรุป',
  K: 'K · สายลองทำจริง',
};

export function AppShell({
  children,
  title,
  subtitle,
  varkMode: propVarkMode,
  onVarkChange,
  backHref,
  showBottomNav = true,
}: AppShellProps) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [userHash, setUserHash] = useState<string>('');
  const [isMock, setIsMock] = useState<boolean>(
    () => !isLiffConfigured() || isLocalPreviewMode()
  );
  const [liffError, setLiffError] = useState<string | null>(null);
  const [internalVark, setInternalVark] = useState<VarkMode>(propVarkMode || 'V');
  const [toast, setToast] = useState<string | null>(null);
  const [hasUnreadSim, setHasUnreadSim] = useState(false);
  const [sfxOn, setSfxOn] = useState<boolean>(true);

  useEffect(() => {
    setSfxOn(isSfxEnabled());
    const handleGlobalClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const interactive = target?.closest('button, a');
      if (!interactive) return;
      if (interactive.getAttribute('data-sfx') === 'none') return;
      playSfx('pop');
    };
    document.addEventListener('click', handleGlobalClick, { capture: true });
    return () => {
      document.removeEventListener('click', handleGlobalClick, { capture: true });
    };
  }, []);

  const toggleSfx = () => {
    const next = !sfxOn;
    setSfxOn(next);
    setSfxEnabled(next);
    if (next) {
      playSfx('step');
    }
  };

  const activeVark = propVarkMode ?? internalVark;

  useEffect(() => {
    if (propVarkMode) {
      setInternalVark(propVarkMode);
    }
  }, [propVarkMode]);

  useEffect(() => {
    let cancelled = false;
    initLiff().then(async (res) => {
      if (cancelled) return;
      setIsMock(res.isMock);
      if (res.error) {
        setLiffError(res.error);
        return;
      }
      if (!res.userHash) return;

      setUserHash(res.userHash);
      if (!propVarkMode) {
        try {
          const user = await getUser(res.userHash);
          if (!cancelled && user?.varkMode) {
            setInternalVark(user.varkMode);
          }
        } catch {
          // Ignore when onboarding hasn't completed yet
        }
      }
    });

    const unsub = subscribeSimUpdates((detail) => {
      const mockActive = !isLiffConfigured() || isLocalPreviewMode();
      if (detail.varkMode) {
        setInternalVark(detail.varkMode);
        onVarkChange?.(detail.varkMode);
      }
      if (detail.openDrawer && mockActive) {
        setDrawerOpen(true);
        setHasUnreadSim(false);
      } else if (mockActive) {
        setHasUnreadSim(true);
      }
      if (detail.toast) {
        setToast(detail.toast);
      }
    });

    return () => {
      cancelled = true;
      unsub();
    };
  }, [propVarkMode, onVarkChange]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <div className="max-w-md mx-auto min-h-dvh flex flex-col bg-surface text-ink border-x border-line/80 shadow-[0_0_40px_rgba(24,24,27,0.06)] relative">
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-surface/95 backdrop-blur-sm border-b border-line px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {backHref ? (
              <Link
                href={backHref}
                aria-label="ย้อนกลับ"
                className="w-8 h-8 rounded-xl border border-line bg-white flex items-center justify-center text-ink hover:border-brand transition-colors shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </Link>
            ) : (
              <Link
                href="/mission"
                aria-label="1st-ep หน้าหลัก"
                className="w-9 h-9 rounded-full overflow-hidden shrink-0 shadow-xs ring-1 ring-brand/15 bg-white"
              >
                <img
                  src="/images/logo.png"
                  alt="1st-ep Logo"
                  className="w-full h-full object-cover"
                />
              </Link>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold tracking-tight text-ink truncate">
                  {title || '1st-ep'}
                </span>
              </div>
              {subtitle ? (
                <p className="text-[11px] text-muted truncate">{subtitle}</p>
              ) : (
                <p className="text-[11px] text-muted truncate">
                  3 นาทีจุดประกายความอยากรู้ใน LINE
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-sfx="none"
              onClick={toggleSfx}
              aria-label={sfxOn ? 'ปิดเสียงเอฟเฟก' : 'เปิดเสียงเอฟเฟก'}
              title={sfxOn ? 'เสียงเอฟเฟก: เปิด' : 'เสียงเอฟเฟก: ปิด'}
              className="w-8 h-8 rounded-full border border-line bg-white flex items-center justify-center text-muted hover:text-brand hover:border-brand transition-colors cursor-pointer shrink-0"
            >
              {sfxOn ? (
                <Volume2 className="w-3.5 h-3.5 text-brand" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-muted" />
              )}
            </button>
            {isMock ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(true);
                    setHasUnreadSim(false);
                  }}
                  title="สไตล์การเรียนปัจจุบัน"
                  className="inline-flex items-center gap-1 rounded-full bg-accent/15 border border-accent-line px-2.5 py-1 text-[11px] font-bold text-accent-ink hover:bg-accent/25 transition-colors cursor-pointer"
                >
                  <span>{VARK_BADGE_TEXT[activeVark]}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(true);
                    setHasUnreadSim(false);
                  }}
                  aria-label="เปิดแชท LINE จำลอง"
                  className="relative inline-flex items-center gap-1.5 rounded-full bg-brand text-white px-2.5 py-1 text-[11px] font-semibold hover:bg-brand-strong transition-colors cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-accent" />
                  <span>แชท LINE</span>
                  {hasUnreadSim && (
                    <span className="w-2 h-2 rounded-full bg-brand" />
                  )}
                </button>
              </>
            ) : (
              <span
                title="สไตล์การเรียนปัจจุบัน"
                className="inline-flex items-center gap-1 rounded-full bg-accent/15 border border-accent-line px-2.5 py-1 text-[11px] font-bold text-accent-ink"
              >
                <span>{VARK_BADGE_TEXT[activeVark]}</span>
              </span>
            )}
          </div>
        </div>
      </header>

      {/* LIFF Init Diagnostic Banner (shown on inner routes when real LIFF init fails) */}
      {liffError && pathname !== '/' && (
        <div className="mx-4 mt-3 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900 space-y-1.5">
          <div className="flex items-center gap-1.5 font-bold text-rose-800">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>เชื่อมต่อ LINE ไม่สำเร็จ</span>
          </div>
          <p className="text-[11px] text-rose-700 leading-relaxed">
            กรุณาลองเปิดผ่านแอป LINE อีกครั้ง หรือรีเฟรชหน้านี้
          </p>
          <details className="text-[11px] text-rose-800 pt-0.5">
            <summary className="cursor-pointer font-semibold select-none">
              รายละเอียดทางเทคนิคเพิ่มเติม
            </summary>
            <div className="mt-1.5 space-y-1">
              <p className="text-rose-700 break-words">{liffError}</p>
              <p className="leading-relaxed">
                หากทดสอบบนเครื่อง ให้เปิด HTTPS tunnel เช่น{' '}
                <code className="bg-white/80 px-1 py-0.5 rounded border border-rose-200">
                  cloudflared tunnel --url http://localhost:3000
                </code>{' '}
                แล้วนำ URL ไปตั้งเป็น Endpoint URL ใน LINE Developers Console
              </p>
            </div>
          </details>
        </div>
      )}

      {/* Simulator Toast */}
      {toast && (
        <div className="mx-4 mt-3 rounded-xl bg-brand text-white px-3.5 py-2 text-xs font-medium flex items-center justify-between shadow-md">
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-zinc-400 hover:text-white ml-2 cursor-pointer"
          >
            ปิด
          </button>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 px-4 py-5 pb-24">{children}</main>

      {/* Bottom Navigation */}
      {showBottomNav && (
        <nav className="sticky bottom-0 z-20 bg-white/95 backdrop-blur-sm border-t border-line px-4 py-2 flex items-center justify-around">
          <Link
            href="/mission"
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              pathname?.startsWith('/mission') || pathname?.startsWith('/play')
                ? 'bg-brand/12 text-brand-strong'
                : 'text-muted-strong hover:text-ink'
            }`}
          >
            <Compass className="w-4 h-4" />
            <span>สำรวจ 3 นาที</span>
          </Link>

          <Link
            href="/portfolio"
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              pathname?.startsWith('/portfolio')
                ? 'bg-accent/15 text-accent-ink-soft'
                : 'text-muted-strong hover:text-ink'
            }`}
          >
            <Award className="w-4 h-4" />
            <span>คลังความอยากรู้</span>
          </Link>
        </nav>
      )}

      {isMock && (
        <LineSimulatorDrawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          userHash={userHash}
          varkMode={activeVark}
          isMock={isMock}
          onVarkUpdated={(mode) => {
            setInternalVark(mode);
            onVarkChange?.(mode);
          }}
        />
      )}
    </div>
  );
}
