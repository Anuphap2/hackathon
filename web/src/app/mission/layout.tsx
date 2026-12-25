import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'เลือกเรื่อง' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
