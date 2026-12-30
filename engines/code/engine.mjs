export default {
  async init() {},
  async invoke(_tool, input, { files }) {
    const matches = files.path.split('\n').flatMap((text, i) => text.includes(input.query) ? [{ line: i + 1, text: text.slice(0, 200) }] : []).slice(0, 100);
    return { ok: true, data: { matches }, artifacts: [] };
  },
  async dispose() {},
};
