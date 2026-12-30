export default {
  async init() {},
  async invoke(_tool, input, { files }) {
    const rate = 22050, n = Math.floor(rate * input.ms / 1000), b = Buffer.alloc(44 + n * 2);
    b.write('RIFF'); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
    b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
    for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(2 * Math.PI * input.hz * i / rate) * 12000 * (1 - i / n)), 44 + i * 2);
    return { ok: true, data: { samples: n }, artifacts: [], outputs: [{ mediaType: 'audio/wav', base64: b.toString('base64') }] };
  },
  async dispose() {},
};
