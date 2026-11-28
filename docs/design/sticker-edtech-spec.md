# 1st-ep Design Spec: Sticker Edtech

Source of truth for the web app's look and feel (`web/`). When this file conflicts with existing code, this file wins. Colour values are the tokens already declared in `web/src/app/globals.css` `@theme`.

Status: draft v1, waiting for mockup review. Do not change app code from this spec until the mockup is approved.

## 1. Idea in one line

The UI is drawn with the same pen as the mascot. 1st-ep's star character has a thick ink outline, flat colour, and sits like a sticker on the page. Interactive things in the UI (buttons, selected choices, progress, the mascot's speech bubble) get that same ink outline and a hard offset shadow, so they look like stickers you can press. Everything that is only for reading stays flat and quiet.

Derived from the two theme images (measured: solid indigo blocks 22-32% of area, yellow 8-11%, the rest white/light grey; big heavy headings; very rounded shapes; pill buttons; sparkle and lightning motifs) plus the mascot SVG (`web/src/components/StarCharacter.tsx`).

## 2. Principles

1. **One loud thing per screen.** Each screen has one solid indigo block (the header) and one primary yellow button. Everything else is white, grey, or ink.
2. **Stickers are for touching.** Ink outline + hard shadow means "you can press this". Never put it on read-only content.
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
| `accent-line` | `#E6DD00` | border of yellow surfaces when no ink outline is used | |
| `ink` | `#18181B` | text, sticker outline, sticker shadow | |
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
| Button (all) | pill (999px) | 2px `ink` | primary: `3px 3px 0 ink`; secondary: none |
| Choice tile (topic, VARK, quiz option) | 16px | 2px `line`; selected: 2px `ink` | selected only: `3px 3px 0 ink` |
| Input / textarea | 14px | 2px `line`; focus: 2px `brand` + 3px `brand-tint` ring | none |
| Speech bubble | 18px | 2px `ink` | none, with a tail pointing at the mascot |
| Progress bar | pill, height 14px | 2px `ink` track, white inside | fill `brand` |
| Level sticker | pill | 1.5px `ink` | `2px 2px 0 ink`, rotated -3deg |

- Soft blur shadows (`shadow-sm`, `shadow-md`...) are not used anywhere.
- Press state of a sticker: `translate(3px, 3px)` and shadow goes to 0, 80ms. It must feel like pressing a sticker into the page.

## 6. Signature elements (use sparingly)

1. **Indigo header block** at the top of every screen: back button (white outline icon button), display title in white, one line of subtitle in white at 85% opacity, the mascot standing at the bottom-right edge of the block and overlapping 24px into the content below. Header text keeps ~108px right padding so it never runs under the mascot.
2. **Highlighter mark**: one key phrase per section gets a yellow mark behind the lower half of the text (`background: linear-gradient(transparent 55%, #FFF839 55%)`). This replaces coloured pills and badges for emphasis. On the indigo header the highlight is yellow text instead (`accent` on `brand`, 7.39:1); never put a yellow mark under white text.
3. **Sparkle and bolt motifs**: 4-point sparkle and lightning bolt as inline SVG, yellow on indigo or ink on white. Only in the header and in the success state. Maximum 3 per screen.
4. **Tilted level sticker**: the streak level ("Lv.2 ดาวไฟแรง") as a yellow pill rotated -3deg. Maximum 1 tilted element per screen.

## 7. Components

- **Primary button**: yellow fill, ink text, 2px ink outline, hard shadow, height 52px, full width on mobile. One per screen. Disabled: `surface` fill, `muted` text, 2px dashed `line`, no shadow.
- **Secondary button**: white fill, ink text, 2px ink outline, no shadow.
- **LINE button**: `line-green` fill, ink text, 2px ink outline, hard shadow, LINE glyph on the left. Only for "ส่งเข้าแชต LINE" and similar.
- **Text button**: brand text, underline on hover, no border.
- **Choice tile**: white, 2px `line`. Selected: `brand` fill, white text, 2px ink outline, hard shadow, check icon. Done/matched: `brand-tint` fill, `brand-strong` text, no shadow.
- **Card**: white, 1px `line`, radius 20px, 16px padding. Used for content that must be read as one unit (cheat sheet, record). Not used to wrap a whole section.
- **Section**: H2 + content, 28px gap between sections. No border, no background.
- **Mascot + speech bubble**: mascot stands on the page, never inside a card. Bubble is white with a 2px ink outline and a tail.
- **Icons**: lucide, 20px, stroke 2. Only where the icon carries meaning (play, lock, check, back, send). Remove icons that only decorate a heading.

## 8. Motion

- Mascot: CSS keyframes already in `globals.css` (idle bob, blink, glance, wave; celebrate; thinking).
- Sticker press: 80ms translate + shadow.
- Speech bubble pop-in: 350ms when the text changes.
- Success: the level sticker or record card "slaps" in once (scale 1.12 to 1, rotate -6deg to -3deg, 300ms).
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
| `/roadmap` | แผนการเรียน | เริ่มขั้นนี้ | progress bar sticker; steps as cards, current step outlined in ink |
| `/portfolio` | คลังบันทึกของฉัน | ไปภารกิจถัดไป | stats as plain numbers (display size), delete data as danger text button at the bottom |
| `/onboarding` | ยินดีต้อนรับ | เริ่มใช้งาน | consent checkboxes as choice tiles |

## 11. Anti-slop checklist (run before merging UI work)

- [ ] Text smaller than 12px: 0
- [ ] Card inside card: 0
- [ ] Soft blur shadows (`shadow-xs/sm/md/lg`): 0
- [ ] Indigo header blocks per screen: exactly 1
- [ ] Primary yellow buttons per screen: at most 1
- [ ] Yellow used as text or icon on white: 0
- [ ] Tilted elements per screen: at most 1; sparkles at most 3
- [ ] Icons that only decorate a heading: 0
- [ ] Agent names, English-in-brackets labels, "Verified": 0
- [ ] WCAG AA contrast audit: 0 failures
- [ ] Works at 375px and 430px with no horizontal overflow

## 12. Decisions and open questions

| Item | Decision |
|---|---|
| Style | Sticker Edtech (user, 2026-11-28) |
| Corners | Follow the theme images (rounded, pill buttons) for this project. Adjust `radius` tokens if the user prefers tighter corners. |
| Font | Anuphan (blueprint). Open: confirm after mockup. |
| Animation library | None; CSS only. |
| LINE green | Only on LINE actions, ink text. |
