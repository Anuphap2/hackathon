# คู่มือการสร้างเกมและ Interactive Template ใหม่ (`1st-ep`)

เอกสารนี้สำหรับนักพัฒนาที่ต้องการสร้าง **เกม, แอนิเมชัน, หรือหน้าเรียนรู้แบบ Interactive ใหม่** ใน `1st-ep` โดยใช้สถาปัตยกรรม **Template-Driven Tag Injection (`[[TAG]]`)**:

- **Dev ทำ Visual & Game Logic ครั้งเดียว** (React + Tailwind + SVG/Animation)
- **AI ทำหน้าที่แค่เติม Content เป็น JSON** ตาม Schema ที่กำหนด -> **ประหยัด Token AI, ตอบเร็ว, Layout ไม่พัง, และมี Fallback Cache รองรับเสมอ**

---

## 1. ภาพรวมการไหลของข้อมูล (Data Flow)

```text
ผู้ใช้เลือกหัวข้อ + โหมด VARK
  │
  ▼
[1] curriculumRouter.ts  ──► ตรวจ Safety + เลือก templateType และ route (/play/...)
  │
  ▼
[2] researcher.ts        ──► ค้นหาข้อมูลจริง (University OER + OpenAlex)
  │
  ▼
[3] tagFiller.ts         ──► สั่ง AI ส่ง JSON เฉพาะ [[TAG]] ของ template นั้น (หรือใช้ fallbackCache.ts)
  │
  ▼
[4] web/src/app/play/<template>/page.tsx  ──► นำ mission.tags ไป Render ใน UI/เกมที่ Dev สร้างไว้
```

---

## 2. Tag Schema ปัจจุบัน (`packages/shared/src/types.ts`)

AI จะคืนค่า JSON กลับมาใส่ใน `MissionTags` ดังนี้:

| Tag | ชนิดข้อมูล | ใช้กับ Template |
|---|---|---|
| `[[TOPIC_TITLE]]` | `string` | ทุกหน้า |
| `[[TOPIC_SUBTITLE]]` | `string` | ทุกหน้า |
| `[[ESTIMATED_MIN]]` | `number` | ทุกหน้า (ค่ามาตรฐาน `3`) |
| `[[ELI12_ANALOGY]]` | `string` | เปรียบเทียบให้เห็นภาพใน 10 วิ |
| `[[MATCH_PAIR_1..4]]` | `{ id, term, meaning }` | `matching` (เกมจับคู่) |
| `[[GAME_CHALLENGES]]` | `Array<{ id, scenario, options: [string, string, string], correctIndex, explanation }>` | `matching` (ด่านบอส 3 ตัวเลือก) |
| `[[VISUAL_PRESET]]` | `{ presetId, mode, leftLabel, rightLabel, paramName, paramUnit, min, max, defaultValue, takeaways }` | `visual` (สไลเดอร์/เปรียบเทียบ) |
| `[[ANIMATION_STEPS]]` | `Array<{ step, title, caption, leftNode, actionLabel, rightNode, highlightRatio, badge }>` | `visual` (แอนิเมชันทีละขั้น) |
| `[[CHEAT_SHEET]]` | `{ line1, line2, line3, example }` | `read` (สรุป 3 บรรทัด) |
| `[[AUDIO_SCRIPT]]` | `{ intro, segments: [{ speaker, text, keyWord }], outro }` | `audio` (บทเล่าส่งให้ Edge TTS อ่าน) |
| `[[QUIZ_PROMPT]]` | `string` | คำถามชวนคิดก่อนไปหน้า `/proof` |
| `[[CHARACTER_CHEER]]` | `string` | ข้อความเชียร์ของน้องดาว `<StarCharacter />` |
| `[[SOURCE_TITLE]]`, `[[SOURCE_URL]]` | `string` | แหล่งอ้างอิงจริง (เติมจาก `researcher.ts` ไม่ให้ AI แต่งเอง) |

---

## 3. ขั้นตอนเพิ่มเกม / Template ใหม่ (4 ขั้น)

สมมติว่าต้องการสร้างเกมใหม่ชื่อ `flashcard`:

### ขั้นที่ 1: เพิ่ม Type ใน `packages/shared`
1. แก้ไข [packages/shared/src/types.ts](packages/shared/src/types.ts):
   - เพิ่ม `'flashcard'` ใน `TemplateType`
   - เพิ่ม `'/play/flashcard'` ใน `PlayRoute`
   - เพิ่ม interface ของข้อมูลเกม เช่น `FlashcardItem` และเพิ่ม `'[[FLASHCARDS]]'?: FlashcardItem[]` ใน `MissionTags`
