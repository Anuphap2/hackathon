'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  AlertTriangle,
  Home,
  MessageSquare,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BottomNavBar } from './BottomNavBar';
import { isSfxEnabled, playSfx, setSfxEnabled } from '@/lib/sfx-client';
import type { VarkMode } from '@/lib/api';
import { getUser } from '@/lib/api';
import {
  initLiff,
  isLiffConfigured,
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
  /** Shown under the title, on the brand colour. */
  headerExtra?: React.ReactNode;
  /** During a lesson: a one-row header and no menus, so only the lesson asks for attention. */
  focus?: boolean;
}

const FOCUS_HEADER_BUTTON =
  'pressable flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] text-white cursor-pointer';
const HEADER_BUTTON =
  'pressable flex h-11 shrink-0 items-center justify-center rounded-[14px] border-[1.5px] border-white/50 text-white hover:border-white cursor-pointer';

export function AppShell({
  children,
  title,
  subtitle,
  varkMode: propVarkMode,
  onVarkChange,
  backHref,
  showBottomNav: showBottomNavProp = true,
  headerExtra,
  focus = false,
}: AppShellProps) {
  const showBottomNav = showBottomNavProp && !focus;
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [userHash, setUserHash] = useState<string>('');
  // The simulated chat stands in for LINE only when no LIFF app is set up.
  const isMock = !isLiffConfigured();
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
      const mockActive = !isLiffConfigured();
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

  const sfxIcon = sfxOn ? (
    <Volume2 className="h-5 w-5" aria-hidden="true" />
  ) : (
    <VolumeX className="h-5 w-5" aria-hidden="true" />
  );

  const focusHeader = (
    <header className="on-brand sticky top-0 z-30 flex items-center gap-1 bg-brand px-2 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] text-white">
      <Link href={backHref ?? '/mission'} aria-label="หน้าหลัก" className={FOCUS_HEADER_BUTTON}>
        <Home className="h-5 w-5" aria-hidden="true" />
      </Link>
      <h1 className="line-clamp-2 min-w-0 flex-1 break-words text-[15px] font-bold leading-[1.45]">
        {title || '1st-ep'}
      </h1>
      <button
        type="button"
        data-sfx="none"
        onClick={toggleSfx}
        aria-label="เสียงเอฟเฟกต์"
        aria-pressed={sfxOn}
        className={FOCUS_HEADER_BUTTON}
      >
        {sfxIcon}
      </button>
    </header>
  );

  const fullHeader = (
    <>
      <div className="on-brand sticky top-0 z-30 bg-brand px-4 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between gap-2">
          {backHref ? (
            <Link href={backHref} aria-label="หน้าหลัก" className={`${HEADER_BUTTON} w-11`}>
              <Home className="h-5 w-5" aria-hidden="true" />
            </Link>
          ) : (
            <Link href="/mission" aria-label="1st-ep หน้าหลัก" className="pressable h-11 w-11 shrink-0 overflow-hidden rounded-full">
              <img src="/images/logo-192.png" alt="" width={44} height={44} className="h-full w-full object-cover" />
            </Link>
          )}

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              data-sfx="none"
              onClick={toggleSfx}
              aria-label="เสียงเอฟเฟกต์"
              aria-pressed={sfxOn}
              className={`${HEADER_BUTTON} w-11`}
            >
              {sfxIcon}
            </button>
            {isMock && (
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(true);
                  setHasUnreadSim(false);
                }}
                className={`${HEADER_BUTTON} gap-1.5 px-3 text-[13px] font-semibold`}
              >
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                <span>แชทจำลอง</span>
                {hasUnreadSim && (
                  <span className="h-2 w-2 rounded-full bg-accent">
                    <span className="sr-only">มีข้อความใหม่</span>
                  </span>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      <header className="on-brand rounded-b-[28px] bg-brand px-4 pb-6 pt-2 text-white">
        <h1 className="line-clamp-3 break-words text-2xl font-bold leading-[1.35] text-balance">
          {title || '1st-ep'}
        </h1>
        {/* The pen stroke under the name in the logo. */}
        <svg viewBox="0 0 120 12" width="96" height="10" className="mt-1.5 block" aria-hidden="true">
          <path d="M4 9 C 32 3, 78 2, 116 5" fill="none" stroke="var(--color-accent)" strokeWidth="6" strokeLinecap="round" />
        </svg>
        {subtitle && <p className="mt-2 text-[15px] leading-[1.65]">{subtitle}</p>}
        {headerExtra}
      </header>
    </>
  );

  return (
    <div className="relative mx-auto flex min-h-dvh max-w-md flex-col bg-white text-ink md:border-x md:border-line">
      {focus ? focusHeader : fullHeader}

      {/* LIFF Init Diagnostic Banner (shown on inner routes when real LIFF init fails) */}
      {liffError && pathname !== '/' && (
        <div className="mx-4 mt-3 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900 space-y-1.5">
          <div className="flex items-center gap-1.5 font-bold text-rose-800">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>เชื่อมต่อ LINE ไม่สำเร็จ</span>
          </div>
          <p className="text-xs text-rose-700 leading-relaxed">
            กรุณาลองเปิดผ่านแอป LINE อีกครั้ง หรือรีเฟรชหน้านี้
          </p>
          <details className="text-xs text-rose-800 pt-0.5">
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
        <div role="status" className="mx-4 mt-3 rounded-[14px] bg-ink text-white px-4 py-2 text-[13px] font-medium flex items-center justify-between">
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="min-h-11 min-w-11 -my-2 -mr-2 text-white/85 hover:text-white ml-2 cursor-pointer"
          >
            ปิด
          </button>
        </div>
      )}

      {/* Main Content */}
      <main className={`flex-1 px-4 pt-5 ${showBottomNav ? 'pb-[calc(var(--nav-space)+1.5rem)]' : 'pb-[calc(2rem+env(safe-area-inset-bottom))]'}`}>
        {children}
      </main>

      {showBottomNav && <BottomNavBar />}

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
