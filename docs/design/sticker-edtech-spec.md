# 1st-ep Design Spec: Sticker Edtech (soft)

Source of truth for the web app's look and feel (`web/`). When this file conflicts with existing code, this file wins. Colour values are the tokens already declared in `web/src/app/globals.css` `@theme`.

Status: draft v3 (brutalist outlines removed; ui-ux-pro-max scrub 2026-11-29), waiting for mockup review. Do not change app code from this spec until the mockup is approved.

## 1. Idea in one line

Flat, friendly illustrated edtech, close to the theme images. The mascot is the only thing drawn with a thick ink outline; the UI around it stays soft: colour blocks, very rounded shapes, and gentle brand-tinted shadows that lift only what you can press. Everything that is only for reading stays flat and quiet.

v1 used ink outlines and hard offset shadows on UI elements. That read as neo-brutalism and was removed at the user's request: do not reintroduce ink borders or `Npx Npx 0` shadows on UI.

Derived from the two theme images (measured: solid indigo blocks 22-32% of area, yellow 8-11%, the rest white/light grey; big heavy headings; very rounded shapes; pill buttons; sparkle and lightning motifs) plus the mascot SVG (`web/src/components/StarCharacter.tsx`).

## 2. Principles

1. **One loud thing per screen.** Each screen has one solid indigo block (the header) and one primary yellow button. Everything else is white, grey, or ink.
2. **Lift is for touching.** A soft brand-tinted shadow means "you can press this". Read-only content has no shadow.
3. **Hierarchy by size, not by boxes.** Separate sections with space and headings. A card never sits inside another card.
4. **Readable Thai first.** Body text 15-16px, nothing under 12px, no letter-spacing on Thai.
5. **Talk like a friend, not like the backend.** No agent names, no English in brackets, no "Verified".

## 3. Colour tokens

| Token (Tailwind) | Hex | Use | Never |
|---|---|---|---|
| `brand` | `#3A00F8` | header block, selected state, progress fill, links, icons that carry meaning | large body text blocks |
| `brand-strong` | `#2D00C9` | hover/pressed of brand, brand text on tint | |
| `brand-tint` | `#EEEAFF` | soft background for "done/matched" states | as page background |
| `accent` | `#FFF839` | primary button fill, highlighter mark, sparkles on indigo, level sticker | text or icons on white (contrast 1.12) |
| `accent-line` | `#E6DD00` | border of yellow surfaces | |
| `ink` | `#18181B` | text | borders or shadows on UI |
| `muted` | `#6B7280` | secondary text (4.83:1 on white, 4.59:1 on surface) | text smaller than 13px |
| `line` | `#E5E7EB` | hairline borders of read-only cards and inputs | |
| `surface` | `#F9F9F9` | page background | |
| white | `#FFFFFF` | cards, inputs, speech bubble | |
| `line-green` | `#06C755` | only buttons that open or send to LINE, with **ink text** (white text fails at 2.26:1) | anything not LINE |
| danger | Tailwind `rose-600/700` | delete data, errors | decoration |

Contrast checked: white on brand 8.28, accent on brand 7.39, ink on accent 15.81, brand on surface 7.87.

## 4. Typography

- Font: **Anuphan** (Google Fonts, weights 400/500/600/700), per the frontend blueprint. Latin and numbers come from the same font. Fallback: `"Noto Sans Thai", system-ui, sans-serif`.
- No `letter-spacing` on Thai text. Line-height never below 1.5 for Thai body.

| Role | Size / line-height | Weight | Example |
|---|---|---|---|
| Display (page title, in header) | 28-30px / 1.25 | 700 | "เลือกเรื่องที่อยากเริ่ม" |
| H2 (section) | 20px / 1.35 | 700 | "เลือกวิธีเรียน" |
| H3 (card title) | 16px / 1.45 | 600 | topic name |
| Body | 15px / 1.65 | 400 | explanations |
| Small | 13px / 1.55 | 500 | helper text, meta |
| Caption (minimum) | 12px / 1.5 | 500 | timestamps, counters |
| Button | 16px / 1 | 700 | "เริ่ม 3 นาทีแรก" |

Bold (600-700) only for display, headings, buttons, and one highlighted phrase per paragraph.

## 5. Shape and depth

