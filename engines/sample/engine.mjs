export default {
  async init() {},
  async invoke(_tool, _input, { files }) {
    const t = files.path;
    const data = { lines: t.split('\n').length - (t.endsWith('\n') || !t ? 1 : 0), words: t.split(/\s+/).filter(Boolean).length, bytes: Buffer.byteLength(t) };
    return { ok: true, data, artifacts: [] };
  },
  async dispose() {},
};
