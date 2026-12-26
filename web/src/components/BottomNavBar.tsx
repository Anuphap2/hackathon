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
    label: 'เลือกเรื่อง',
    icon: Compass,
    // A lesson runs through /play and ends on /proof, so both belong to this tab.
    isActive: (p) => ['/mission', '/play', '/proof'].some((path) => p.startsWith(path)),
  },
  {
    href: '/roadmap',
    label: 'เส้นทางเรียน',
    icon: MapIcon,
    isActive: (p) => p.startsWith('/roadmap'),
  },
  {
    href: '/portfolio',
    label: 'คลังผลงาน',
    icon: Award,
    isActive: (p) => p.startsWith('/portfolio'),
  },
];

export function BottomNavBar() {
  const pathname = usePathname() || '';

  return (
    <nav
      aria-label="เมนูหลัก"
      className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md border-t border-line bg-white pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="grid grid-cols-3">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.isActive(pathname);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                onClick={(e) => {
                  if (active && pathname === item.href) {
                    e.preventDefault();
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                }}
                className={`pressable flex h-[3.75rem] flex-col items-center justify-center gap-1 px-2 text-[13px] leading-tight ${
                  active ? 'font-bold text-ink' : 'font-medium text-muted-strong hover:text-ink'
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? 'text-brand' : ''}`} aria-hidden={true} />
                <span className={active ? 'marker px-1' : 'px-1'}>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
