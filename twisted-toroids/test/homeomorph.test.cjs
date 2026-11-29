const assert = require('node:assert/strict');
const { test } = require('node:test');
const ready = Promise.all([
  import('../homeomorph-field.js'),
  import('../homeomorph-shapes.js'),
  import('../homeomorph-engine.js')
]);
const signature = (t) => [t.pieces, t.holes, t.hollows].join('/');

test('the topology counter reads pieces, holes and hollows of known solids', async () => {
  const [F] = await ready,
    grid = F.makeGrid(48),
    count = (f) => signature(F.topology(F.sampleField(f, grid), grid));
  const torus = (cx, R, r) => (x, y, z) => Math.hypot(Math.hypot(x - cx, y) - R, z) - r;
  assert.equal(
    count((x, y, z) => Math.hypot(x, y, z) - 0.8),
    '1/0/0'
  );
  assert.equal(
    count((x, y, z) => Math.abs(Math.hypot(x, y, z) - 0.8) - 0.12),
    '1/0/1'
  );
  assert.equal(count(torus(0, 0.6, 0.2)), '1/1/0');
  assert.equal(
    count((x, y, z) => Math.min(torus(-0.6, 0.45, 0.2)(x, y, z), torus(0.6, 0.45, 0.2)(x, y, z))),
    '1/2/0'
  );
  assert.equal(
    count((x, y, z) => Math.min(Math.hypot(x - 0.6, y, z), Math.hypot(x + 0.6, y, z)) - 0.4),
    '2/0/0'
  );
  // Two linked rings: two pieces, one hole each.
  const linked = (x, y, z) =>
    Math.min(
      Math.hypot(Math.hypot(x - 0.3, y) - 0.5, z) - 0.12,
      Math.hypot(Math.hypot(x + 0.3, z) - 0.5, y) - 0.12
    );
  assert.equal(count(linked), '2/2/0');
});

test('surface nets close up into an outward-facing surface', async () => {
  const [F] = await ready,
    grid = F.makeGrid(40),
    { positions, indices } = F.surfaceNets(
      F.sampleField((x, y, z) => Math.hypot(x, y, z) - 0.8, grid),
      grid
    );
  const edges = new Map();
  let outward = 0;
  for (let k = 0; k < indices.length; k += 3) {
    const [a, b, c] = [0, 1, 2].map((i) => indices[k + i]);
    for (const [u, v] of [
      [a, b],
      [b, c],
      [c, a]
    ])
      edges.set(u + ',' + v, (edges.get(u + ',' + v) || 0) + 1);
    const p = [a, b, c].map((i) => [0, 1, 2].map((d) => positions[3 * i + d]));
    const e1 = p[1].map((x, d) => x - p[0][d]),
      e2 = p[2].map((x, d) => x - p[0][d]),
      n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    if (n[0] * p[0][0] + n[1] * p[0][1] + n[2] * p[0][2] > 0) outward++;
  }
  // Every directed edge appears once and its reverse once: closed and consistently oriented.
  for (const [key, n] of edges) {
    const [u, v] = key.split(',');
    assert.equal(n, 1);
    assert.equal(edges.get(v + ',' + u), 1);
  }
  assert.equal(outward, indices.length / 3);
  assert.equal(positions.length / 3 - edges.size / 2 + indices.length / 3, 2);
});

test('every shape keeps its pieces, holes and hollows while relaxing to its standard model', async () => {
  const [F, S, E] = await ready;
  for (const shape of S.shapes)
    for (let k = 0; k <= 10; k++) {
      const t = F.topology(F.sampleField(shape.at(k / 10), E.grid), E.grid);
      assert.equal(signature(t), `1/${shape.genus}/0`, `${shape.id} at ${k / 10}`);
    }
});

test('same-genus morphs never tear and cross-genus morphs always do', async () => {
  const [, S, E] = await ready;
  for (const a of S.shapes)
    for (const b of S.shapes) {
      // Every same-genus pair; for different genera, the standard models and one cup pair.
      if (a.id >= b.id || (a.genus !== b.genus && !(a.model && b.model) && a.id + b.id !== 'mugtrophy'))
        continue;
      // Outside the cross-fade the morph is one shape's family, checked above.
      const [p, q] = S.plan(a, b),
        seen = new Set();
      for (let k = 0; k <= 8; k++) seen.add(signature(E.check(a.id, b.id, p + ((q - p) * k) / 8)));
      if (a.genus === b.genus) assert.deepEqual([...seen], [`1/${a.genus}/0`], `${a.id} → ${b.id}`);
      else assert.ok(seen.size > 1, `${a.id} → ${b.id}`);
    }
});
