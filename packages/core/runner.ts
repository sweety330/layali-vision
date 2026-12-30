import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const HOST = fileURLToPath(new URL('./host.mjs', import.meta.url));

export function run(dir: string, entry: string, timeoutMs: number, memoryMb: number, message: object): Promise<{ value?: unknown; fail?: 'TIMEOUT' | 'ENGINE_CRASHED' }> {
  return new Promise((done) => {
    const child = spawn(process.execPath,
      ['--permission', `--allow-fs-read=${HOST}`, `--allow-fs-read=${dir}`, `--max-old-space-size=${memoryMb}`, HOST],
      { env: process.platform === 'win32' ? { SystemRoot: process.env.SystemRoot } : {}, cwd: dir, stdio: ['ignore', 'ignore', 'ignore', 'ipc'] });
    let settled = false;
    const finish = (r: Parameters<typeof done>[0]) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      child.kill('SIGKILL');
      done(r);
    };
    const timer = setTimeout(() => finish({ fail: 'TIMEOUT' }), timeoutMs);
    child.on('message', (value) => finish({ value }));
    child.on('error', () => finish({ fail: 'ENGINE_CRASHED' }));
    child.on('exit', () => setImmediate(() => finish({ fail: 'ENGINE_CRASHED' })));
    child.send({ ...message, entry: pathToFileURL(join(dir, entry)).href }, (e) => { if (e) finish({ fail: 'ENGINE_CRASHED' }); });
  });
}
