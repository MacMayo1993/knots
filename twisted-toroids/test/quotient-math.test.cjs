const assert = require('node:assert/strict');
const { test } = require('node:test');
const mesh = require('../meshkit.js');
const moduleReady = import('../quotient-math.js');

// Independent triangulation. Subdivide every boundary edge into three segments
// and keep an interior collar so loops in the polygon's cellulation remain valid
// simplicial triangles after the endpoint identifications.
function triangulate(edges) {
  const count = 3 * edges.length,
    sets = Array.from({ length: count }, (_, i) => [i]);
  function join(a, b) {
    const x = sets.find((s) => s.includes(a % count)),
      y = sets.find((s) => s.includes(b % count));
    if (x !== y) {
      x.push(...y);
      sets.splice(sets.indexOf(y), 1);
    }
  }
  edges.forEach((e, i) => {
    const j = edges.findIndex((f, k) => k > i && e.label !== null && e.label === f.label);
    if (j < 0) return;
    for (let h = 0; h <= 3; h++) join(3 * i + h, 3 * j + (e.dir === edges[j].dir ? h : 3 - h));
  });
  const outer = (i) => sets.findIndex((s) => s.includes(i)),
    inner = (i) => sets.length + i,
    center = inner(count),
    indices = [];
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count;
    indices.push(outer(i), outer(j), inner(i), outer(j), inner(j), inner(i), inner(i), inner(j), center);
  }
  return mesh.analyze(indices, center + 1).pieces[0];
}

