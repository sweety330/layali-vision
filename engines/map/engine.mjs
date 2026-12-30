function build({ width: w, height: h, seed }) {
  let s = seed + 1;
  const rnd = (n) => (s = (s * 48271) % 2147483647) % n;
  // Cells sit at odd coordinates; carving links every cell.
  const W = w * 2 + 1, H = h * 2 + 1, open = new Set(['1,1']), stack = [[1, 1]];
  while (stack.length) {
    const [x, z] = stack.at(-1);
    const next = [[2, 0], [-2, 0], [0, 2], [0, -2]].map(([dx, dz]) => [x + dx, z + dz])
      .filter(([a, b]) => a > 0 && b > 0 && a < W && b < H && !open.has(`${a},${b}`));
    if (!next.length) { stack.pop(); continue; }
    const [a, b] = next[rnd(next.length)];
    open.add(`${a},${b}`).add(`${(x + a) / 2},${(z + b) / 2}`);
    stack.push([a, b]);
  }
  const walls = [];
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++)
    if (!open.has(`${x},${z}`)) walls.push({ position: [x * 4, 4, z * 4], size: [4, 8, 4] });
  return walls;
}

const FACES = [[1, 2, 4, 3], [5, 7, 8, 6], [1, 5, 6, 2], [3, 4, 8, 7], [1, 3, 7, 5], [2, 6, 8, 4]];
function toObj(parts) {
  const lines = [];
  parts.forEach(({ position: p, size }, i) => {
    for (const dx of [-1, 1]) for (const dy of [-1, 1]) for (const dz of [-1, 1])
      lines.push(`v ${p[0] + dx * size[0] / 2} ${p[1] + dy * size[1] / 2} ${p[2] + dz * size[2] / 2}`);
    for (const f of FACES) lines.push('f ' + f.map((n) => n + i * 8).join(' '));
  });
  return lines.join('\n') + '\n';
}

export default {
  async init() {},
  async invoke(_tool, input) {
    const walls = build(input);
    const file = (mediaType, text) => ({ mediaType, base64: Buffer.from(text).toString('base64') });
    return { ok: true, data: { walls: walls.length }, artifacts: [], outputs: [file('model/obj', toObj(walls)), file('application/json', JSON.stringify({ walls }))] };
  },
  async dispose() {},
};
