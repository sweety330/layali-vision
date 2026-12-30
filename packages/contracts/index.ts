const obj = (properties: object, required = Object.keys(properties)) =>
  ({ type: 'object', additionalProperties: false, required, properties });
const str = { type: 'string', minLength: 1 };

export const errorSchema = obj({ code: str, message: str, retryable: { type: 'boolean' } });
export const artifactRefSchema = obj({ id: str, mediaType: str, bytes: { type: 'integer', minimum: 0 } });
export const toolResultSchema = {
  oneOf: [
    obj({ ok: { const: true }, data: true, artifacts: { type: 'array', items: artifactRefSchema },
      outputs: { type: 'array', maxItems: 4, items: obj({ mediaType: { enum: ['audio/wav', 'image/png', 'model/obj', 'application/json', 'text/x-luau'] }, base64: str }) } }, ['ok', 'data', 'artifacts']),
    obj({ ok: { const: false }, error: errorSchema }),
  ],
};
export const manifestSchema = obj({
  id: { type: 'string', pattern: '^[a-z][a-z0-9-]*$' },
  version: str,
  apiVersion: { const: '1' },
  entry: { type: 'string', pattern: '^[A-Za-z0-9_-]+\\.mjs$' },
  permissions: obj({
    filesystem: { type: 'array', items: str },
    network: { type: 'array', items: str },
    subprocess: { type: 'boolean' },
    screen: { type: 'boolean' },
  }, ['filesystem', 'network', 'subprocess']),
  runtime: obj({
    type: { enum: ['process', 'container'] },
    image: str,
    timeoutMs: { type: 'integer', minimum: 100, maximum: 60000 },
    memoryMb: { type: 'integer', minimum: 16, maximum: 1024 },
  }, ['type', 'timeoutMs', 'memoryMb']),
  tools: {
    type: 'array', minItems: 1,
    items: obj({
      name: { type: 'string', pattern: '^[a-z][a-z0-9_]*$' },
      description: str,
      risk: { enum: ['read', 'write', 'sensitive'] },
      inputSchema: { type: 'object' },
      outputSchema: { type: 'object' },
      pathInputs: { type: 'array', items: str },
    }, ['name', 'description', 'risk', 'inputSchema', 'outputSchema']),
  },
});

export interface Tool {
  name: string; description: string; risk: 'read' | 'write' | 'sensitive';
  inputSchema: object; outputSchema: object; pathInputs?: string[];
}
export interface Manifest {
  id: string; version: string; apiVersion: '1'; entry: string; tools: Tool[];
  permissions: { filesystem: string[]; network: string[]; subprocess: boolean; screen?: boolean };
  runtime: { type: 'process' | 'container'; timeoutMs: number; memoryMb: number; image?: string };
}
export interface ArtifactRef { id: string; mediaType: string; bytes: number }
export type ToolResult =
  | { ok: true; data: unknown; artifacts: ArtifactRef[]; outputs?: { mediaType: string; base64: string }[] }
  | { ok: false; error: { code: string; message: string; retryable: boolean } };
