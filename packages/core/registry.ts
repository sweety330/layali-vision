import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Ajv2020, type ValidateFunction } from 'ajv/dist/2020.js';
import { manifestSchema, type Manifest, type Tool } from '../contracts/index.js';

export interface Entry { manifest: Manifest; tool: Tool; dir: string; input: ValidateFunction; output: ValidateFunction }

export function discover(enginesDir: string) {
  const tools = new Map<string, Entry>();
  const rejected: string[] = [];
  const valid = new Ajv2020().compile(manifestSchema);
  for (const name of readdirSync(enginesDir).sort()) {
    const dir = resolve(enginesDir, name);
    const file = join(dir, 'manifest.json');
    if (!existsSync(file)) continue;
    try {
      const manifest = JSON.parse(readFileSync(file, 'utf8')) as Manifest;
      if (!valid(manifest) || manifest.id !== name) throw new Error();
      const entries = manifest.tools.map((tool) => {
        const ajv = new Ajv2020();
        return [`${manifest.id}.${tool.name}`, { manifest, tool, dir, input: ajv.compile(tool.inputSchema), output: ajv.compile(tool.outputSchema) }] as const;
      });
      for (const [k, v] of entries) tools.set(k, v);
    } catch {
      rejected.push(name);
    }
  }
  return { tools, rejected };
}
