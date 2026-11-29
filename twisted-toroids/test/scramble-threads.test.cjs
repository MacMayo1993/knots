const test = require('node:test'),
  assert = require('node:assert/strict');
const api = import('../../scramble-math.mjs'),
  tiles = import('../../trefoil-stickers.mjs'),
  worm = import('../../vendor/worm-3/engine.mjs');
const near = (a, b, eps = 1e-10) => a.every((v, i) => Math.abs(v - b[i]) < eps);
test('WORM³ permanent partners and every outer and middle move agree with the sticker geometry', async () => {
  const m = await api,
    { stickers, antipode } = await tiles;
  assert.equal(new Set(m.pairs.flat()).size, 54);
  for (const [i, j] of m.pairs) assert.equal(antipode(stickers[i]), stickers[j]);
  for (const letter of 'RLUDFBMES')
    for (const suffix of ['', "'"]) {
      const [move] = m.parseMoves(letter + suffix),
        t = m.makeTimeline([move]),
        after = t.frames[1];
      assert.equal(new Set(after.pos).size, 54);
      assert.equal(after.intact, 'MES'.includes(letter) ? 27 : 7);
      for (let i = 0; i < 54; i++) assert(near(m.shellTurn(m.home[i], move, 1), m.home[after.pos[i]]));
      assert(after.travel > 0);
    }
  const f = m.makeTimeline(m.parseMoves('F'));
  assert.equal(stickers[f.frames[1].pos[stickers.findIndex((s) => s.id === 'F3')]].id, 'F9');
});
test('replay restores slot identities with the game inverse while retaining positive travel', async () => {
  const m = await api,
    w = await worm;
  let state = 45;
  const rng = () => (state = (1664525 * state + 1013904223) >>> 0) / 2 ** 32;
  const moves = w.buildWormScramble(3, 20, rng);
  const t = m.makeTimeline([...moves, ...w.invertWormScramble(moves)]);
  assert.deepEqual(t.frames[0].pos, t.frames.at(-1).pos);
  assert.equal(t.frames.at(-1).intact, 27);
  assert(Math.abs(t.frames.at(-1).travel - 2 * t.frames[20].travel) < 1e-9);
  assert.deepEqual(
    m.makeTimeline(m.parseMoves('R U R′ U′')).frames.map((f) => f.intact),
    [27, 7, 3, 10, 12],
  );
  for (const face of 'RLUDFBMES')
    assert.deepEqual(m.makeTimeline(m.parseMoves(face.repeat(4))).frames[4].pos, t.frames[0].pos);
});
test('paths and six trefoil anchors track the same game stickers across the whole replay', async () => {
  const m = await api,
    { stickers, routeFor } = await tiles,
    t = m.makeTimeline(m.parseMoves("M R U' S E F2"));
  const angles = [0, Math.PI / 6, (2 * Math.PI) / 3, (5 * Math.PI) / 6, (4 * Math.PI) / 3, (3 * Math.PI) / 2];
  for (let i = 0; i < 54; i++)
    for (let s = 0; s < t.moves.length; s++)
      assert(near(m.facePoint(t, i, s + 1 - 1e-9), m.facePoint(t, i, s + 1), 1e-8));
  for (const p of [0, 0.33, 1, 2.5, 4, 6.75, 7]) {
    for (const base of stickers.filter((s) => s.face.id === 'R')) {
      const ids = routeFor(base).map((s) => stickers.indexOf(s));
      angles.forEach((a, k) => assert(near(m.routePoint(a, base.offset, t, p), m.facePoint(t, ids[k], p))));
    }
  }
  for (const [k, pair] of m.pairs.entries())
    for (const side of [0, 1]) assert(near(m.coreArc(k, side), m.trailPoint(t, pair[side], 0)));
  for (const move of t.moves) {
    const inverse = { ...move, dir: -move.dir };
    for (const p of [
      [1, 0.43, -0.8],
      [-0.24, 1, 0.71],
      [0.4, -0.73, -1],
    ]) {
      const q = m.shellTurn(p, move, 0.63);
      assert.equal(Math.max(...q.map(Math.abs)), 1);
      assert(near(m.shellTurn(q, inverse, 0.63), p));
    }
  }
});
test('notation and native WORM³ lists round-trip and invalid inputs are rejected', async () => {
  const m = await api;
  const moves = m.parseMoves("F2 M U' E S'");
  assert.deepEqual(m.parseMoves(JSON.stringify(moves)), moves);
  assert.deepEqual(m.parseMoves(moves.map(m.moveName).join('')), moves);
  assert.deepEqual(m.parseMoves(JSON.stringify([{ ...moves[0], numTurns: 2 }])), moves.slice(0, 2));
  for (const bad of [
    'R X',
    "R2'",
    'R'.repeat(m.maxTurns + 1),
    '[false]',
    '[{}]',
    '[',
    '[{"axis":"col","dir":1,"sliceIndex":4}]',
  ])
    assert.throws(() => m.parseMoves(bad));
  assert.deepEqual(m.parseMoves(''), []);
});
test('projection counts transverse self-crossings independently of segment direction', async () => {
  const { projectedCrossings: count } = await api;
  const eight = [
    [-1, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ];
  assert.equal(count(eight, true), 1);
  assert.equal(count(eight.slice().reverse(), true), 1);
  assert.equal(count(eight.slice(0, -1), false), 1);
  assert.equal(
    count(
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
        [0, 0],
      ],
      true,
    ),
    0,
  );
  assert.equal(
    count(
      [
        [0, 0],
        [1, 0],
        [1, 0],
        [2, 0],
        [0.5, 0],
      ],
      false,
    ),
    0,
  );
});

test('paused trefoil projection resolves tight bends in the four-turn example', async () => {
  const m = await api,
    { byId } = await tiles;
  const { PerspectiveCamera, Vector3 } = await import('../vendor/three/three.module.js');
  const camera = new PerspectiveCamera(38, 1, 0.1, 60);
  camera.position.set(3.6, 2.65, 4);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const t = m.makeTimeline(m.parseMoves("R U R' U'")),
    offset = byId.get('F3').offset;
  const count = (points) =>
    m.projectedCrossings(
      points.map((p) => {
        const { x, y } = new Vector3(...p).project(camera);
        return [x, y];
      }),
      true,
    );
  const fine = Array.from({ length: 9217 }, (_, i) => m.routePoint((2 * Math.PI * i) / 9216, offset, t, 4));
  const sampled = m.sampleRoute(offset, t, 4, false);
  assert(near(sampled[0], sampled.at(-1)));
  assert.equal(count(sampled), count(fine));
  assert.equal(count(sampled), 49);
  assert.equal(count(m.sampleRoute(offset, t, 0, false)), 8);
});
