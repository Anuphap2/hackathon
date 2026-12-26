import { notFound } from 'next/navigation';
import { StarCharacter } from '@/components/StarCharacter';
import { STAR_ACT_NAMES, type StarAct, type StarMood } from '@/components/starActs';

/**
 * Temporary dev-only gallery of every StarCharacter mood and its acts.
 * Open http://localhost:3000/dev/mascot while running `npm run dev`.
 * Returns 404 in production builds.
 */
export const metadata = { title: 'Mascot gallery (dev)' };

const MOODS: { mood: StarMood; use: string; speech: string }[] = [
  { mood: 'idle', use: 'ค่าเริ่มต้น / รอผู้ใช้', speech: 'เลือกหัวข้อแล้ว กดเริ่มได้เลย' },
  { mood: 'thinking', use: 'กำลังโหลด / AI กำลังเตรียมภารกิจ', speech: 'กำลังเตรียมภารกิจให้นะ รอแป๊บเดียว' },
  { mood: 'celebrate', use: 'ทำภารกิจสำเร็จ / ตอบถูก', speech: 'เย้! ทำสำเร็จแล้ว เก่งมาก' },
  { mood: 'encourage', use: 'ตอบผิด / เกิด error (ปลอบ ไม่เศร้า)', speech: 'ไม่เป็นไร ลองใหม่อีกครั้งนะ' },
  { mood: 'sleepy', use: 'streak หลุด / หายไปนาน / หน้าว่าง', speech: 'น้องดาวคิดถึงนะ มาเรียนต่อกัน' },
  { mood: 'listening', use: 'หน้าบทเรียนเสียง', speech: 'ฟังไปด้วยกันนะ' },
];

const STREAKS = [1, 3, 5];

export default function MascotGalleryPage() {
  if (process.env.NODE_ENV === 'production') notFound();

  return (
    <main className="mx-auto max-w-md p-4 space-y-6">
      <header className="space-y-1">
        <h1 className="text-base font-bold">Mascot gallery (dev only)</h1>
        <p className="text-xs text-muted-strong">
          แต่ละอารมณ์มี 3 ท่า ยกเว้น listening ที่มีท่าเดียว ในแอปจะสลับท่าเองหลังเล่นจบรอบ (สุ่มท่าถัดไป) แตะตัวละครเพื่อดูท่าเด้ง
          หน้านี้เปิดได้เฉพาะตอน <code>npm run dev</code>
        </p>
      </header>

      {MOODS.map(({ mood, use, speech }) => (
        <section key={mood} className="rounded-2xl border border-line bg-white p-4 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-sm font-bold">
              <code>mood=&quot;{mood}&quot;</code>
            </h2>
            <span className="text-xs text-muted">{use}</span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {STAR_ACT_NAMES[mood].map((_, i) => (i + 1) as StarAct).map((act) => (
              <div key={act} className="flex flex-col items-center gap-1 text-center">
                <StarCharacter mood={mood} size="md" act={act} />
                <span className="text-xs font-bold">ท่า {act}</span>
                <span className="text-xs text-muted leading-tight">{STAR_ACT_NAMES[mood][act - 1]}</span>
              </div>
            ))}
          </div>

          <div className="border-t border-line pt-3 space-y-1">
            <span className="text-xs text-muted">แบบที่ใช้ในแอป (สลับท่าอัตโนมัติ)</span>
            <StarCharacter mood={mood} size="sm" speech={speech} />
          </div>
        </section>
      ))}

      <section className="rounded-2xl border border-line bg-white p-4 space-y-3">
        <h2 className="text-sm font-bold">ป้ายระดับตาม streak</h2>
        {STREAKS.map((n) => (
          <StarCharacter key={n} mood="idle" size="sm" streakCount={n} speech={`streakCount = ${n}`} />
        ))}
      </section>
    </main>
  );
}
