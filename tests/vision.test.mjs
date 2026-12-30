import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, chmodSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Core } from '../dist/core/core.js';

test('screenshot needs approval, then returns the PNG (fake adb)', { skip: process.platform === 'win32' }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lv5-'));
  writeFileSync(join(dir, 'adb'), "#!/bin/sh\nprintf '\\211PNG1234'\n"); chmodSync(join(dir, 'adb'), 0o755);
  process.env.PATH = dir + ':' + process.env.PATH;
  process.env.LAYALI_SCREEN = 'adb';
  const core = new Core({ enginesDir: resolve('engines'), workspaces: [] });
  assert.equal((await core.invoke('vision.screenshot', {})).error.code, 'APPROVAL_REQUIRED');
  const r = await core.invoke('vision.screenshot', {}, true);
  assert.equal(r.data.bytes, 8);
  assert.equal(r.outputs[0].mediaType, 'image/png');
  process.env.LAYALI_SCREEN = 'evil';
  assert.equal((await core.invoke('vision.screenshot', {}, true)).error.code, 'CAPTURE_FAILED');
  rmSync(dir, { recursive: true });
});
