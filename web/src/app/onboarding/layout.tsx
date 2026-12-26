import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'เริ่มต้นใช้งาน' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
