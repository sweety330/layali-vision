import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { ArtifactRef, ToolResult } from '../contracts/index.js';

const INLINE_LIMIT = 32 * 1024;

export class Jobs {
  #db; #dir;
  constructor(dataDir: string) {
    this.#dir = join(dataDir, 'artifacts');
    mkdirSync(this.#dir, { recursive: true, mode: 0o700 });
    this.#db = new DatabaseSync(join(dataDir, 'layali.db'));
    this.#db.exec('create table if not exists jobs(id text primary key, status text, result text);' +
      'create table if not exists artifacts(id text primary key, mediaType text, bytes integer);' +
      'create table if not exists approvals(id text primary key, tool text, input text, version text, state text);' +
      'create table if not exists audit(time text, event text, jobId text, tool text, inputHash text)');
  }
  close() { this.#db.close(); }
  /** Call once at server start: jobs left running by a dead server never finish. */
  recover() {
    const result = JSON.stringify({ ok: false, error: { code: 'INTERRUPTED', message: 'Server restarted', retryable: true } });
    return Number(this.#db.prepare("update jobs set status = 'failed', result = ? where status = 'running'").run(result).changes);
  }
  audit(event: string, jobId: string, tool: string, input: unknown) {
    const hash = createHash('sha256').update(JSON.stringify(input) ?? '').digest('hex');
    this.#db.prepare('insert into audit values (?, ?, ?, ?, ?)').run(new Date().toISOString(), event, jobId, tool, hash);
  }
  auditLog() { return this.#db.prepare('select * from audit order by rowid desc limit 100').all(); }
  requestApproval(tool: string, input: unknown, version: string) {
    const id = randomUUID();
    this.#db.prepare('insert into jobs values (?, ?, null)').run(id, 'awaiting_approval');
    this.#db.prepare('insert into approvals values (?, ?, ?, ?, ?)').run(id, tool, JSON.stringify(input), version, 'pending');
    this.audit('requested', id, tool, input);
    return this.get(id)!;
  }
  pending() { return this.#db.prepare("select id, tool, input, version from approvals where state = 'pending'").all(); }
  decide(id: string, approve: boolean) {
    const row = this.#db.prepare("select tool, input from approvals where id = ? and state = 'pending'").get(id);
    if (!row) return false;
    const state = approve ? 'approved' : 'denied';
    this.#db.prepare("update approvals set state = ? where id = ? and state = 'pending'").run(state, id);
    if (!approve) this.#db.prepare('update jobs set status = ? where id = ?').run('denied', id);
    this.audit(state, id, row.tool as string, JSON.parse(row.input as string));
    return true;
  }
  /** Takes an approved call exactly once. The stored input is what runs. */
  claim(id: string) {
    const row = this.#db.prepare("update approvals set state = 'used' where id = ? and state = 'approved' returning tool, input, version").get(id);
    return row && { tool: row.tool as string, input: JSON.parse(row.input as string) as unknown, version: row.version as string };
  }
  start(work: Promise<ToolResult>, id: string = randomUUID()) {
    this.#db.prepare('insert into jobs values (?, ?, null) on conflict(id) do update set status = excluded.status').run(id, 'running');
    const save = (r: ToolResult) => this.#db.prepare('update jobs set status = ?, result = ? where id = ?')
      .run(r.ok ? 'done' : 'failed', JSON.stringify(r), id);
    const finished = work.then((r) => save(this.offload(r)))
      .catch(() => save({ ok: false, error: { code: 'INTERNAL', message: 'Job failed', retryable: false } }));
    return { id, finished };
  }
  get(id: string) {
    const row = this.#db.prepare('select status, result from jobs where id = ?').get(id);
    return row && { jobId: id, status: row.status as string, result: row.result ? JSON.parse(row.result as string) : null };
  }
  putArtifact(text: string | Buffer, mediaType = 'text/plain'): ArtifactRef {
    const ref = { id: randomUUID(), mediaType, bytes: Buffer.byteLength(text) };
    writeFileSync(join(this.#dir, ref.id), text, { mode: 0o600 });
    this.#db.prepare('insert into artifacts values (?, ?, ?)').run(ref.id, mediaType, ref.bytes);
    return ref;
  }
  getArtifact(id: string) {
    // Only ids recorded in the database ever become file paths.
    const row = this.#db.prepare('select mediaType from artifacts where id = ?').get(id);
    if (!row) return undefined;
    const mediaType = row.mediaType as string, raw = readFileSync(join(this.#dir, id));
    return /^(text\/|application\/json|model\/obj)/.test(mediaType)
      ? { id, mediaType, text: raw.toString('utf8') } : { id, mediaType, base64: raw.toString('base64') };
  }
  offload(r: ToolResult): ToolResult {
    if (!r.ok) return r;
    if (r.outputs) return { ok: true, data: r.data, artifacts: r.outputs.map((o) => this.putArtifact(Buffer.from(o.base64, 'base64'), o.mediaType)) };
    const text = JSON.stringify(r.data);
    // Engines cannot write artifacts yet, so any refs they claim are dropped.
    return Buffer.byteLength(text) <= INLINE_LIMIT
      ? { ...r, artifacts: [] }
      : { ok: true, data: null, artifacts: [this.putArtifact(text, 'application/json')] };
  }
}
