#!/usr/bin/env node
import { delimiter } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Core } from '../core/core.js';
import { Jobs } from '../core/jobs.js';

const [cmd, name, json] = process.argv.slice(2);
const error = (code: string, message: string) => ({ ok: false, error: { code, message, retryable: false } });
let out: any;
try {
  // Workspaces come from the operator's environment, never from tool input or CLI arguments.
  const core = new Core({
    enginesDir: fileURLToPath(new URL('../../engines', import.meta.url)),
    workspaces: (process.env.LAYALI_WORKSPACES ?? '').split(delimiter).filter(Boolean),
  });
  const jobs = () => new Jobs(process.env.LAYALI_DATA ?? fileURLToPath(new URL('../../.layali', import.meta.url)));
  if (cmd === 'pending') out = jobs().pending();
  else if (cmd === 'audit') out = jobs().auditLog();
  else if (cmd === 'approve' || cmd === 'deny') {
    // A terminal check raises the bar; it is not a boundary against a same-user shell.
    out = !process.stdin.isTTY ? error('NOT_ALLOWED', 'Run from an interactive terminal')
      : jobs().decide(name ?? '', cmd === 'approve') ? { ok: true } : error('NOT_FOUND', 'No pending approval');
  }
  else if (cmd === 'list') out = core.list();
  else if (cmd === 'describe') out = core.describe(name ?? '') ?? error('UNKNOWN_TOOL', 'No such tool');
  else if (cmd === 'invoke') {
    let input: unknown, parsed = false;
    try { input = JSON.parse(json ?? ''); parsed = true; } catch {}
    out = parsed ? await core.invoke(name ?? '', input) : error('INVALID_INPUT', 'Input must be JSON');
  } else out = error('USAGE', 'list | describe <tool> | invoke <tool> <json> | pending | approve <id> | deny <id> | audit');
} catch {
  out = error('CONFIG', 'Check engines and LAYALI_WORKSPACES');
}
console.log(JSON.stringify(out));
if (out?.ok === false) process.exitCode = 1;
