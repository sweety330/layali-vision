import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, linkSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { Core } from '../dist/core/core.js';

let base, ws, engines, core;
const trusted = ['lazy', 'writer', 'netty', 'crash', 'hang', 'badout', 'probe', 'sample'];
const read = (path, c = core) => c.invoke('sample.text_stats', { path });
const code = async (p) => (await p).error?.code;

function fixture(id, body, extra = {}) {
  const dir = join(engines, id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'engine.mjs'), body);
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify({
    id, version: '1.0.0', apiVersion: '1', entry: 'engine.mjs',
    permissions: { filesystem: [], network: [], subprocess: false },
    runtime: { type: 'process', timeoutMs: 1500, memoryMb: 64 },
    tools: [{ name: 't', description: 'd', risk: 'read', inputSchema: { type: 'object' }, outputSchema: { type: 'object' } }],
    ...extra }));
}
const engine = (invoke) => `export default { async init(){}, async invoke(){ ${invoke} }, async dispose(){} };`;
const ok = engine('return { ok: true, data: {}, artifacts: [] }');

before(() => {
  base = mkdtempSync(join(tmpdir(), 'lv-'));
  ws = join(base, 'ws'); engines = join(base, 'engines');
  mkdirSync(join(ws, '.ssh'), { recursive: true }); mkdirSync(engines);
  writeFileSync(join(ws, 'a.txt'), 'one two\nthree\n');
  writeFileSync(join(ws, '.env'), 'X=1'); writeFileSync(join(ws, 'prod.env'), 'X=1');
  writeFileSync(join(ws, '.ssh', 'config'), 'x'); writeFileSync(join(ws, 'credentials.json'), '{}');
  writeFileSync(join(ws, 'server.pem'), 'x'); writeFileSync(join(base, 'outside.txt'), 'no');
  // Windows may refuse symlinks without Developer Mode; the path is then simply missing.
  try {
    symlinkSync(join(base, 'outside.txt'), join(ws, 'link.txt'));
    symlinkSync(join(ws, '.env'), join(ws, 'env-link.txt'));
  } catch (e) { if (process.platform !== 'win32') throw e; }
  linkSync(join(base, 'outside.txt'), join(ws, 'hard.txt'));
  core = new Core({ enginesDir: resolve('engines'), workspaces: [ws] });
});
after(() => rmSync(base, { recursive: true, force: true }));

test('sample runs', async () => {
  assert.deepEqual((await read(join(ws, 'a.txt'))).data, { lines: 2, words: 3, bytes: 14 });
});
test('bad input and unknown tool are structured errors', async () => {
  assert.equal(await code(core.invoke('sample.text_stats', { nope: 1 })), 'INVALID_INPUT');
  assert.equal(await code(core.invoke('sample.missing', {})), 'UNKNOWN_TOOL');
});
test('traversal, escapes and links are denied', async () => {
  for (const p of [join(ws, '..', 'outside.txt'), ws + '/../outside.txt', 'a.txt', '/etc/passwd', join(ws, 'link.txt'), join(ws, 'hard.txt')])
    assert.equal(await code(read(p)), 'ACCESS_DENIED', p);
});
test('secret files are denied', async () => {
  for (const f of ['.env', 'prod.env', '.ssh/config', 'credentials.json', 'server.pem', 'env-link.txt'])
    assert.equal(await code(read(join(ws, f))), 'ACCESS_DENIED', f);
});
test('no workspace means no access; system roots are rejected', async () => {
  const none = new Core({ enginesDir: resolve('engines'), workspaces: [] });
  assert.equal(await code(read(join(ws, 'a.txt'), none)), 'ACCESS_DENIED');
  for (const root of ['/', '/etc', '/proc'])
    assert.throws(() => new Core({ enginesDir: engines, workspaces: [root] }));
});
test('listing loads no engine code', () => {
  fixture('lazy', `globalThis.__lvLoaded = true; ${ok}`);
  const c = new Core({ enginesDir: engines, workspaces: [], trusted });
  assert.ok(c.list().some((t) => t.name === 'lazy.t'));
  assert.equal(globalThis.__lvLoaded, undefined);
});
test('only read tools with no extra permissions run', async () => {
  const tool = { name: 't', description: 'd', inputSchema: { type: 'object' }, outputSchema: { type: 'object' } };
  fixture('writer', ok, { tools: [{ ...tool, risk: 'write' }] });
  fixture('netty', ok, { permissions: { filesystem: [], network: ['x.test'], subprocess: false } });
  const c = new Core({ enginesDir: engines, workspaces: [], trusted });
  assert.equal(await code(c.invoke('writer.t', {})), 'APPROVAL_REQUIRED');
  assert.equal(await code(c.invoke('netty.t', {})), 'NOT_ALLOWED');
  assert.equal(await code(new Core({ enginesDir: engines, workspaces: [] }).invoke('lazy.t', {})), 'NOT_ALLOWED');
});
test('crash, hang and bad output leave the core working', async () => {
  fixture('crash', engine('process.exit(3)'));
  fixture('hang', engine('for(;;){}'));
  fixture('badout', engine('return { ok: true, data: 5, artifacts: [] }'));
  const c = new Core({ enginesDir: engines, workspaces: [], trusted });
  assert.equal(await code(c.invoke('crash.t', {})), 'ENGINE_CRASHED');
  assert.equal(await code(c.invoke('hang.t', {})), 'TIMEOUT');
  assert.equal(await code(c.invoke('badout.t', {})), 'INVALID_OUTPUT');
  assert.equal((await read(join(ws, 'a.txt'))).ok, true);
});
test('engine process cannot read files, spawn, or see env', async () => {
  process.env.LV_SECRET = 's';
  fixture('probe', `import fs from 'node:fs'; import cp from 'node:child_process';
  const tryIt = (f) => { try { f(); return 'allowed' } catch (e) { return e.code } };
  ${engine(`return { ok: true, artifacts: [], data: { fs: tryIt(() => fs.readFileSync(${JSON.stringify(join(base, 'outside.txt'))})), sp: tryIt(() => cp.execFileSync('true')), env: process.env.LV_SECRET ?? null } }`)}`);
  const r = await new Core({ enginesDir: engines, workspaces: [], trusted }).invoke('probe.t', {});
  assert.deepEqual(r.data, { fs: 'ERR_ACCESS_DENIED', sp: 'ERR_ACCESS_DENIED', env: null });
});
test('CLI prints JSON', () => {
  const run = (...a) => JSON.parse(execFileSync(process.execPath, ['dist/cli/main.js', ...a], { env: { ...process.env, LAYALI_WORKSPACES: ws } }));
  assert.ok(run('list').some((t) => t.name === 'sample.text_stats'));
  assert.equal(run('describe', 'sample.text_stats').risk, 'read');
  assert.equal(run('invoke', 'sample.text_stats', JSON.stringify({ path: join(ws, 'a.txt') })).ok, true);
});
