import { Ajv2020 } from 'ajv/dist/2020.js';
import { toolResultSchema, type ToolResult } from '../contracts/index.js';
import { discover } from './registry.js';
import { checkRoot, readAuthorized } from './paths.js';
import { run } from './runner.js';
import { capture } from './screen.js';
import { runContainer } from './container.js';

const validResult = new Ajv2020().compile(toolResultSchema);
const fail = (code: string, message: string, retryable = false): ToolResult => ({ ok: false, error: { code, message, retryable } });

export class Core {
  #registry; #roots; #trusted;
  constructor(o: { enginesDir: string; workspaces: string[]; trusted?: string[] }) {
    this.#registry = discover(o.enginesDir);
    this.#roots = o.workspaces.map(checkRoot);
    this.#trusted = new Set(o.trusted ?? ['sample', 'code', 'quality', 'sound', 'texture', 'vision', 'map', 'roblox']);
  }
  list() {
    return [...this.#registry.tools].map(([name, e]) => ({ name, description: e.tool.description, risk: e.tool.risk }));
  }
  describe(name: string) {
    const e = this.#registry.tools.get(name);
    return e && { ...e.tool, name, version: e.manifest.version };
  }
  async invoke(name: string, input: unknown, approved = false): Promise<ToolResult> {
    const e = this.#registry.tools.get(name);
    if (!e) return fail('UNKNOWN_TOOL', 'No such tool');
    const { permissions: p, runtime, id, entry } = e.manifest;
    // Network is not blocked by the OS on Node 24, so only trusted engines may run.
    if (!this.#trusted.has(id) || p.network.length || p.subprocess || p.filesystem.some((f) => f !== 'workspace:read'))
      return fail('NOT_ALLOWED', 'Tool is not permitted');
    if (!e.input(input)) return fail('INVALID_INPUT', new Ajv2020().errorsText(e.input.errors));
    if (e.tool.risk !== 'read' && !approved) return fail('APPROVAL_REQUIRED', 'A human must approve this call');
    const files: Record<string, string> = {};
    try {
      for (const key of e.tool.pathInputs ?? []) {
        if (!p.filesystem.includes('workspace:read')) throw new Error();
        files[key] = readAuthorized(this.#roots, (input as Record<string, unknown>)[key]);
      }
    } catch {
      return fail('ACCESS_DENIED', 'Path is not authorized or not readable');
    }
    if (p.screen) {
      // Screen access always needs approval, whatever the manifest says about risk.
      if (e.tool.risk !== 'sensitive' || !approved) return fail('NOT_ALLOWED', 'Screen capture requires approval');
      try { files.screen = await capture(); } catch { return fail('CAPTURE_FAILED', 'Check LAYALI_SCREEN and the capture tool', true); }
    }
    const message = { tool: e.tool.name, input, files };
    // A container engine must name an image; the image must not look like a CLI flag.
    if (runtime.type === 'container' && !/^[a-z0-9][\w./:@-]*$/i.test(runtime.image ?? '')) return fail('NOT_ALLOWED', 'Tool is not permitted');
    const r = runtime.type === 'container'
      ? await runContainer(e.dir, entry, runtime.timeoutMs, runtime.memoryMb, runtime.image!, message)
      : await run(e.dir, entry, runtime.timeoutMs, runtime.memoryMb, message);
    if (r.fail) return fail(r.fail, r.fail === 'TIMEOUT' ? 'Engine timed out' : 'Engine process failed', true);
    const result = r.value as ToolResult;
    if (!validResult(r.value) || (result.ok && !e.output(result.data))) return fail('INVALID_OUTPUT', 'Engine returned invalid output');
    return result;
  }
}
