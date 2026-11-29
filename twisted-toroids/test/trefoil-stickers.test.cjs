const { test } = require('node:test');
const assert = require('node:assert/strict');
const math = import('../../trefoil-stickers.mjs');
const near = (p, q) => p.every((x, i) => Math.abs(x - q[i]) < 1e-12);

test('54 numbered facelets split into 3 center, 12 edge and 12 corner pairs', async () => {
  const { stickers, byId, antipode } = await math;
  assert.equal(stickers.length, 54);
  const pairs = { center: new Set(), edge: new Set(), corner: new Set() };
  for (const s of stickers) {
    const t = antipode(s);
    assert(t && t !== s && antipode(t) === s);
    assert(near(s.thirds, t.thirds.map(x => -x)));
    assert.equal(t.kind, s.kind);
    pairs[s.kind].add([s.id, t.id].sort().join('/'));
  }
  assert.deepEqual(Object.values(pairs).map(p => p.size), [3,12,12]);
  for (const [a,b] of [['F3','B9'],['U1','D3'],['R5','L5']]) assert.equal(antipode(byId.get(a)).id, b);
});

test('nine six-visit trefoil routes partition the stickers at all 31 radius settings', async () => {
  const { stickers, routeFor, warpPoint, trefoilPoint } = await math;
  const times = [0, Math.PI/6, 2*Math.PI/3, 5*Math.PI/6, 4*Math.PI/3, 3*Math.PI/2];
  const routes = stickers.filter(s => s.face.id === 'R');
  const visited = new Set();
  for (const s of routes) {
    const path = routeFor(s);
    assert.equal(new Set(path.map(t => t.id)).size, 6);
    for (const t of path) {
      assert.deepEqual(routeFor(t), path);
      assert(!visited.has(t.id));
      visited.add(t.id);
    }
    for (let r = 16; r <= 46; ++r) times.forEach((t,i) => {
      assert(near(warpPoint(trefoilPoint(t, r/100), s.offset), path[i].thirds.map(x => x/3)));
    });
  }
  assert.equal(visited.size, 54);
});

test('deformation respects antipodes, fixes cube edges and preserves every cubical shell', async () => {
  const { stickers, warpPoint } = await math;
  for (const s of stickers.filter(s => s.face.id === 'R')) {
    for (let i=-3; i<=3; ++i) for (let j=-3; j<=3; ++j) for (let k=-3; k<=3; ++k) {
      const p = [i/2,j/2,k/2], r = Math.max(...p.map(Math.abs));
      const q = warpPoint(p, s.offset);
      assert.equal(Math.max(...q.map(Math.abs)), r);
      assert(near(warpPoint(p.map(x => -x), s.offset), q.map(x => -x)));
      if (p.filter(x => Math.abs(x) === r).length > 1 || s.id === 'R5') assert(near(q,p));
    }
  }
});
