const { test } = require('node:test');
const assert = require('node:assert/strict');
test('all sixteen campaign levels are solvable through player actions', async () => {
  const G = await import('../quotient-game.js'),
    D = await import('../quotient-data.js');
  const Q = await import('../quotient-math.js');
  const solutions = [
    'a.A.',
    'a.a.',
    '....',
    'aAbB',
    'abAB',
    'abaB',
    'abab',
    'aAbB',
    null,
    null,
    null,
    null,
    'abcABC',
    'abABcdCD'
  ];
  const routes = { 8: [0], 9: [0, 1], 10: [0, 0], 11: [1, 0, 0] };
  for (let i = 0; i < D.levels.length; i++) {
    let s = G.initial(i);
    assert.equal(G.judge(s).ok, false, 'initial ' + i);
    if (solutions[i]) {
      for (const desired of Q.fromWord(solutions[i]).edges) {
        let guard = 6;
        while (s.poly.edges[desired.id].label !== desired.label && guard--)
          s = G.edit(s, desired.id, 'cycle');
        if (s.poly.edges[desired.id].dir !== desired.dir) s = G.edit(s, desired.id, 'flip');
      }
    } else if (routes[i]) {
      for (const e of routes[i]) s = G.travel(s, e);
      assert.equal(G.judge(s, 'impossible').ok, false, 'must reach lock');
      s = G.returnToDock(s);
    } else if (i === 14) s = G.surgery(s, 0, 2, 'a');
    const answer = i === 9 ? 'impossible' : i === 15 ? 'Dyck’s surface' : null;
    assert.equal(G.judge(s, answer).ok, true, 'level ' + (i + 1));
  }
});
test('pending labels, wrong route, wrong proof, and an equivalent but unreduced word fail', async () => {
  const G = await import('../quotient-game.js');
  assert.equal(G.judge(G.edit(G.initial(0), 0, 'cycle')).ok, false);
  assert.throws(() => G.edit(G.initial(8), 0, 'cycle'));
  assert.throws(() => G.travel(G.initial(8), 1));
  const wrong = G.returnToDock(G.travel(G.travel(G.initial(9), 0), 1));
  assert.equal(G.judge(wrong, 'possible').ok, false);
  const different = G.surgery(G.initial(14), 0, 2, 'b');
  assert.equal(G.judge(different).ok, false);
});
