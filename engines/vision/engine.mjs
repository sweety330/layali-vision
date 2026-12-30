export default {
  async init() {},
  async invoke(_tool, _input, { files }) {
    return { ok: true, data: { bytes: Buffer.from(files.screen, 'base64').length }, artifacts: [], outputs: [{ mediaType: 'image/png', base64: files.screen }] };
  },
  async dispose() {},
};
