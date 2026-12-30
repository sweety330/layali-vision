import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Core } from '../dist/core/core.js';
import { Jobs } from '../dist/core/jobs.js';

test('the four engines work', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lv4-'));
  writeFileSync(join(dir, 'a.json'), '{"a":1}\n');
  const core = new Core({ enginesDir: resolve('engines'), workspaces: [dir] });
  const jobs = new Jobs(join(dir, '.data'));
  const path = join(dir, 'a.json');
  assert.equal((await core.invoke('code.search', { path, query: 'a' })).data.matches[0].line, 1);
  assert.equal((await core.invoke('quality.check_json', { path })).data.valid, true);
  for (const [tool, input, magic] of [['sound.tone', { hz: 440, ms: 100 }, 'RIFF'], ['texture.checker', { size: 16, cell: 4 }, '\x89PNG']]) {
    const r = jobs.offload(await core.invoke(tool, input));
    assert.ok(Buffer.from(jobs.getArtifact(r.artifacts[0].id).base64, 'base64').toString('latin1').startsWith(magic), tool);
  }
  jobs.close();
  rmSync(dir, { recursive: true });
});
