import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { Jobs } from '../dist/core/jobs.js';

const base = mkdtempSync(join(tmpdir(), 'lv2-'));
const client = new Client({ name: 't', version: '1' }, { versionNegotiation: { mode: 'auto' } });
const call = async (name, args = {}) => JSON.parse((await client.callTool({ name, arguments: args })).content[0].text);

before(async () => {
  writeFileSync(join(base, 'a.txt'), 'one two\n');
  await client.connect(new StdioClientTransport({ command: process.execPath, args: ['dist/mcp/server.js'],
    env: { LAYALI_WORKSPACES: base, LAYALI_DATA: join(base, '.data') } }));
});
after(async () => { await client.close(); rmSync(base, { recursive: true, force: true }); });

test('negotiates 2026-07-28 and exposes exactly five tools', async () => {
  assert.equal(client.getNegotiatedProtocolVersion(), '2026-07-28');
  assert.deepEqual((await client.listTools()).tools.map((t) => t.name).sort(), ['describe_tool', 'get_artifact', 'get_job', 'invoke_tool', 'search_tools']);
});
test('discover, invoke, poll', async () => {
  assert.equal((await call('search_tools', { query: 'words' })).tools[0].name, 'sample.text_stats');
  assert.equal((await call('describe_tool', { name: 'sample.text_stats' })).risk, 'read');
  const job = await call('invoke_tool', { name: 'sample.text_stats', input: { path: join(base, 'a.txt') } });
  assert.equal(job.status, 'done');
  assert.equal((await call('get_job', { jobId: job.jobId })).result.data.words, 2);
});
test('errors are structured and access stays restricted', async () => {
  assert.equal((await call('invoke_tool', { name: 'sample.text_stats', input: { path: '/etc/passwd' } })).result.error.code, 'ACCESS_DENIED');
  assert.equal((await call('get_job', { jobId: 'nope' })).error.code, 'NOT_FOUND');
  assert.equal((await call('get_artifact', { id: '../../etc/passwd' })).error.code, 'NOT_FOUND');
});
test('large results become artifacts', () => {
  const jobs = new Jobs(join(base, '.unit'));
  const ref = jobs.putArtifact('hello');
  assert.equal(jobs.getArtifact(ref.id).text, 'hello');
  const out = jobs.offload({ ok: true, data: { s: 'x'.repeat(40000) }, artifacts: [] });
  assert.equal(out.data, null);
  assert.ok(jobs.getArtifact(out.artifacts[0].id).text.length > 40000);
  jobs.close();
});