function* gluings(n, state = Array(n), label = 0) {
  const i = state.findIndex((x) => x === undefined);
  if (i < 0) {
    yield state.map((e) => ({ ...e }));
    return;
  }
  state[i] = { label: null, dir: 1 };
  yield* gluings(n, state, label);
  for (let j = i + 1; j < n; j++)
    if (state[j] === undefined) {
      const name = String.fromCharCode(97 + label);
      state[i] = { label: name, dir: 1 };
      for (const dir of [1, -1]) {
        state[j] = { label: name, dir };
        yield* gluings(n, state, label + 1);
      }
      state[j] = undefined;
    }
  state[i] = undefined;
}
const signature = (s) => [s.chi, s.B, s.orientable];
test('all partial matchings, both gluings per pair, through six sides', async () => {
  const Q = await moduleReady;
  const { foldChart } = await import('../quotient-fold.js');
  const game = await import('../quotient-game.js');
  for (const [n, total] of [
    [4, 25],
    [6, 331]
  ]) {
    let count = 0;
    for (const edges of gluings(n)) {
      count++;
      const p = Q.polygon(edges),
        s = Q.classifyQuotient(p),
        m = triangulate(edges);
      assert.deepEqual(signature(s), [m.euler, m.boundaries, m.orientable]);
      assert.equal(s.V - s.E + s.F, s.chi);
      assert.equal(s.genus, m.genus);
      const reachable = new Set([1]);
      for (const sign of reachable)
        for (let i = 0; i < n; i++) {
          const hit = Q.transport(p, i, 0.27, 0.79, sign);
          if (!hit) continue;
          const back = Q.transport(p, hit.edge, hit.t, hit.heading, hit.chirality);
          assert.ok(Math.abs(back.t - 0.27) < 1e-9 && Math.cos(back.heading - 0.79) > 0.9999999);
          assert.equal(back.chirality, sign);
          reachable.add(hit.chirality);
        }
      assert.equal(reachable.has(-1), !m.orientable);
      const chart = foldChart(p);
      for (let i = 0; i < n; i++) {
        const mate = s.partner[i];
        if (mate === null || mate < i) continue;
        const state = { ...game.initial(), poly: p };
        const closed = game.returnToDock(game.travel(state, i));
        assert.deepEqual(closed.token.point, [0, 0]);
        assert.equal(closed.token.chirality, p.edges[i].dir === p.edges[mate].dir ? -1 : 1);
        if (!chart.portals)
          for (const t of [0, 0.17, 0.5, 0.89, 1]) {
            const u = p.edges[i].dir === p.edges[mate].dir ? t : 1 - t;
            const a = chart.at(i, t, 1, 1),
              b = chart.at(mate, u, 1, 1);
            assert.ok(Math.hypot(...a.map((x, k) => x - b[k])) < 1e-6, 'seam ' + n + ' ' + count + ' ' + i);
          }
      }
      for (let i = 0; i < n; i++)
        for (let j = i + 2; j < n; j++) {
          if (i === 0 && j === n - 1) continue;
          for (const [name, ids] of Q.edgeGroups(p)) {
            if (ids.filter((x) => x >= i && x < j).length !== 1) continue;
            const result = Q.cutAndReglue(p, i, j, name);
            assert.deepEqual(signature(Q.classifyQuotient(result)), signature(s));
          }
        }
    }
    assert.equal(count, total);
  }
});
test('named surfaces, invalid inputs, pending edges, straight paths', async () => {
  const Q = await moduleReady;
  for (const [w, name] of Object.entries({
    '....': 'Disk',
    'a.A.': 'Cylinder',
    'a.a.': 'Möbius band',
    abAB: 'Torus',
    abaB: 'Klein bottle',
    abab: 'Projective plane',
    aabb: 'Klein bottle',
    aAbB: 'Sphere',
    abcABC: 'Torus',
    abABcdCD: 'Double torus',
    aabbcc: 'Dyck’s surface'
  }))
    assert.equal(Q.classifyQuotient(Q.fromWord(w)).name, name, w);
  assert.deepEqual(Q.classifyQuotient(Q.fromWord('a...')).pending, [0]);
  assert.throws(() => Q.classifyQuotient(Q.fromWord('aaa.')));
  assert.throws(() => Q.cutAndReglue(Q.fromWord('abAB'), 0, 1, 'a'));
  assert.throws(() => Q.cutAndReglue(Q.fromWord('aaBb'), 0, 2, 'a'));
  const p = Q.fromWord('abAB'),
    ray = Q.traceRay(p, [0, 0], 0);
  assert.equal(ray.edge, 1);
  assert.ok(Math.abs(ray.t - 0.5) < 1e-10);
  assert.equal(Q.traceRay(p, [0, 0], Math.PI / 4).corner, true);
  assert.deepEqual(Q.transport(Q.fromWord('....'), 0, 0.2, 0), null);
});
test('multi-step surgeries preserve every campaign surface', async () => {
  const Q = await moduleReady;
  let seed = 23;
  for (const word of [
    '....',
    'a.A.',
    'a.a.',
    'abAB',
    'abaB',
    'abab',
    'aAbB',
    'abcABC',
    'abABcdCD',
    'aabbcc'
  ]) {
    let p = Q.fromWord(word);
    const original = signature(Q.classifyQuotient(p));
    for (let step = 0; step < 20; step++) {
      const options = [];
      for (let i = 0; i < p.sides; i++)
        for (let j = i + 2; j < p.sides; j++) {
          if (j - i === p.sides - 1) continue;
          for (const [name, ids] of Q.edgeGroups(p))
            if (ids.length === 2 && ids.filter((x) => x >= i && x < j).length === 1)
              options.push([i, j, name]);
        }
      if (!options.length) break;
      seed = (1664525 * seed + 1013904223) >>> 0;
      p = Q.cutAndReglue(p, ...options[seed % options.length]);
      assert.deepEqual(signature(Q.classifyQuotient(p)), original);
    }
  }
});
test('fold endpoint identifies every sampled seam, welded topology uses only combinatorial identifications', async () => {
  const Q = await moduleReady,
    { foldChart, sampleMesh } = await import('../quotient-fold.js');
  for (const w of [
    '....',
    'aA..',
    'a.A.',
    'a.a.',
    'abAB',
    'abaB',
    'aabb',
    'abab',
    'aAbB',
    'abcABC',
    'abABcdCD',
    'aabbcc'
  ]) {
    const poly = Q.fromWord(w),
      chart = foldChart(poly),
      s = chart.info;
    const g = sampleMesh(poly, 4, 3),
      m = mesh.analyze(g.welded, g.samples.length).pieces[0];
    assert.deepEqual([m.euler, m.boundaries, m.orientable], signature(s));
    for (let i = 0; i < poly.sides; i++)
      for (const t of [0, 0.13, 0.37, 0.5, 0.85, 1]) {
        assert.ok(chart.at(i, t, 1, 0.5).every(Number.isFinite));
        const j = s.partner[i];
        if (j === null || chart.portals) continue;
        const u = poly.edges[i].dir === poly.edges[j].dir ? t : 1 - t;
        const a = chart.at(i, t, 1, 1),
          b = chart.at(j, u, 1, 1);
        assert.ok(Math.hypot(...a.map((v, k) => v - b[k])) < 1e-6, w + ' edge ' + i);
      }
  }
});
test('Boy immersion glues antipodal boundary points, including the limiting triple point', async () => {
  const Q = await moduleReady,
    { foldChart } = await import('../quotient-fold.js');
  const chart = foldChart(Q.fromWord('abab'), 'boy');
  assert.equal(chart.label, 'Boy’s surface');
  for (let k = 0; k <= 30; k++) {
    const a = chart.at(0, k / 30, 1, 1),
      b = chart.at(2, k / 30, 1, 1);
    assert.ok(Math.hypot(...a.map((x, i) => x - b[i])) < 1e-8);
  }
  const radius = Math.cbrt((3 - Math.sqrt(5)) / 2);
  const triple = chart.at(0, 0, radius, 1);
  assert.ok(Math.hypot(triple[0], triple[1] - 1.05, triple[2]) < 1e-7);
});
test('fold paths bend the sheet without passing it through itself', async () => {
  const Q = await moduleReady,
    { foldChart, sampleMesh } = await import('../quotient-fold.js');
  const sub = (a, b) => a.map((x, i) => x - b[i]),
    dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // Möller–Trumbore: does the open segment pq cross triangle abc?
  function pierces(p, q, a, b, c) {
    const e1 = sub(b, a),
      e2 = sub(c, a),
      d = sub(q, p),
      h = cross(d, e2),
      det = dot(e1, h);
    if (Math.abs(det) < 1e-12) return false;
    const s = sub(p, a),
      u = dot(s, h) / det,
      k = cross(s, e1),
      v = dot(d, k) / det,
      t = dot(e2, k) / det;
    return u >= 0 && v >= 0 && u + v <= 1 && t > 1e-9 && t < 1 - 1e-9;
  }
  function crossings(chart, g, amount) {
    const P = g.samples.map((p) => chart.at(...p, amount)),
      tris = [];
    for (let k = 0; k < g.indices.length; k += 3) tris.push(g.indices.slice(k, k + 3));
    const box = tris.map((t) =>
      [0, 1, 2].map((d) => t.map((v) => P[v][d])).map((x) => [Math.min(...x), Math.max(...x)])
    );
    let n = 0;
    for (let i = 0; i < tris.length; i++)
      for (let j = i + 1; j < tris.length; j++) {
        if (box[i].some(([lo, hi], d) => hi < box[j][d][0] || box[j][d][1] < lo)) continue;
        if (tris[i].some((v) => tris[j].includes(v))) continue;
        const A = tris[i].map((v) => P[v]),
          B = tris[j].map((v) => P[v]);
        for (let e = 0; e < 3; e++)
          if (pierces(A[e], A[(e + 1) % 3], ...B) || pierces(B[e], B[(e + 1) % 3], ...A)) {
            n++;
            break;
          }
      }
    return n;
  }
  // The Klein bottle's figure-eight crossing may only appear as its last seam closes.
  for (const [w, last] of [
    ['a.A.', 1],
    ['a.a.', 1],
    ['abAB', 1],
    ['abcABC', 1],
    ['aAbB', 1],
    ['abaB', 0.9]
  ]) {
    const poly = Q.fromWord(w),
      chart = foldChart(poly),
      g = sampleMesh(poly, 8, 6);
    for (let k = 1; k <= 10; k++) {
      const amount = (k / 10) * last;
      if (amount < 1) assert.equal(crossings(chart, g, amount), 0, w + ' at ' + amount);
    }
  }
});
