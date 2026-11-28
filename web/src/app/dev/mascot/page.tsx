import { notFound } from 'next/navigation';
import { StarCharacter, type StarMood } from '@/components/StarCharacter';

/**
 * Temporary dev-only gallery of every StarCharacter mood, size and streak badge.
 * Open http://localhost:3000/dev/mascot while running `npm run dev`.
 * Returns 404 in production builds.
 */
export const metadata = { title: 'Mascot gallery (dev)' };

const MOODS: { mood: StarMood; use: string; speech: string }[] = [
  { mood: 'idle', use: 'ค่าเริ่มต้น / รอผู้ใช้', speech: 'เลือกหัวข้อแล้ว กดเริ่มได้เลย' },
  { mood: 'thinking', use: 'กำลังโหลด / AI กำลังเตรียมภารกิจ', speech: 'กำลังเตรียมภารกิจให้นะ รอแป๊บเดียว' },
  { mood: 'celebrate', use: 'ทำภารกิจสำเร็จ / ตอบถูก', speech: 'เย้! ทำสำเร็จแล้ว เก่งมาก' },
];

const SIZES = ['sm', 'md', 'lg'] as const;
const STREAKS = [1, 3, 5];

export default function MascotGalleryPage() {
  if (process.env.NODE_ENV === 'production') notFound();

  return (
    <main className="mx-auto max-w-md p-4 space-y-6">
      <header className="space-y-1">
        <h1 className="text-base font-bold">Mascot gallery (dev only)</h1>
        <p className="text-xs text-[#52525B]">
          ทุกท่าของ <code>&lt;StarCharacter /&gt;</code> แตะตัวละครเพื่อดูท่าเด้ง หน้านี้เปิดได้เฉพาะตอน{' '}
          <code>npm run dev</code>
        </p>
      </header>

      {MOODS.map(({ mood, use, speech }) => (
        <section key={mood} className="rounded-2xl border border-[#E7E1D4] bg-white p-4 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-sm font-bold">
              <code>mood=&quot;{mood}&quot;</code>
            </h2>
            <span className="text-[11px] text-[#71717A]">{use}</span>
          </div>

          <div className="flex items-end gap-4">
            {SIZES.map((size) => (
              <div key={size} className="flex flex-col items-center gap-1">
                <StarCharacter mood={mood} size={size} />
                <span className="text-[10px] text-[#71717A]">size=&quot;{size}&quot;</span>
              </div>
            ))}
          </div>

          <div className="border-t border-[#E7E1D4] pt-3">
            <StarCharacter mood={mood} size="sm" speech={speech} />
          </div>
        </section>
      ))}

      <section className="rounded-2xl border border-[#E7E1D4] bg-white p-4 space-y-3">
        <h2 className="text-sm font-bold">ป้ายระดับตาม streak</h2>
        {STREAKS.map((n) => (
          <StarCharacter key={n} mood="idle" size="sm" streakCount={n} speech={`streakCount = ${n}`} />
        ))}
      </section>
    </main>
  );
}
