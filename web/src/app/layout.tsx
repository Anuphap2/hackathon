import type { Metadata } from 'next';
import { Noto_Sans_Thai, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const notoSansThai = Noto_Sans_Thai({
  subsets: ['thai', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-noto-thai',
  display: 'swap',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: '1st-ep — เพื่อนคู่เรียน 3 นาทีใน LINE OA',
  description:
    '3 Minutes to Spark Curiosity — LINE MINI App with Reply-Only OA, VARK adaptive experiences, and Next Curiosity discovery paths.',
  icons: {
    icon: '/images/logo.png',
    apple: '/images/logo.png',
  },
  openGraph: {
    title: '1st-ep — เพื่อนคู่เรียน 3 นาทีใน LINE OA',
    description: 'ใช้เวลาเพียง 3 นาที จุดประกายความอยากรู้จนอยากไปเรียนรู้ต่อด้วยตัวเอง',
    images: ['/images/banner.png'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="th"
      className={`${notoSansThai.variable} ${plusJakartaSans.variable}`}
    >
      <body className="min-h-dvh bg-page text-ink antialiased">
        {children}
      </body>
    </html>
  );
}
