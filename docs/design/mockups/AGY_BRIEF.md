You are building a design mockup. Work only inside this repository folder.

READ FIRST (all three, completely):
1. docs/design/sticker-edtech-spec.md  -> the design system. Follow every rule, especially section 5 (shape/depth), section 6 (signature elements), section 7 (components) and section 11 (checklist).
2. docs/design/mockups/content.md      -> the only text you may use. Copy it verbatim.
3. web/src/components/StarCharacter.tsx -> copy ONLY the SVG drawing of the mascot (the <svg> ... </svg> part) into the mockup as static inline SVG. Replace `{`clip-l-${uid}`}`-style JSX ids with plain unique ids per instance (e.g. clip-l-1), convert JSX attributes to HTML (className->class, strokeWidth->stroke-width, strokeLinecap->stroke-linecap, strokeLinejoin->stroke-linejoin, stopColor->stop-color, textAnchor->text-anchor, fontWeight->font-weight, fontSize->font-size, clipPath->clip-path). For the "idle" mood use the idle face; for "celebrate" use the celebrate face and the fx-celebrate group. Do not redraw the character yourself.

Do NOT read or copy any other file under web/ (no pages, no other components, no CSS): the current app UI is what we are replacing.

DELIVERABLE: create exactly one file: docs/design/mockups/sticker-edtech-mockup.html
- Single self-contained HTML file. Native CSS with custom properties for every token in spec section 3. Vanilla JS only if needed. No Tailwind, no frameworks. Only external resource allowed: Google Fonts link for Anuphan (400,500,600,700).
- Page background #E9E7F5 (presentation backdrop only). Show three phone frames side by side (wrap on narrow screens), each exactly 390px wide, min-height 844px, background #F9F9F9, radius 36px, 1px #D1D5DB border, overflow hidden, with a small caption above each frame: "1 · /mission", "2 · /play/read", "3 · /proof (สำเร็จ)".
- Screen 1, 2, 3 exactly as described in content.md.
- Every screen: indigo header block per spec 6.1 (white back icon button as a 40px circle with 2px white outline, display title, subtitle, mascot ~110px standing at the bottom-right edge of the header and overlapping ~24px into the content). Speech bubble per spec (white, 2px ink outline, radius 18px, tail pointing to the mascot) placed under or beside the mascot without covering the title.
- Primary/LINE buttons are sticky at the bottom of each frame (16px side padding, safe area 20px bottom), with the sticker shadow and the press state (:active translate 3px + shadow none, 80ms).
- Selected choice tiles use brand fill + white text + 2px ink outline + 3px 3px 0 ink shadow + a check icon (inline SVG, lucide style, stroke 2).
- Use the highlighter mark exactly once on screen 2 (phrase given in content.md) and once on screen 1 (on "3 นาที" in the subtitle).
- Screen 3: record card has the slap-in animation once on load (spec section 8); sparkles in header (max 3); LINE button uses #06C755 fill with ink text and a simple LINE speech-bubble glyph.
- Mascot idle animation: add the CSS keyframes yourself (gentle bob translateY -16 user units over 2.6s, blink every 4.4s via scaleY on the pupils group). Respect prefers-reduced-motion.
- Thai text: no letter-spacing, line-height >= 1.5 for body. Minimum font size 12px anywhere. No soft blur box-shadows anywhere (only hard offset shadows on stickers). No card inside card. No emoji. No gradients except the highlighter mark and the mascot's own gradients.

When done, reply with: the file path, its size in bytes, and a short list of any spec rule you could not follow and why. Do not modify any other file.
