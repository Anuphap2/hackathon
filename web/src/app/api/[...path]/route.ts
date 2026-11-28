import { createApp } from '@sparkstep/worker';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const app = createApp();

async function handle(req: Request): Promise<Response> {
  return app.fetch(req);
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const DELETE = handle;
export const PATCH = handle;
export const OPTIONS = handle;
