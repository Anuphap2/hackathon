import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

function loadDotEnvIfPresent() {
  const envPath = path.join(rootDir, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim();
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

function prefixStream(stream, label, colorCode) {
  let buffer = '';
  stream.on('data', (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (line.length > 0) {
        console.log(`\x1b[${colorCode}m[${label}]\x1b[0m ${line}`);
      }
    }
  });
}

function runWorkspaceBuild(workspace) {
  return new Promise((resolve, reject) => {
    const child = spawn(npmCmd, ['--workspace=' + workspace, 'run', 'build'], {
      cwd: rootDir,
      stdio: 'inherit',
      shell: isWin
    });
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${workspace} build failed with exit code ${code}`));
    });
  });
}

async function main() {
  loadDotEnvIfPresent();
  await runWorkspaceBuild('@sparkstep/shared');
  await runWorkspaceBuild('@sparkstep/worker');

  const workerPort = process.env.PORT || '8787';
  const workerOrigin = `http://127.0.0.1:${workerPort}`;
  console.log(`[sparkstep] Starting worker (:${workerPort}) and web (:3000)...`);

  const worker = spawn(npmCmd, ['--workspace=worker', 'run', 'dev'], {
    cwd: rootDir,
    stdio: ['inherit', 'pipe', 'pipe'],
    shell: isWin,
    env: { ...process.env, PORT: workerPort }
  });

  const web = spawn(npmCmd, ['--workspace=web', 'run', 'dev'], {
    cwd: rootDir,
    stdio: ['inherit', 'pipe', 'pipe'],
    shell: isWin,
    env: { ...process.env, PORT: '3000', WORKER_API_URL: workerOrigin }
  });

  prefixStream(worker.stdout, 'worker:8787', '32');
  prefixStream(worker.stderr, 'worker:8787', '33');
  prefixStream(web.stdout, 'web:3000', '36');
  prefixStream(web.stderr, 'web:3000', '35');

  const shutdown = (signal) => {
    console.log(`\n[sparkstep] Received ${signal}, shutting down...`);
    worker.kill('SIGTERM');
    web.kill('SIGTERM');
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  worker.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`[sparkstep] worker exited with code ${code}`);
    }
  });

  web.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`[sparkstep] web exited with code ${code}`);
    }
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
