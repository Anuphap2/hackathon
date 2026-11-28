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
  title: '1st-ep (SparkStep) — เพื่อนคู่เรียน 3 นาทีใน LINE OA',
  description:
    'Micro-learning LINE MINI App with Reply-Only OA, VARK adaptive templates, and PDPA-safe Skill Proof cards.',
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
      <body className="min-h-dvh bg-[#EFECE6] text-[#18181B] antialiased">
        {children}
      </body>
    </html>
  );
}
