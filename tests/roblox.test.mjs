import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Core } from '../dist/core/core.js';

test('map JSON becomes a Luau script, bad maps are rejected', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lv7-'));
  const core = new Core({ enginesDir: resolve('engines'), workspaces: [dir] });
  const path = join(dir, 'map.json');
  const convert = (text) => { writeFileSync(path, text); return core.invoke('roblox.from_map', { path }); };
  const maze = await core.invoke('map.maze', { width: 30, height: 30, seed: 1 });
  const r = await convert(Buffer.from(maze.outputs[1].base64, 'base64').toString());
  const source = JSON.parse(Buffer.from(maze.outputs[1].base64, 'base64').toString()).walls;
  assert.equal(r.data.sourceParts, maze.data.walls);
  assert.ok(r.data.parts < maze.data.walls * 0.6);
  const script = Buffer.from(r.outputs[0].base64, 'base64').toString();
  assert.equal(script.match(/^\{.*\},$/gm).length, r.data.parts);
  // Merged walls cover exactly the same 4x4 cells as the originals.
  const cells = (boxes) => boxes.flatMap(([x, , z, sx, , sz]) => {
    const out = [];
    for (let i = x - sx / 2 + 2; i < x + sx / 2; i += 4) for (let j = z - sz / 2 + 2; j < z + sz / 2; j += 4) out.push(`${i},${j}`);
    return out;
  }).sort();
  const before = cells(source.map((w) => [...w.position, ...w.size]));
  assert.deepEqual(cells([...script.matchAll(/^\{(.*)\},$/gm)].map((m) => m[1].split(',').map(Number))), before);
  for (const point of [r.data.start, r.data.finish]) assert.ok(point && !before.includes(point.join()));
  assert.notDeepEqual(r.data.start, r.data.finish);
  assert.ok(script.length < 200000);
  const wall = { position: [0, 4, 0], size: [4, 8, 4] };
  // Extra text in the file must not reach the script.
  const extra = await convert(JSON.stringify({ walls: [{ ...wall, name: 'INJECT' }], note: 'INJECT' }));
  assert.doesNotMatch(Buffer.from(extra.outputs[0].base64, 'base64').toString(), /INJECT/);
  const bare = await core.invoke('roblox.from_map', { path, floor: false, spawn: false });
  assert.doesNotMatch(Buffer.from(bare.outputs[0].base64, 'base64').toString(), /"Floor"|SpawnLocation/);
  for (const bad of ['{', 'null', '{"walls":[]}', JSON.stringify({ walls: [{ ...wall, position: ['0 os.exit()', 0, 0] }] }),
    JSON.stringify({ walls: [{ ...wall, size: [0, 8, 4] }] }), JSON.stringify({ walls: Array(5001).fill(wall) })])
    assert.equal((await convert(bad)).error?.code, 'INVALID_MAP', bad.slice(0, 60));
  rmSync(dir, { recursive: true });
});
