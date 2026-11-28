import { createApp } from './app.js';
import { createStorageAdapter } from './db.js';
import type { WorkerEnv } from './env.js';

export { createApp } from './app.js';
export type { WorkerEnv } from './env.js';

const app = createApp();

export default {
  fetch: app.fetch,
  async scheduled(_event: ScheduledEvent, env: WorkerEnv, ctx: ExecutionContext): Promise<void> {
    const storage = createStorageAdapter(env);
    ctx.waitUntil(storage.purgeExpiredRecords().then(() => undefined));
  }
};
