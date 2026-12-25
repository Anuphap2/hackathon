import type { Metadata } from 'next';
import { Anuphan } from 'next/font/google';
import './globals.css';

const anuphan = Anuphan({
  subsets: ['thai', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-anuphan',
  display: 'swap',
});

const APP_TITLE = '1st-ep เรียนเรื่องใหม่ใน 3 นาที';
const APP_DESCRIPTION = 'เลือกเรื่องที่สงสัย เรียนสั้น ๆ เล่นเกมทวน แล้วสรุปด้วยคำของตัวเอง เปิดได้จาก LINE';

export const metadata: Metadata = {
  title: { default: APP_TITLE, template: '%s | 1st-ep' },
  description: APP_DESCRIPTION,
  icons: {
    icon: '/images/logo-192.png',
    apple: '/images/logo-192.png',
  },
  openGraph: {
    title: APP_TITLE,
    description: APP_DESCRIPTION,
    images: ['/images/banner.jpg'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={anuphan.variable}>
      <body className="min-h-dvh bg-page text-ink antialiased">{children}</body>
    </html>
  );
}