| Element | Radius | Border | Shadow |
|---|---|---|---|
| Header block | bottom corners 28px | none | none |
| Read-only card | 20px | 1px `line` | none |
| Button (primary, LINE) | pill (999px) | none | primary: `shadow-cta` `0 8px 20px rgba(58,0,248,.22)`; LINE: `0 8px 20px rgba(6,199,85,.28)` |
| Button (secondary) | pill | 1.5px `#CFC4FF` (brand-soft-line), brand text | none |
| Choice tile (topic, VARK, quiz option) | 16px | 1.5px `line`; hover `#CFC4FF`; selected: `brand` | selected only: `shadow-soft` `0 6px 18px rgba(58,0,248,.16)` |
| Input / textarea | 14px | 2px `line`; focus: 2px `brand` + 3px `brand-tint` ring | none |
| Speech bubble | 18px | 1px `line` | `shadow-soft-sm` `0 2px 10px rgba(24,24,27,.07)`, with a tail pointing at the mascot |
| Progress bar | pill, height 12px | none, track `brand-tint` | fill `brand` |
| Level sticker | pill | none | `0 3px 10px rgba(0,0,0,.18)` (sits on indigo), rotated -3deg |

- Only the four shadow tokens above are allowed (`shadow-soft`, `shadow-soft-sm`, `shadow-cta`, LINE). No grey Tailwind `shadow-sm/md/lg` on cards; no hard offset shadows; no ink borders on UI.
- Press state: `translateY(1px) scale(0.99)` and the shadow drops to `shadow-soft-sm`, 80ms. Choice tiles: `scale(0.98)`.

## 6. Signature elements (use sparingly)

1. **Indigo header block** at the top of every screen: back button (white outline icon button), display title in white, one line of subtitle in white at 85% opacity, and 44px bottom padding. Right below it, a **mascot + speech bubble row**: bubble on the left (flex 1), mascot (~104px) on the right, bottoms aligned; the row is pulled up so the mascot's head overlaps the header by 32px while the bubble stays on the page background. The bubble tail sits at the bubble's vertical middle and points at the mascot's face/body. Never position the mascot absolutely inside the header (its tail then points at empty space).
2. **Highlighter mark**: one key phrase per section gets a yellow mark behind the lower half of the text (`background: linear-gradient(transparent 55%, #FFF839 55%)`). This replaces coloured pills and badges for emphasis. On the indigo header the highlight is yellow text instead (`accent` on `brand`, 7.39:1); never put a yellow mark under white text.
3. **Sparkle and bolt motifs**: 4-point sparkle and lightning bolt as inline SVG, yellow on indigo or ink on white. Only in the header and in the success state. Maximum 3 per screen.
4. **Tilted level sticker**: the streak level ("Lv.2 ดาวไฟแรง") as a yellow pill rotated -3deg. Maximum 1 tilted element per screen.

## 7. Components

- **Primary button**: yellow fill, ink text, no border, `shadow-cta`, height 52px, full width on mobile. One per screen. Disabled: `surface` fill, `muted` text, 2px dashed `line`, no shadow.
- **Secondary button**: white fill, brand text, 1.5px brand-soft-line border, no shadow.
- **LINE button**: `line-green` fill, ink text, no border, green-tinted soft shadow, LINE glyph on the left. Only for "ส่งเข้าแชต LINE" and similar.
- **Text button**: brand text, underline fades in on hover, no border. Hit area at least 44px tall (inline links use `min-height: 44px` with negative vertical margin so the line box does not grow).
- **Back button**: 44px circle, 2px white outline, on the indigo header.
- **Choice tile**: white, 1.5px `line`. Selected: `brand` fill, white text, `shadow-soft`, check icon. Done/matched: `brand-tint` fill, `brand-strong` text, no shadow.
- **Card**: white, 1px `line`, radius 20px, 16px padding. Used for content that must be read as one unit (cheat sheet, record). Not used to wrap a whole section.
- **Section**: H2 + content, 28px gap between sections. No border, no background.
- **Mascot + speech bubble**: mascot stands on the page, never inside a card. Bubble is white with a 1px `line` border, `shadow-soft-sm` and a tail.
- **Icons**: `lucide-react` (same package as the app), stroke 2, three sizes only: 14px (inside the level sticker), 16px (meta rows, small buttons, text buttons), 20px (tiles, primary buttons, back, status lines). Always `aria-hidden` when next to visible text. Use them where they help recognition or action:
  - topic tiles: one icon per topic (AI Prompting `MessageSquareText`, Finance `PiggyBank`, Git `GitBranch`, UI `PanelsTopLeft`), brand colour, yellow when the tile is selected
  - VARK tiles: ดู `Eye`, ฟัง `Headphones`, อ่าน `BookOpen`, ลงมือ `Puzzle`
  - meta: `Clock` for duration, `BookOpen` for learning mode; level sticker `Flame`
  - actions: back `ArrowLeft`, forward buttons trailing `ArrowRight`, copy `Copy`, archive link `Library`, safety line `ShieldCheck`, selected `Check`
  - not on section headings or card titles (decoration only); LINE glyph is a brand mark, not lucide

## 8. Motion

