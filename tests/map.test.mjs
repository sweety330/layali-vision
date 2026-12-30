import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Core } from '../dist/core/core.js';
import { Jobs } from '../dist/core/jobs.js';

test('maze is deterministic, connected, and exported as OBJ', async () => {
  const core = new Core({ enginesDir: resolve('engines'), workspaces: [] });
  const make = () => core.invoke('map.maze', { width: 5, height: 4, seed: 7 });
  const a = await make();
  assert.deepEqual(a, await make());
  // 11x9 grid; a spanning maze of 20 cells opens 39 squares.
  assert.equal(a.data.walls, 99 - 39);
  assert.match(Buffer.from(a.outputs[0].base64, 'base64').toString(), /^v /);
});
test('interrupted jobs are marked failed', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lv6-'));
  const jobs = new Jobs(dir);
  const { id } = jobs.start(new Promise(() => {}));
  assert.equal(jobs.recover(), 1);
  assert.equal(jobs.get(id).result.error.code, 'INTERRUPTED');
  jobs.close();
  rmSync(dir, { recursive: true });
});
