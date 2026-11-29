const { test } = require('node:test'),
  assert = require('node:assert/strict');
const M = import('../../atlas/projective-math.js'),
  C = import('../../atlas/course-math.js');
const close = (a, b, eps = 1e-8) => assert(Math.abs(a - b) < eps, a + ' vs ' + b);
test('the sphere, equidistant disk, belt and cap have the same projective fibers', async () => {
  const m = await M;
  for (const lon of [0.14, 1.44, 3.61, 5.31])
    for (const lat of [-1.38, -0.61, -0.38, 0.38, 0.61, 1.38]) {
      const p = m.spherical(lon, lat),
        q = m.antipode(p),
        a = m.disk(p),
        b = m.disk(q);
      close(a[0], b[0]);
      close(a[1], b[1]);
      close(Math.abs(m.dot(p, m.undisk(...a))), 1);
      const x = m.bandAndCap(p),
        y = m.bandAndCap(q);
      for (const k of ['belt', 'cap']) {
        if (!x[k]) assert.equal(y[k], null);
        else x[k].forEach((v, i) => close(v, y[k][i]));
      }
    }
  assert(
    m.bandAndCap(m.spherical(1, m.beltLatitude)).cap && m.bandAndCap(m.spherical(1, m.beltLatitude)).belt
  );
  const inside = m.undisk(0.99, 0),
    outside = m.undisk(1.01, 0);
  assert(m.dot(inside, outside) > 0.999);
  assert(m.disk(inside)[0] > 0.98 && m.disk(outside)[0] < -0.98);
  assert(inside[2] > 0 && outside[2] < 0);
});
test('loop parity and based contraction are verified upstairs at intermediate times', async () => {
  const m = await M,
    one = m.diameter(1),
    two = m.diameter(2);
  assert.equal(m.endpoint(one), 'odd');
  assert.equal(m.contraction(one), null);
  assert.equal(m.endpoint(two), 'even');
  const contract = m.contraction(two);
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    const p = contract(t);
    close(m.dot(p[0], two[0]), 1);
    close(m.dot(p.at(-1), two[0]), 1);
    for (const x of p) close(Math.hypot(...x), 1);
    if (t === 1) for (const x of p) close(m.dot(x, two[0]), 1);
  }
  assert(m.dot(contract(0.5)[35], two[35]) < 0.999);
  assert.equal(m.endpoint(m.closePath(one.slice(0, -6))), 'odd');
  assert.equal(m.endpoint(m.closePath(two.slice(0, -6))), 'even');
});
test('immersion models pair antipodal boundary samples and expose double curves', async () => {
  const m = await M;
  for (const model of ['crosscap', 'boy']) {
    for (let i = 0; i < 42; i++) {
      const a = i * 0.14,
        x = Math.cos(a),
        y = Math.sin(a);
      const p = m.immersion(model, x, y),
        q = m.immersion(model, -x, -y);
      close(Math.hypot(...m.diff(p, q)), 0, 1e-6);
    }
    const lines = m.doubleSegments(m.surfaceMesh(model, 9, 10));
    assert(lines.length > 5);
    for (const line of lines) assert(line.flat().every(Number.isFinite));
  }
});
test('chapter experiments and the three-stage Dyck equivalence', async () => {
  const c = await C;
  for (const q of [1, 0.5, 0.01, 0]) {
    const p = c.ball(q, 0.7);
    close(q ? p.reduce((s, x) => s + Math.abs(x) ** (1 / q), 0) ** q : Math.max(...p.map(Math.abs)), 1);
  }
  assert.deepEqual(c.preimage(-2, -1), []);
  assert.deepEqual(c.preimage(1, 4), [
    [-2, -1],
    [1, 2]
  ]);
  assert.deepEqual(c.preimage(-1, 4), [[-2, 2]]);
  close(Math.hypot(...c.stereo(3, 5)), 1);
  const A = [[0, 0, 0.14]],
    B = [[2, 0, 0.3]];
  close(c.height([0, 0], A, B), 0);
  close(c.height([2, 0], A, B), 1);
  const d = c.iterate([-0.6, 1], [0.1, 0.2], 0.42, 1.1);
  close(Math.hypot(d[0] - 0.1, d[1] - 0.2), 0.42 * Math.hypot(0.7, 0.8));
  assert.equal(c.reduceWord('abBA'), '');
  assert.equal(c.reduceWord('abaB'), 'abaB');
  const { canonicalWord, fromWord } = await import('../quotient-math.js');
  for (let i = 0; i < 4; i++) {
    const x = c.dyck(i);
    assert.deepEqual([x.info.chi, x.info.B, x.info.orientable, x.info.crosscaps], [-1, 0, false, 3]);
  }
  assert.equal(canonicalWord(c.dyck(3).poly), canonicalWord(fromWord('aabbcc')));
});
