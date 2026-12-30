import { deflateSync, crc32 } from 'node:zlib';
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc32(body), out.length - 4);
  return out;
};
export default {
  async init() {},
  async invoke(_tool, input, { files }) {
    const { size, cell } = input, raw = Buffer.alloc((size + 1) * size), head = Buffer.alloc(13);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) raw[y * (size + 1) + 1 + x] = (Math.floor(x / cell) + Math.floor(y / cell)) % 2 ? 220 : 40;
    head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8;
    const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
    return { ok: true, data: { width: size }, artifacts: [], outputs: [{ mediaType: 'image/png', base64: png.toString('base64') }] };
  },
  async dispose() {},
};
