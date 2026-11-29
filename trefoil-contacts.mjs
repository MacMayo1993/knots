// Both viewers use the actual tube triangles and the physical sticker square, including its gap.
import {
  Box3,
  Matrix4,
  Raycaster,
  Triangle,
  Vector2,
  Vector3,
} from './twisted-toroids/vendor/three/three.module.js';

export const stickerWidth = 0.625;
export const pairColor = 0xffc552;
export const contactColor = 0x53f2f3;
const half = stickerWidth / 2;
const square = new Box3(new Vector3(-half, -half, -1e-7), new Vector3(half, half, 1e-7));
const boundsCache = new WeakMap();

function triangleBlocks(geometry) {
  const cached = boundsCache.get(geometry);
  if (cached) return cached;
  const position = geometry.getAttribute('position'),
    indices = geometry.index?.array;
  const count = indices?.length ?? position.count,
    blocks = [],
    point = new Vector3();
  // Tube triangles are ordered along the curve. Skip whole stretches well inside or outside a face.
  const blockSize = 96 * 3;
  for (let start = 0; start < count; start += blockSize) {
    const end = Math.min(count, start + blockSize),
      bounds = new Box3();
    for (let k = start; k < end; k++) {
      bounds.expandByPoint(point.fromBufferAttribute(position, indices ? indices[k] : k));
    }
    blocks.push({ start, end, bounds });
  }
  boundsCache.set(geometry, blocks);
  return blocks;
}

export function touchedStickers(tube, tiles) {
  const geometry = tube.geometry,
    blocks = triangleBlocks(geometry);
  const positions = geometry.getAttribute('position'),
    indices = geometry.index?.array;
  tube.updateWorldMatrix(true, false);
  const worldToTube = new Matrix4().copy(tube.matrixWorld).invert();
  const fromTile = new Matrix4(),
    toTile = new Matrix4(),
    tileBounds = new Box3(),
    triangle = new Triangle();
  const touched = new Set();
  for (const tile of tiles) {
    tile.updateWorldMatrix(true, false);
    fromTile.multiplyMatrices(worldToTube, tile.matrixWorld);
    tileBounds.copy(square).applyMatrix4(fromTile);
    toTile.copy(fromTile).invert();
    let hit = false;
    for (const { start, end, bounds } of blocks) {
      if (!bounds.intersectsBox(tileBounds)) continue;
      for (let k = start; k < end; k += 3) {
        triangle.a.fromBufferAttribute(positions, indices ? indices[k] : k).applyMatrix4(toTile);
        triangle.b.fromBufferAttribute(positions, indices ? indices[k + 1] : k + 1).applyMatrix4(toTile);
        triangle.c.fromBufferAttribute(positions, indices ? indices[k + 2] : k + 2).applyMatrix4(toTile);
        if (square.intersectsTriangle(triangle)) {
          hit = true;
          break;
        }
      }
      if (hit) break;
    }
    if (hit) touched.add(tile.userData.sticker.id);
  }
  return touched;
}

export function bindStickerPicking(canvas, camera, tiles, enabled, onPick) {
  const ray = new Raycaster(),
    point = new Vector2();
  let press = null;
  canvas.addEventListener('pointerdown', (e) => {
    press = e.isPrimary && e.button === 0 && enabled() ? [e.clientX, e.clientY] : null;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (press && Math.hypot(e.clientX - press[0], e.clientY - press[1]) > 5) press = null;
  });
  canvas.addEventListener('pointercancel', () => {
    press = null;
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!press) return;
    press = null;
    if (!enabled()) return;
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(
      point.set((2 * (e.clientX - r.left)) / r.width - 1, 1 - (2 * (e.clientY - r.top)) / r.height),
      camera,
    );
    const hit = ray.intersectObjects(tiles, false)[0];
    if (hit) onPick(hit.object.userData.sticker);
  });
}
