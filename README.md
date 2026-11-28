# 1st-ep (SparkStep) — LINE OA Reply-Only Micro-Learning & Skill Proof

เพื่อนคู่เรียนใน LINE OA สำหรับผู้ที่อยากเริ่มเรียนสิ่งใหม่ใน 3 นาทีต่อวัน  
ออกแบบภายใต้ **Reply-Only 100% Architecture (`pushCalls: 0 = ฿0`)**, **Template-Driven Tag Injection (`[[TAG]]`)** และ **PDPA-by-Design (มาตรา 19, มาตรา 33, ลบ PII อัตโนมัติ, Retention 90 วัน)**

---

## สถาปัตยกรรม Monorepo

```text
.
├── packages/shared/       # @sparkstep/shared — Types, PRESET_TOPICS (4 หัวข้อ), renderTagTemplate()
├── worker/                # @sparkstep/worker — Hono API + 3 AI Agents + LINE Webhook + D1/Local JSON adapter
│   ├── src/agents/
│   │   ├── curriculumRouter.ts   # Agent 1: Safety check + VARK routing -> /play/matching|visual|read
│   │   ├── tagFiller.ts          # Agent 2: Gemini 2.5 Flash-Lite (5s timeout) + Fallback Cache
│   │   ├── fallbackCache.ts      # Curated Thai+English mission tags for 4 presets + custom topics
│   │   └── proofAuditor.ts       # Agent 3: PII redaction + Auditor feedback + LINE Flex bubble
│   ├── src/db.ts                 # Cloudflare D1 binding OR local .local-d1.json / :memory:
│   ├── src/webhook.ts            # 100% Reply-Only LINE OA Webhook + Simulator JSON replies
│   ├── schema.sql                # users, proofs, mission_cache (90-day expires_at)
│   └── wrangler.toml             # Cloudflare Workers + D1 config
├── web/                   # Next.js 15 App Router + Tailwind CSS v4 (LINE MINI App / LIFF + Simulator)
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

### 1. Gemini API (Agent 2)
ตั้งค่า `GEMINI_API_KEY` (และ `GEMINI_MODEL=gemini-2.5-flash-lite`)
- Worker จะเรียก Gemini REST API ด้วย `AbortController` 5,000ms timeout
- หาก timeout หรือ response ไม่ตรง JSON Schema จะ fallback ไปที่ `fallbackCache.ts` อัตโนมัติ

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
