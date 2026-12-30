#!/usr/bin/env node
import { delimiter } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { McpServer, fromJsonSchema } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { Core } from '../core/core.js';
import { Jobs } from '../core/jobs.js';

const core = new Core({
  enginesDir: fileURLToPath(new URL('../../engines', import.meta.url)),
  workspaces: (process.env.LAYALI_WORKSPACES ?? '').split(delimiter).filter(Boolean),
});
const jobs = new Jobs(process.env.LAYALI_DATA ?? fileURLToPath(new URL('../../.layali', import.meta.url)));
// Assumes one server per data directory.
jobs.recover();
const notFound = { ok: false, error: { code: 'NOT_FOUND', message: 'Not found', retryable: false } };
const json = (v: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(v) }] });

serveStdio(() => {
  const server = new McpServer({ name: 'layali-vision', version: '1.0.0-rc.1' });
  const add = (name: string, description: string, properties: Record<string, object>, handler: (a: any) => unknown) =>
    server.registerTool(name, {
      description,
      inputSchema: fromJsonSchema<any>({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties } as any),
    }, async (a: any) => json(await handler(a)));
  const str = { type: 'string' };

  add('search_tools', 'Search engine tools by keyword. Empty query lists all.', { query: str },
    ({ query }) => ({ tools: core.list().filter((t) => `${t.name} ${t.description}`.toLowerCase().includes(query.toLowerCase())) }));
  add('describe_tool', 'Get a tool\'s input and output schemas.', { name: str },
    ({ name }) => core.describe(name) ?? notFound);
  add('invoke_tool', 'Run a tool. If status is running, poll get_job.', { name: str, input: { type: 'object' } },
    async ({ name, input }) => {
      const tool = core.describe(name);
      if (tool && tool.risk !== 'read') return jobs.requestApproval(name, input, tool.version);
      const job = jobs.start(core.invoke(name, input));
      jobs.audit('invoke', job.id, name, input);
      await Promise.race([job.finished, sleep(2000, undefined, { ref: false })]);
      return jobs.get(job.id);
    });
  add('get_job', 'Get job status and result.', { jobId: str }, async ({ jobId }) => {
    const call = jobs.claim(jobId);
    if (call) {
      // An engine upgraded after approval needs a new approval.
      const same = core.describe(call.tool)?.version === call.version;
      jobs.audit(same ? 'run' : 'stale', jobId, call.tool, call.input);
      await jobs.start(same ? core.invoke(call.tool, call.input, true)
        : Promise.resolve({ ok: false as const, error: { code: 'STALE_APPROVAL', message: 'Tool changed', retryable: true } }), jobId).finished;
    }
    return jobs.get(jobId) ?? notFound;
  });
  // Images go back as image content so the model can see them.
  server.registerTool('get_artifact', {
    description: 'Read a stored artifact by ID.',
    inputSchema: fromJsonSchema<any>({ type: 'object', additionalProperties: false, required: ['id'], properties: { id: str } } as any),
  }, async ({ id }: any) => {
    const a = jobs.getArtifact(id);
    return a && 'base64' in a && a.mediaType === 'image/png'
      ? { content: [{ type: 'image' as const, data: a.base64!, mimeType: a.mediaType }] } : json(a ?? notFound);
  });
  return server;
});
