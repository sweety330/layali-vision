import { closeSync, constants, fstatSync, openSync, readFileSync, readlinkSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join, parse, relative, sep } from 'node:path';

const MAX_BYTES = 1024 * 1024;
const env = process.env;
const SYSTEM = process.platform === 'win32'
  ? [env.SystemRoot, env.ProgramFiles, env['ProgramFiles(x86)'], env.ProgramData, env.APPDATA].filter((p): p is string => !!p)
  : process.platform === 'darwin'
    ? ['/System', '/Library', '/private/etc', '/private/var/db', '/private/var/root', '/dev', '/usr', '/bin', '/sbin', join(homedir(), 'Library')]
    : ['/etc', '/proc', '/sys', '/dev', '/boot', '/root', '/usr', '/bin', '/sbin', '/lib', '/var'];
// Native form resolves letter case and Windows short names.
const canonical = realpathSync.native;
// Name-based: it cannot detect a secret stored under an innocent name.
const SECRET = /^\.|\.env(\.|$)|secret|credential|passw|token|^id_(rsa|dsa|ecdsa|ed25519)|\.(pem|key|p12|pfx|keystore|jks)$/i;

export class Denied extends Error {}
const inside = (root: string, p: string) => {
  const r = relative(root, p);
  return r !== '..' && !r.startsWith('..' + sep) && !isAbsolute(r);
};

export function checkRoot(dir: string): string {
  const real = canonical(dir);
  if (real === parse(real).root || inside(real, homedir()) || SYSTEM.some((s) => inside(s, real)) || real.split(sep).some((p) => SECRET.test(p)))
    throw new Error('Workspace root is not allowed');
  return real;
}

export function readAuthorized(roots: string[], path: unknown): string {
  if (typeof path !== 'string' || !isAbsolute(path) || path.split(/[\\/]/).includes('..')) throw new Denied();
  let fd: number | undefined;
  try {
    const real = canonical(path);
    const root = roots.find((r) => inside(r, real));
    if (!root || relative(root, real).split(sep).some((p) => SECRET.test(p) || (process.platform === 'win32' && p.includes(':')))) throw new Denied();
    fd = openSync(real, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    const s = fstatSync(fd);
    // Hard links can alias files outside the workspace.
    if (!s.isFile() || s.nlink !== 1 || s.size > MAX_BYTES) throw new Denied();
    // Catch a parent directory swapped for a link between check and open.
    if (process.platform === 'linux' && readlinkSync(`/proc/self/fd/${fd}`) !== real) throw new Denied();
    return readFileSync(fd, 'utf8');
  } catch {
    throw new Denied();
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}
