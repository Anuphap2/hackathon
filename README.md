<div align="center">

<img src="./images/Playful%201st-ep%20Learning%20Banner.png" alt="1st-ep Learning Banner" width="720" />

# 1st-ep — เพื่อนคู่เรียน 3 นาทีใน LINE OA

**Self-Learning Platform • Hackathon Project (Live Beta Prototype)**

![LINE OA & LIFF](https://img.shields.io/badge/Platform-LINE%20OA%20%26%20LIFF-06C755?style=flat-square&logo=line&logoColor=white)
![Architecture](https://img.shields.io/badge/Architecture-Reply--Only%20(pushCalls%3A%200)-5B21B6?style=flat-square)
![Privacy](https://img.shields.io/badge/Privacy-PDPA--by--Design%20(90d)-0284C7?style=flat-square)
![Track](https://img.shields.io/badge/Hackathon-SMART%20PEOPLE-F59E0B?style=flat-square)

เพื่อนคู่เรียนใน **LINE OA** และ **LINE Mini App (LIFF)** สำหรับผู้ที่อยากเริ่มต้นเรียนรู้ทักษะใหม่ ๆ ภายใน **3 นาที**  
พัฒนาขึ้นเพื่อแข่งขันในงาน Hackathon ภายใต้แนวคิด **SMART PEOPLE** (ส่งเสริมการพัฒนาทักษะของนักเรียน นักศึกษา และคนทำงานในเชียงใหม่)  
ออกแบบภายใต้ **Reply-Only Architecture (`pushCalls: 0`)**, **Template-Driven Tag Injection (`[[TAG]]`)** และ **PDPA-by-Design (มาตรา 19, มาตรา 33, ลบ PII อัตโนมัติ, Retention 90 วัน)**

</div>

---

## แนวคิดและปัญหาที่ต้องการแก้ไข (Problem & Overview)

> *"Knowing it's important still isn't enough"* — *"The first step is always the hardest"*

หลายคนรู้ว่าการเรียนรู้ทักษะใหม่เป็นสิ่งสำคัญ แต่ยังไม่สามารถเริ่มต้นลงมือเรียนได้จริง เนื่องจาก:
- ไม่รู้ว่าจะเริ่มต้นเรียนจากตรงไหน และมีเนื้อหาให้เลือกมากเกินไป
- ไม่มีเวลาเรียนหลักสูตรหรือคอร์สที่ใช้เวลานาน
- ไม่รู้ว่ารูปแบบการเรียนแบบไหนเหมาะกับตัวเอง
- ขาดแรงจูงใจในการเรียนรู้อย่างต่อเนื่อง

**1st-ep** จึงออกแบบมาเพื่อลดอุปสรรคในการเริ่มต้น โดยย่อยทักษะใหม่ให้เป็นบทเรียนสั้น ๆ ประมาณ **3 นาที** ที่เริ่มเรียนได้ทันทีผ่าน LINE ที่ทุกคนใช้อยู่แล้ว

---

## โปรเจกต์นี้ทำอะไรได้บ้าง? (Solution & Core Features)

ระบบทำงานผ่าน **LINE OA** และ **LINE Mini App (LIFF)** โดยมีขั้นตอนการใช้งานหลัก 4 ขั้นตอน:

1. **Add on LINE** — เพิ่มเพื่อนบัญชี LINE OA ของ 1st-ep เพื่อเข้าสู่ระบบการเรียนรู้ได้ทันทีโดยไม่ต้องดาวน์โหลดแอปใหม่ (พร้อมหน้าขอความยินยอม PDPA ก่อนใช้งาน และเก็บข้อมูลสูงสุด 90 วัน)
2. **Pick Your VARK Style** — ทำแบบประเมินและเลือกรูปแบบการเรียนรู้ที่เหมาะกับตัวเองตามโมเดล **VARK**:
   - **V — Visual (การมองเห็น):** เรียนรู้ผ่านภาพ แผนภาพ และอินโฟกราฟิก
   - **A — Aural / Auditory (การฟัง):** เรียนรู้ผ่านเสียงบรรยายและคำอธิบาย (รองรับ Text-to-Speech ด้วย Edge TTS)
   - **R — Read / Write (การอ่านและเขียน):** เรียนรู้ผ่านบทความและสรุปเนื้อหา
   - **K — Kinesthetic (การลงมือทำ):** เรียนรู้ผ่านแบบฝึกหัด เกมจับคู่ และกิจกรรมปฏิบัติ
3. **Get a 3-Minute Lesson** — พิมพ์หัวข้อที่สนใจในแชท LINE แล้วรับบทเรียนสั้น ~3 นาทีที่ AI ช่วยเรียบเรียงให้ตรงกับสไตล์การเรียนรู้ของผู้เรียน
4. **Practice in LIFF & Track Progress** — เข้าสู่ LINE Mini App เพื่อทำกิจกรรมฝึกฝน/เล่นมินิเกมทบทวนความเข้าใจ ดูแผนการเรียน (Roadmap) และสะสมหลักฐานทักษะ (**Skill Proof**) พร้อมรับคำแนะนำจาก AI

### จุดเด่นของแพลตฟอร์ม
- **Accessibility:** เข้าถึงง่ายผ่าน LINE OA และ LINE Mini App ไม่ต้องติดตั้งแอปเพิ่มเติม
- **Personalized Learning:** ปรับรูปแบบการนำเสนอบทเรียนตามสไตล์ VARK ของผู้เรียนแต่ละคน
- **Microlearning:** บทเรียนกระชับ ~3 นาที ลดแรงต้านในการเริ่มต้นเรียนรู้
- **Progress Tracking & Skill Proof:** ติดตามความก้าวหน้าผ่าน Roadmap และบันทึกหลักฐานการเรียนรู้ (Verified Micro-Artifact)
- **Scalability:** รองรับการขยายผลสู่สถาบันการศึกษาและองค์กร

---

## ภาพตัวอย่างการใช้งานจริง (Screenshots)

### 1. LINE OA — Onboarding, แบบทดสอบ VARK และบทเรียน 3 นาที

<table>
  <tr>
    <td align="center" width="33%">
      <img src="./images/screenshots/01-line-pdpa-and-vark-intro.jpg" alt="PDPA Consent และแนะนำ VARK" width="230" /><br />
      <sub><b>1. PDPA Consent & VARK Intro</b><br />ขอความยินยอม PDPA (90 วัน) และเริ่มประเมินสไตล์การเรียน</sub>
    </td>
    <td align="center" width="33%">
      <img src="./images/screenshots/02-line-vark-quiz-and-lesson.jpg" alt="แบบทดสอบ VARK และบทเรียน 3 นาที" width="230" /><br />
      <sub><b>2. VARK Quiz & 3-Min Lesson</b><br />พิมพ์หัวข้อที่อยากเรียนแล้วรับบทเรียนจาก AI พร้อมแหล่งอ้างอิง</sub>
    </td>
    <td align="center" width="33%">
      <img src="./images/screenshots/03-line-rich-menu.jpg" alt="LINE OA Rich Menu และ Carousel" width="230" /><br />
      <sub><b>3. Rich Menu & Lesson Carousel</b><br />เลือกภารกิจ 3 นาที, คลัง Skill Proof, เปลี่ยน VARK และจัดการ PDPA</sub>
    </td>
  </tr>
</table>

### 2. LINE Mini App (LIFF) — สำรวจบทเรียน & มินิเกมทบทวนความเข้าใจ

<table>
  <tr>
    <td align="center" width="25%">
      <img src="./images/screenshots/04-liff-loading.jpg" alt="หน้าโหลด LIFF" width="190" /><br />
      <sub><b>4. เตรียมพื้นที่การเรียน</b><br />เชื่อมต่อ LINE ID และโปรไฟล์</sub>
    </td>
    <td align="center" width="25%">
      <img src="./images/screenshots/05-liff-explore-vark.jpg" alt="หน้าสำรวจ 3 นาที และสลับโหมด VARK" width="190" /><br />
      <sub><b>5. สำรวจ 3 นาที & สลับ VARK</b><br />เลือก Episode และสลับโหมด V/A/R/K ได้ตลอด</sub>
    </td>
    <td align="center" width="25%">
      <img src="./images/screenshots/06-liff-game-hangman.jpg" alt="มินิเกมทายคำแฮงแมน" width="190" /><br />
      <sub><b>6. ทายคำแฮงแมน</b><br />ทบทวนคำศัพท์และคอนเซ็ปต์หลัก</sub>
    </td>
    <td align="center" width="25%">
      <img src="./images/screenshots/07-liff-game-matching.jpg" alt="มินิเกมจับคู่ความจำ" width="190" /><br />
      <sub><b>7. จับคู่ความจำ</b><br />ฝึกเชื่อมโยงความเข้าใจแบบมีส่วนร่วม</sub>
    </td>
  </tr>
</table>

### 3. ควิซจับเวลา, แผนการเรียนรู้ (Roadmap) และคลัง Skill Proof

<table>
  <tr>
    <td align="center" width="33%">
      <img src="./images/screenshots/08-liff-game-quiz.jpg" alt="ควิซจับเวลา" width="230" /><br />
      <sub><b>8. ควิซจับเวลา</b><br />ทดสอบความเข้าใจพร้อมระบบคำใบ้</sub>
    </td>
    <td align="center" width="33%">
      <img src="./images/screenshots/09-liff-roadmap.jpg" alt="แผนการเรียนรู้ Roadmap" width="230" /><br />
      <sub><b>9. แผนการเรียนรู้ (Roadmap)</b><br />ติดตามความคืบหน้าทีละด่านและสถิติวันต่อเนื่อง</sub>
    </td>
    <td align="center" width="33%">
      <img src="./images/screenshots/10-liff-skill-proof.jpg" alt="คลัง Skill Proof" width="230" /><br />
      <sub><b>10. คลังสรุปการเรียน (Skill Proof)</b><br />สะสมการ์ดสรุป 1 บรรทัดและหลักฐานทักษะ</sub>
    </td>
  </tr>
</table>

---

## กลุ่มเป้าหมาย (Target Users)

| กลุ่มเป้าหมาย | ลักษณะการใช้งาน |
|---|---|
| **นักเรียน / นักศึกษา** | เรียนรู้ทักษะเพิ่มเติมนอกห้องเรียน |
| **First Jobber / วัยทำงาน** | พัฒนาทักษะใหม่ (Upskill / Reskill) เพื่อใช้ในการทำงาน |
| **องค์กรและสถาบัน** | สนับสนุนการเรียนรู้และพัฒนาบุคลากร |

---

## รูปแบบธุรกิจและการขยายผล (Business Model & Growth)

- **Subscription Model** (เริ่มต้นใช้งานฟรี):
  - **Lite (ฟรี):** เริ่มเรียนฟรี 100% จำกัดบางฟีเจอร์ รีเฟรชโควตารายวัน
  - **Plus:** โทเคนเพิ่มขึ้น สร้างคอร์สได้เยอะขึ้น รีเฟรชโควตารายชั่วโมง
  - **Pro:** โทเคนจัดเต็มมากกว่า Plus และปลดล็อกทุกฟีเจอร์เต็มรูปแบบ
- **Future Growth (B2B2C):** ขยายความร่วมมือกับมหาวิทยาลัยและบริษัท เพื่อให้บริการแพลตฟอร์มแก่ผู้เรียนและบุคลากรผ่านองค์กร

---

## เครื่องมือ AI และเทคโนโลยีที่ใช้ (AI Tools & Tech Stack)

- **AI Tools (U.S. AI Tools Used):** Antigravity Gemini, Meta Muse, Claude, ChatGPT, Edge TTS (Text-to-Speech)
- **Platform & Stack:** LINE OA, LINE Mini App (LIFF), Next.js 15, Tailwind CSS v4, Hono, Cloudflare Workers + D1

---

## สถาปัตยกรรม Monorepo

```text
.
├── packages/shared/       # @sparkstep/shared — Types, PRESET_TOPICS (4 หัวข้อ), renderTagTemplate()
├── worker/                # @sparkstep/worker — Hono API + Multi-Agent Pipeline + LINE Webhook + D1/Local JSON
│   ├── src/agents/
│   │   ├── curriculumRouter.ts   # Safety Sentinel + VARK routing -> /play/matching|visual|read|audio
│   │   ├── researcher.ts         # Researcher: Gemini Search Grounding (University OER) + OpenAlex API
│   │   ├── tagFiller.ts          # Tag Filler: Gemini (gemini-3.5-flash-lite) / Groq + Fallback Cache
│   │   ├── roadmapBuilder.ts     # Roadmap Builder: แผนการเรียน 4 ขั้น + ติดตามความคืบหน้า
│   │   └── proofAuditor.ts       # Proof Auditor: PII redaction + Auditor feedback + LINE Flex bubble
│   ├── src/auth.ts               # LIFF ID Token verification + server-side userHash resolution
│   ├── src/db.ts                 # Cloudflare D1 binding OR local .local-d1.json / :memory: + PDPA purge
│   ├── src/tts.ts                # Microsoft Edge TTS (audio/mpeg) + Google Translate TTS fallback
│   ├── src/webhook.ts            # 100% Reply-Only LINE OA Webhook + Simulator JSON replies
│   ├── schema.sql                # users, proofs, mission_cache (90-day expires_at)
│   └── wrangler.toml             # Cloudflare Workers + D1 config
├── web/                   # Next.js 15 App Router + Tailwind CSS v4 (LINE MINI App / LIFF + /roadmap + Simulator)
└── scripts/dev.mjs        # Unified local dev runner (worker :8787 + web :3000)
```

---

## การรัน Local Test Mode (ไม่ต้องมี API Key หรือ Cloudflare Login)

1. ติดตั้ง dependencies ทั้ง workspace:
   ```bash
   npm install
   ```
2. รันระบบทันที (Worker ที่ `http://127.0.0.1:8787` และ Web ที่ `http://127.0.0.1:3000`):
   ```bash
   npm run dev
   ```
3. ทดสอบ Unit & API tests (Agent 1, Agent 2 Fallback, Agent 3 PII Redaction, Webhook Reply-Only + PDPA Art. 33):
   ```bash
   npm test
   ```
4. ตรวจ TypeScript และ Build:
   ```bash
   npm run typecheck
   npm run build
   ```

ใน Local Mode:
- **Database**: ใช้ไฟล์ `.local-d1.json` อัตโนมัติ (CRUD และ 90-day `expires_at` เหมือน D1)
- **AI Tag Filler**: หากไม่มี `GEMINI_API_KEY` จะสลับไปใช้ `fallbackCache.ts` ทันทีใน <5ms
- **LINE OA & LIFF**: มี **LINE OA Simulator Drawer** ในหน้าเว็บ พร้อมปุ่ม Rich Menu 4 ปุ่ม และ `x-simulator: 1` โดยไม่ยิง LINE API จริง

---

## การเชื่อมต่อ Production (LINE OA + Gemini API + Cloudflare D1)

ดูตัวอย่างตัวแปรใน [`.env.example`](./.env.example):

### 1. Gemini API & Groq (Source-Grounded Content)
ตั้งค่า `GEMINI_API_KEY` (default `GEMINI_MODEL=gemini-3.5-flash-lite`, `GEMINI_SEARCH_MODEL=gemini-3.5-flash`) และ `GROQ_API_KEY` (optional)
- Researcher ค้นหาแหล่งอ้างอิงจาก University OER (Google Search Grounding) และ OpenAlex Academic API เพื่อสร้างเนื้อหาแบบ Source-Grounded
- Tag Filler เรียก AI ด้วย `AbortController` 5,000ms timeout หาก timeout หรือ response ไม่ตรง JSON Schema จะ fallback ไปที่ `fallbackCache.ts` อัตโนมัติ

### 2. LINE Messaging API & LIFF (100% Reply-Only)
1. ตั้งค่า `LINE_CHANNEL_ACCESS_TOKEN` และ `LINE_CHANNEL_SECRET` ใน Worker secrets (`wrangler secret put ...`)
2. ชี้ Webhook URL ใน LINE Developers Console มาที่ `https://<your-worker>/api/webhook`
   - Webhook ตรวจ `X-Line-Signature` (HMAC-SHA256)
   - ตอบกลับผ่าน `https://api.line.me/v2/bot/message/reply` เท่านั้น (`pushCalls: 0`)
   - รองรับ `follow`, `message`, และ `postback` (`action=start_mission`, `action=open_portfolio`, `action=vark_menu`, `action=set_vark&mode=V|A|R|K`, `action=pdpa_menu`, `action=pdpa_delete`)
3. ตั้งค่า `NEXT_PUBLIC_LIFF_ID` ใน `web` เพื่อเปลี่ยนจาก Mock LIFF เป็น `@line/liff` จริง

### 3. Cloudflare Workers + D1
```bash
cd worker
npx wrangler d1 create sparkstep-db
# นำ database_id ใส่ใน worker/wrangler.toml
npx wrangler d1 execute sparkstep-db --file=./schema.sql --remote
npx wrangler deploy
```

### 4. Supabase (ที่เก็บข้อมูลเมื่อรันบน Vercel)
1. สร้างโปรเจกต์ใน Supabase แล้วรัน [`worker/supabase-schema.sql`](./worker/supabase-schema.sql) ใน SQL Editor (รันซ้ำได้)
2. ตั้ง `SUPABASE_URL` และ `SUPABASE_SECRET_KEY` ใน `.env` และใน Vercel ห้ามใช้ชื่อที่ขึ้นต้นด้วย `NEXT_PUBLIC_`
3. เปิด `/api/health` แล้วตรวจว่า `mode` เป็น `supabase`

ถ้าตั้งค่าแล้วเชื่อมต่อไม่ได้ ระบบจะแจ้งข้อผิดพลาด ไม่สลับไปใช้ที่เก็บชั่วคราว

---

## API Endpoints

| Method | Path | รายละเอียด |
|---|---|---|
| `GET` | `/api/health` | สถานะ Worker, D1/Local mode, Gemini, LINE, `pushCalls: 0` |
| `GET` | `/api/user?userHash=...` | ดึงโปรไฟล์ผู้ใช้ (คืน 404 หากยังไม่ onboarding) |
| `POST` | `/api/onboarding` | บันทึก PDPA Consent (มาตรา 19) + VARK เริ่มต้น |
| `POST` | `/api/vark` | อัปเดตโหมด VARK |
| `POST` | `/api/mission/generate` | Agent 1 + Agent 2 สร้าง `MissionTagPayload` (`[[TAG]]`) |
| `POST` | `/api/proof/submit` | Agent 3 ลบ PII + สร้าง `Verified Micro-Artifact` Flex JSON |
| `GET` | `/api/portfolio?userHash=...` | ดึงรายการ Proof Artifacts + สถิติ |
| `DELETE` | `/api/user?userHash=...` | ลบข้อมูลผู้ใช้และ Proof ทั้งหมดทันที (PDPA มาตรา 33) |
| `POST` | `/api/webhook` | LINE OA Reply-Only Webhook (รองรับ Simulator & LINE Live) |
