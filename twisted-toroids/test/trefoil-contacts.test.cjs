const { test } = require('node:test');
const assert = require('node:assert/strict');
const modules = Promise.all([
  import('../vendor/three/three.module.js'),
  import('../../trefoil-contacts.mjs'),
  import('../../trefoil-stickers.mjs'),
]);

test('contact uses the finite sticker square, both sides, the gap, and the visible tube surface', async () => {
  const [T, { stickerWidth, touchedStickers }] = await modules;
  const tile = new T.Mesh(new T.PlaneGeometry(stickerWidth, stickerWidth));
  tile.userData.sticker = { id: 'test' };
  const half = stickerWidth / 2;
  const hit = (vertices) => {
    const geometry = new T.BufferGeometry().setAttribute(
      'position',
      new T.Float32BufferAttribute(vertices, 3),
    );
    return touchedStickers(new T.Mesh(geometry), [tile]).size === 1;
  };
  assert(hit([half, half, 0, 0.5, 0.4, 0.1, 0.4, 0.5, -0.1])); // Exact corner contact.
  assert(hit([-0.1, 0, 0.1, 0.1, 0, -0.1, 0, 0.1, 0.1]));
  assert(!hit([0.2, 0.5, 0, 0.5, 0.2, 0, 0.5, 0.5, 0])); // Overlapping bounds, disjoint triangle.
  assert(!hit([0.32, -0.1, 0.1, 0.32, 0.1, -0.1, 0.33, 0.1, 0.1])); // All in the sticker gap.
  const parent = new T.Group();
  parent.add(tile);
  parent.position.set(3, 2, 1);
  tile.rotation.y = Math.PI / 2;
  assert(hit([2.9, 2, 1, 3.1, 2, 1, 3, 2.1, 1]));
  assert(!hit([0, 0, 0, 0.1, 0, 0, 0, 0.1, 0]));
});

test('every solved route lights all six anchors plus the tiles grazed by the rendered tube', async () => {
  const [T, { stickerWidth, touchedStickers }, { stickers, byId, routeFor, warpPoint, trefoilPoint }] =
    await modules;
  const tiles = stickers.map((s) => {
    const tile = new T.Mesh(new T.PlaneGeometry(stickerWidth, stickerWidth));
    tile.userData.sticker = s;
    tile.position.fromArray(s.thirds).divideScalar(3);
    tile.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(...s.face.normal));
    return tile;
  });
  function solve(s, r) {
    class Curve extends T.Curve {
      getPoint(t, out = new T.Vector3()) {
        return out.fromArray(warpPoint(trefoilPoint(2 * Math.PI * t, r), s.offset));
      }
    }
    const tube = new T.Mesh(new T.TubeGeometry(new Curve(), 320, 0.052, 20, true));
    return [...touchedStickers(tube, tiles)];
  }
  for (const s of stickers.filter((s) => s.face.id === 'F')) {
    for (let r = 16; r <= 46; r++) {
      const ids = solve(s, r / 100);
      for (const anchor of routeFor(s)) assert(ids.includes(anchor.id), s.id + ' at ' + r);
    }
  }
  assert.deepEqual(solve(byId.get('F1'), 0.34), 'F1 F4 B7 B8 R7 R8 L1 L4 U2 U3 D1 D4'.split(' '));
  assert(!solve(byId.get('F1'), 0.16).includes('F4'));
});
