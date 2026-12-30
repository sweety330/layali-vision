export default {
  async init() {},
  async invoke(_tool, input, { files }) {
    let valid = true;
    try { JSON.parse(files.path); } catch { valid = false; }
    return { ok: true, data: { valid }, artifacts: [] };
  },
  async dispose() {},
};