2. แก้ไข `packages/shared/src/presets.ts` (เพิ่มใน `TEMPLATE_TO_ROUTE`) แล้วรัน:
   ```bash
   npm --workspace=@sparkstep/shared run build
   ```

### ขั้นที่ 2: อัปเดต Router (`worker/src/agents/curriculumRouter.ts`)
- เพิ่มเงื่อนไขใน `routeCurriculum()` เพื่อ map `preferredTemplate` หรือ `varkMode` ไปยัง `templateType: 'flashcard'` และ `route: '/play/flashcard'`

### ขั้นที่ 3: อัปเดต Prompt & Validator (`worker/src/agents/tagFiller.ts` + `fallbackCache.ts`)
1. ใน [worker/src/agents/fallbackCache.ts](file:///d:/hackathon-project/hackathon/worker/src/agents/fallbackCache.ts): เตรียมข้อมูลตัวอย่าง `[[FLASHCARDS]]` ไว้สำหรับโหมดออฟไลน์ / กรณี AI timeout
2. ใน [worker/src/agents/tagFiller.ts](file:///d:/hackathon-project/hackathon/worker/src/agents/tagFiller.ts):
   - ใส่ตัวอย่าง JSON ของ `[[FLASHCARDS]]` เฉพาะตอนที่ `templateType === 'flashcard'` (อย่าส่ง schema ของเกมอื่นเข้าไปใน prompt เพื่อประหยัด Token)
   - เขียน Type Guard (เช่น `isValidFlashcardItem`) ตรวจสอบโครงสร้าง JSON ก่อนส่งให้หน้าเว็บ เพื่อกันกรณี AI ตอบไม่ตรงรูปแบบ

### ขั้นที่ 4: สร้างหน้า Visual / Game (`web/src/app/play/flashcard/page.tsx`)
1. โหลด `mission` จาก `loadActiveMission()` (และ fallback ด้วย `getActiveMission()` หรือ `generateMission()`)
2. อ่านข้อมูลเกมจาก `mission.tags['[[FLASHCARDS]]']` มา Render ในเกม/แอนิเมชันที่ Dev ออกแบบไว้
3. ใช้คอมโพเนนต์กลางที่มีอยู่แล้วในโปรเจกต์เพื่อไม่ให้โค้ดซ้ำซ้อน:
   - `<AppShell />` — Header + แถบสลับโหมด VARK + ลิงก์ LINE Simulator
   - `<StarCharacter mood="celebrate" speech={mission.tags['[[CHARACTER_CHEER]]']} />` — น้องดาวพร้อมแอนิเมชัน
   - `<AudioStoryPlayer />` — ตัวเล่นเสียง Edge TTS (ถ้าต้องการให้กดฟังในเกม)
   - `<MissionSourcesCard mission={mission} />` — แสดงแหล่งอ้างอิงจาก University OER / OpenAlex
4. ปุ่มท้ายเกมพาไป `/proof` เพื่อสรุป 1 บรรทัดและปลดล็อกขั้นถัดไปบน `/roadmap`

---

## 4. กติกาการออกแบบ Prompt เพื่อประหยัด Token AI

1. **แยก Content ออกจาก Presentation**: ห้ามให้ AI สร้าง HTML, CSS, SVG, หรือ JSX — ให้ AI ส่งเฉพาะข้อความสั้นและตัวเลขใน JSON เท่านั้น
2. **ส่งเฉพาะ Schema ที่ต้องใช้**: ถ้าเล่น `matching` ให้ขอเฉพาะ `[[MATCH_PAIR_1..4]]` และ `[[GAME_CHALLENGES]]` ไม่ต้องขอ `[[ANIMATION_STEPS]]`
3. **จำกัดความยาว Output**: ตั้ง `maxOutputTokens` ให้พอดี, ปิด `thinkingBudget: 0` สำหรับงานเติม Tag, และบังคับ `responseMimeType: 'application/json'`
4. **Reuse Cache 90 วัน**: ผลลัพธ์ที่ผ่านการ validate แล้วจะถูกเก็บใน `mission_cache` (`db.ts`) เพื่อลดการยิง AI ซ้ำในหัวข้อเดิม

---

## 5. Checklist ก่อน Push Template ใหม่

- [ ] `npm --workspace=@sparkstep/shared run build` ผ่าน
- [ ] `npm run typecheck` ผ่านทั้ง `shared`, `worker`, `web`
- [ ] `npm test` ผ่านครบ (เพิ่ม unit test สำหรับ Validator และ Route ใหม่ใน `worker/test/agents.test.ts`)
- [ ] `npm run build` (Next.js production build) ผ่านโดยไม่มี Error
