'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Award, Compass, Map as MapIcon } from 'lucide-react';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  isActive: (pathname: string) => boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: '/mission',
    label: 'สำรวจ 3 นาที',
    icon: Compass,
    isActive: (p) => p.startsWith('/mission') || p.startsWith('/play'),
  },
  {
    href: '/roadmap',
    label: 'แผนการเรียน',
    icon: MapIcon,
    isActive: (p) => p.startsWith('/roadmap'),
  },
  {
    href: '/portfolio',
    label: 'คลังผลงาน',
    icon: Award,
    isActive: (p) => p.startsWith('/portfolio') || p.startsWith('/proof'),
  },
];

export function BottomNavBar() {
  const pathname = usePathname() || '';

  return (
    <nav
      aria-label="เมนูหลัก"
      className="fixed bottom-0 inset-x-0 z-40 pointer-events-none"
    >
      <div className="max-w-md mx-auto px-3 pb-[max(0.65rem,env(safe-area-inset-bottom))] pt-1.5 pointer-events-auto">
        <div className="grid grid-cols-3 gap-1 rounded-[22px] bg-white/95 backdrop-blur-md border-2 border-[#E2DCFB] p-1.5 shadow-[0_6px_24px_rgba(58,0,248,0.12)]">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.isActive(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                onClick={(e) => {
                  if (active && pathname === item.href) {
                    e.preventDefault();
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                }}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-2xl py-2 px-2 text-[11px] font-bold transition-all min-h-[48px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3A00F8] ${
                  active
                    ? 'bg-[#3A00F8] text-white shadow-[0_3px_0_#2400A8]'
                    : 'text-[#5A5478] hover:bg-[#F3F0FF] hover:text-[#1E1642]'
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] ${
                    active ? 'text-[#FFF839]' : 'text-[#5A5478]'
                  }`}
                  aria-hidden={true}
                />
                <span className="truncate max-w-full leading-tight">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
