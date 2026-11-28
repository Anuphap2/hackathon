import { serve } from '@hono/node-server';
import { createApp } from './app.js';

const port = Number(process.env.PORT || 8787);
const app = createApp();

serve(
  {
    fetch: app.fetch,
    port
  },
  (info) => {
    console.log(
      `[sparkstep-worker] listening on http://127.0.0.1:${info.port} (local mode: ${
        process.env.LOCAL_DB_PATH || '.local-d1.json'
      }, gemini: ${process.env.GEMINI_API_KEY ? 'live' : 'fallback_cache'})`
    );
  }
);
