import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { Jobs } from '../dist/core/jobs.js';

test('approval runs once, with the stored input, and is audited', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lv3-'));
  const jobs = new Jobs(dir);
  const { jobId } = jobs.requestApproval('x.del', { a: 1 }, '1.0.0');
  assert.equal(jobs.claim(jobId), undefined);
  assert.equal(jobs.decide(jobId, true), true);
  assert.deepEqual(jobs.claim(jobId).input, { a: 1 });
  assert.equal(jobs.claim(jobId), undefined);
  const other = jobs.requestApproval('x.del', {}, '1.0.0').jobId;
  jobs.decide(other, false);
  assert.equal(jobs.claim(other), undefined);
  assert.equal(jobs.get(other).status, 'denied');
  assert.ok(jobs.auditLog().length >= 4);
  jobs.close();
  rmSync(dir, { recursive: true });
});
test('approve is refused without a terminal', () => {
  assert.throws(() => execFileSync(process.execPath, ['dist/cli/main.js', 'approve', 'x'], { input: '', stdio: 'pipe' }), /Command failed/);
});

test('container command is locked down (arguments only, no real container)', async () => {
  const { containerArgs } = await import('../dist/core/container.js');
  const a = containerArgs('n', '/e', 'engine.mjs', 64, 'node:24-alpine');
  for (const flag of ['--network=none', '--read-only', '--cap-drop=ALL', '--user=65534:65534']) assert.ok(a.includes(flag));
});
test('missing container runtime is a structured failure', async () => {
  const { runContainer } = await import('../dist/core/container.js');
  process.env.LAYALI_CONTAINER_BIN = 'no-such-binary';
  assert.equal((await runContainer('/e', 'engine.mjs', 1000, 64, 'x', {})).fail, 'ENGINE_CRASHED');
});