- Mascot: CSS keyframes already in `globals.css` (idle bob, blink, glance, wave; celebrate; thinking).
- Motion tokens: `--dur-press: 120ms`, `--dur-hover: 180ms`, `--ease-out: cubic-bezier(0.2, 0.8, 0.2, 1)`. Do not use one duration for everything.
- Press: `translateY(1px) scale(0.99)` over `dur-press`, shadow drops to `shadow-soft-sm`. Transforms only, so layout never shifts.
- Hover (pointer devices): primary/LINE shadow deepens slightly, secondary border turns `brand`, choice tile border turns `brand-soft-line`.
- Speech bubble pop-in: 350ms when the text changes.
- Success: the record card pops in once (scale 1.06 to 1, opacity 0 to 1, 300ms), resting level.
- No fade/zoom entrance on cards. No GSAP (decided 2026-11-28).
- Everything off under `prefers-reduced-motion`.

## 9. Copy rules

- Thai first. Technical words the learner needs (Prompt, Git, Role) stay in English inline, never as an English label in brackets after Thai.
- Never show internal names: "Agent 3: Proof Auditor & PII Guard" becomes "ตรวจคำและข้อมูลส่วนตัวให้แล้ว".
- Buttons start with a verb, at most 4 words: "เริ่ม 3 นาทีแรก", "ส่งเข้าแชต LINE", "ไปขั้นถัดไป".
- No "Verified", no "100%", no exclamation marks on every line (max one per screen, usually from the mascot).

## 10. Screen mapping

| Screen | Header title | Primary button | Notes |
|---|---|---|---|
| `/mission` | เลือกเรื่องที่อยากเริ่ม | เริ่ม 3 นาทีแรก | topics as choice tiles; VARK mode as 4 choice tiles in a 2x2 grid; streak as tilted sticker in header |
| `/play/*` | topic title (2 lines max) | ไปสรุปสิ่งที่ได้ | content card(s) + micro-check section + mascot (idle) with cheer bubble |
| `/proof` | สรุปสิ่งที่ได้ใน 1 ประโยค | บันทึก | textarea with counter; success state: record card + mascot (celebrate) + sparkles + LINE button + text button "ไปขั้นถัดไป" |
| `/roadmap` | แผนการเรียน | เริ่มขั้นนี้ | progress bar; steps as cards, current step with 1.5px `brand` border + `shadow-soft` |
| `/portfolio` | คลังบันทึกของฉัน | ไปภารกิจถัดไป | stats as plain numbers (display size), delete data as danger text button at the bottom |
| `/onboarding` | ยินดีต้อนรับ | เริ่มใช้งาน | consent checkboxes as choice tiles |

## 11. Anti-slop checklist (run before merging UI work)

- [ ] Text smaller than 12px: 0
- [ ] Card inside card: 0
- [ ] Shadows other than the 4 soft tokens (grey `shadow-xs/sm/md/lg`, hard offset `Npx Npx 0`): 0
- [ ] Ink (`#18181B`) borders on UI elements: 0 (mascot excluded)
- [ ] Indigo header blocks per screen: exactly 1
- [ ] Primary yellow buttons per screen: at most 1
- [ ] Yellow used as text or icon on white: 0
- [ ] Tilted elements per screen: at most 1; sparkles at most 3
- [ ] Icons that only decorate a heading: 0
- [ ] Agent names, English-in-brackets labels, "Verified": 0
- [ ] WCAG AA contrast audit: 0 failures
- [ ] Works at 360px, 375px and 430px with no horizontal overflow
- [ ] Every control is at least 44x44px (including text buttons and the back button)
- [ ] Sticky bottom bar pads with `max(20px, env(safe-area-inset-bottom))` and has a 1px `line` top border
- [ ] Spacing uses the 4/8px scale (4, 8, 12, 16, 20, 24, 28, 32); no 5, 6, 10, 13, 14, 18px
- [ ] Every button has hover + pressed feedback and a visible `:focus-visible` outline; `touch-action: manipulation` on controls
- [ ] Selected tiles expose state (`aria-pressed`/`aria-checked`) and a check icon, not colour alone
- [ ] Decorative SVG (sparkles, mascot in decorative use) is `aria-hidden`

## 12. Decisions and open questions

| Item | Decision |
|---|---|
| Style | Sticker Edtech (user, 2026-11-28); brutalist ink outlines/hard shadows removed, soft depth instead (user, 2026-11-29) |
| Corners | Follow the theme images (rounded, pill buttons) for this project. Adjust `radius` tokens if the user prefers tighter corners. |
| Font | Anuphan (blueprint). Open: confirm after mockup. |
| Animation library | None; CSS only. |
| LINE green | Only on LINE actions, ink text. |
