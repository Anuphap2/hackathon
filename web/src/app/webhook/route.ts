import { createApp } from '@sparkstep/worker';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const app = createApp();

async function forwardWebhook(req: Request): Promise<Response> {
  const targetUrl = new URL(req.url);
  targetUrl.pathname = '/api/webhook';
  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
  const forwarded = new Request(targetUrl.toString(), {
    method: req.method,
    headers: req.headers,
    body: hasBody ? await req.arrayBuffer() : undefined,
  });
  return app.fetch(forwarded);
}

export const GET = forwardWebhook;
export const POST = forwardWebhook;
export const OPTIONS = forwardWebhook;
