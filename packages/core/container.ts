import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HOST = fileURLToPath(new URL('./host-stdio.mjs', import.meta.url));

export const containerArgs = (name: string, dir: string, entry: string, memoryMb: number, image: string) => [
  'run', '--rm', '-i', `--name=${name}`, '--network=none', '--read-only', '--cap-drop=ALL',
  '--security-opt=no-new-privileges', '--pids-limit=64', `--memory=${memoryMb}m`, '--user=65534:65534',
  '-v', `${dir}:/engine:ro`, '-v', `${HOST}:/host.mjs:ro`, image, 'node', '/host.mjs', `/engine/${entry}`,
];

export function runContainer(dir: string, entry: string, timeoutMs: number, memoryMb: number, image: string, message: object): Promise<{ value?: unknown; fail?: 'TIMEOUT' | 'ENGINE_CRASHED' }> {
  const bin = process.env.LAYALI_CONTAINER_BIN ?? 'podman';
  const name = `layali-${randomUUID()}`;
  return new Promise((done) => {
    const child = spawn(bin, containerArgs(name, dir, entry, memoryMb, image), { stdio: ['pipe', 'pipe', 'ignore'] });
    let out = '', settled = false;
    const finish = (r: Parameters<typeof done>[0]) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      done(r);
    };
    const timer = setTimeout(() => {
      // Killing the client does not stop the container.
      spawn(bin, ['rm', '-f', name], { stdio: 'ignore' }).on('error', () => {});
      child.kill('SIGKILL');
      finish({ fail: 'TIMEOUT' });
    }, timeoutMs);
    child.stdout.on('data', (d) => { if (out.length < 1_000_000) out += d; });
    child.stdin.on('error', () => {});
    child.on('error', () => finish({ fail: 'ENGINE_CRASHED' }));
    child.on('close', () => {
      try { finish({ value: JSON.parse(out) }); } catch { finish({ fail: 'ENGINE_CRASHED' }); }
    });
    child.stdin.end(JSON.stringify(message));
  });
}
