import { readFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * Dev-only: serves the Sticker Edtech design mockup at http://localhost:3000/dev/design
 * Source of truth stays in docs/design/mockups/sticker-edtech-mockup.html (edit that file).
 * Returns 404 in production builds.
 */
export const dynamic = 'force-dynamic';

const MOCKUP = ['docs', 'design', 'mockups', 'sticker-edtech-mockup.html'];

export async function GET() {
  if (process.env.NODE_ENV === 'production') {
    return new Response('Not Found', { status: 404 });
  }

  // `npm --workspace=web run dev` runs with cwd = web/, so the repo root is one level up.
  const candidates = [
    path.join(process.cwd(), '..', ...MOCKUP),
    path.join(process.cwd(), ...MOCKUP),
  ];

  for (const file of candidates) {
    try {
      const html = await readFile(file, 'utf8');
      return new Response(html, {
        headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
      });
    } catch {
      // try the next location
    }
  }

  return new Response(`Mockup not found. Looked in:\n${candidates.join('\n')}`, {
    status: 404,
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  });
}
