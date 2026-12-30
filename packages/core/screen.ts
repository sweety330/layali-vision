import { execFile } from 'node:child_process';

// Fixed commands only. The operator picks one; the agent cannot.
const SOURCES: Record<string, [string, string[]]> = {
  adb: ['adb', ['exec-out', 'screencap', '-p']],
  wayland: ['grim', ['-']],
  x11: ['import', ['-window', 'root', 'png:-']],
};

export function capture(source = process.env.LAYALI_SCREEN ?? ''): Promise<string> {
  const command = Object.hasOwn(SOURCES, source) ? SOURCES[source] : undefined;
  if (!command) return Promise.reject(new Error('No screen source'));
  return new Promise((done, fail) => {
    execFile(command[0], command[1], { encoding: 'buffer', timeout: 10000, maxBuffer: 10 * 1024 * 1024 }, (e, out) => {
      if (e || out.subarray(0, 4).toString('latin1') !== '\x89PNG') fail(new Error('Capture failed'));
      else done(out.toString('base64'));
    });
  });
}
