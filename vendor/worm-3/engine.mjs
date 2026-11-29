// WORM³, Mac Mayo. Source commit c7f7820af4e48a1c6ba009472348b8fcdda0c6b6.
// Pure exports from the game, bundled for static hosting. See LICENSE and the repository README.
export const ANTIPODAL_COLOR = {
  1: 4,  // Red (PZ) ↔ Orange (NZ)
  4: 1,
  2: 5,  // Green (NX) ↔ Blue (PX)
  5: 2,
  3: 6,  // White (PY) ↔ Yellow (NY)
  6: 3
};

// Direction key to vector mapping
export const DIR_TO_VEC = {
  PX: [1, 0, 0],    // Right (+X)
  NX: [-1, 0, 0],   // Left (-X)
  PY: [0, 1, 0],    // Top (+Y)
  NY: [0, -1, 0],   // Bottom (-Y)
  PZ: [0, 0, 1],    // Front (+Z)
  NZ: [0, 0, -1]    // Back (-Z)
};

// Convert vector to direction key — O(1) Map lookup instead of 6-branch if-chain
const _VEC_TO_DIR_MAP = new Map([
  ['1,0,0', 'PX'], ['-1,0,0', 'NX'],
  ['0,1,0', 'PY'], ['0,-1,0', 'NY'],
  ['0,0,1', 'PZ'], ['0,0,-1', 'NZ'],
]);
export const VEC_TO_DIR = (x, y, z) => {
  const dir = _VEC_TO_DIR_MAP.get(`${x},${y},${z}`);
  if (!dir) throw new Error(`VEC_TO_DIR: invalid vector (${x}, ${y}, ${z})`);
  return dir;
};

// Get row/column position for a face direction
export const faceRCFor = (dirKey, x, y, z, size) => {
  if (dirKey === 'PZ') {
    return { r: size - 1 - y, c: x };
  }
  if (dirKey === 'NZ') {
    return { r: y, c: size - 1 - x };
  }
  if (dirKey === 'PX') {
    return { r: size - 1 - y, c: size - 1 - z };
  }
  if (dirKey === 'NX') {
    return { r: y, c: z };
  }
  if (dirKey === 'PY') {
    return { r: z, c: x };
  }
  // NY
  return { r: size - 1 - z, c: size - 1 - x };
};

// Get grid (r,c) position for a sticker based on its original position
// Ensures M*-001 is always top-left when viewing face head-on
export const getGridRC = (origPos, origDir, size) => faceRCFor(origDir, origPos.x, origPos.y, origPos.z, size);

// Get manifold-grid ID like "M1-001"
export const getManifoldGridId = (sticker, size) => {
  const { r, c } = getGridRC(sticker.origPos, sticker.origDir, size);
  const idx = r * size + c + 1;
  const idStr = String(idx).padStart(3, '0');
  return `M${sticker.orig}-${idStr}`;
};

// Create initial cube state with all stickers in solved position
export const makeCubies = (size) => {
  if (!Number.isInteger(size) || size < 2 || size > 15) {
    throw new RangeError(`makeCubies: size must be an integer 2–15, got ${size}`);
  }
  return Array.from({ length: size }, (_, x) =>
    Array.from({ length: size }, (_, y) =>
      Array.from({ length: size }, (_, z) => {
        const stickers = {};
        if (x === size - 1) stickers.PX = { curr: 5, orig: 5, flips: 0, origPos: { x, y, z }, origDir: 'PX' };
        if (x === 0) stickers.NX = { curr: 2, orig: 2, flips: 0, origPos: { x, y, z }, origDir: 'NX' };
        if (y === size - 1) stickers.PY = { curr: 3, orig: 3, flips: 0, origPos: { x, y, z }, origDir: 'PY' };
        if (y === 0) stickers.NY = { curr: 6, orig: 6, flips: 0, origPos: { x, y, z }, origDir: 'NY' };
        if (z === size - 1) stickers.PZ = { curr: 1, orig: 1, flips: 0, origPos: { x, y, z }, origDir: 'PZ' };
        if (z === 0) stickers.NZ = { curr: 4, orig: 4, flips: 0, origPos: { x, y, z }, origDir: 'NZ' };
        return { x, y, z, stickers };
      })
    )
  );
};

// Build map from manifold-grid ID to current location
export const buildManifoldGridMap = (cubies, size) => {
  const map = new Map();
  for (let x = 0; x < size; x++) {
    for (let y = 0; y < size; y++) {
      for (let z = 0; z < size; z++) {
        const c = cubies[x][y][z];
        for (const [dKey, st] of Object.entries(c.stickers)) {
          const gridId = getManifoldGridId(st, size);
          map.set(gridId, { x, y, z, dirKey: dKey, sticker: st });
        }
      }
    }
  }
  return map;
};

// Find antipodal sticker using manifold-grid mapping
export const findAntipodalStickerByGrid = (manifoldMap, sticker, size) => {
  const { r, c } = getGridRC(sticker.origPos, sticker.origDir, size);
  const idx = r * size + c + 1;
  const antipodalManifold = ANTIPODAL_COLOR[sticker.orig];
  const idStr = String(idx).padStart(3, '0');
  const antipodalGridId = `M${antipodalManifold}-${idStr}`;
  return manifoldMap.get(antipodalGridId) || null;
};

// Rotate a vector 90 degrees around an axis
export const rotateVec90 = (vx, vy, vz, axis, dir) => {
  if (axis === 'col') {
    const ny = -dir * vz, nz = dir * vy;
    return [vx, ny, nz];
  }
  if (axis === 'row') {
    const nx = dir * vz, nz = -dir * vx;
    return [nx, vy, nz];
  }
  const nx = -dir * vy, ny = dir * vx;
  return [nx, ny, vz];
};

// StickerPlane's local +X/+Y basis on each cube face. Transporting this
// basis preserves artwork orientation when the animated cubie resets to its
// canonical grid slot at commit (colors alone cannot encode a tile's twist).
export const STICKER_BASIS = {
  PZ: [[1, 0, 0], [0, 1, 0]], NZ: [[-1, 0, 0], [0, 1, 0]],
  PX: [[0, 0, -1], [0, 1, 0]], NX: [[0, 0, 1], [0, 1, 0]],
  PY: [[1, 0, 0], [0, 0, -1]], NY: [[1, 0, 0], [0, 0, 1]],
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Rotate stickers on a cubie (remap keys to match new face orientation).
// for...in iterates own enumerable string keys in insertion order without
// allocating a temporary [key,value] tuple array as Object.entries() does
// (~150 throwaway allocations on a 5×5 rotation).
export const rotateStickers = (stickers, axis, dir) => {
  const next = {};
  for (const k in stickers) {
    const [vx, vy, vz] = DIR_TO_VEC[k];
    const [rx, ry, rz] = rotateVec90(vx, vy, vz, axis, dir);
    const newKey = VEC_TO_DIR(rx, ry, rz);
    const tangent = rotateVec90(...STICKER_BASIS[k][0], axis, dir);
    const [right, up] = STICKER_BASIS[newKey];
    const twist = Math.round(Math.atan2(dot(tangent, up), dot(tangent, right)) / (Math.PI / 2));
    const uvTurns = ((stickers[k].uvTurns ?? 0) + twist + 4) % 4;
    const sticker = { ...stickers[k] };
    // Canonical zero keeps old saves and four-turn/inverse round trips equal.
    if (uvTurns) sticker.uvTurns = uvTurns;
    else delete sticker.uvTurns;
    next[newKey] = sticker;
  }
  return next;
};

// Rotate a slice of cubies around an axis.
// Only deep-clones cubies that are IN the rotating slice — cubies outside the
// slice keep their original object references.  This lets React.memo correctly
// short-circuit re-renders for non-rotating stickers (corners, opposite face, etc.),
// preventing a mass concurrent re-render that would corrupt the InstancedMesh
// color buffer and cause corner stickers to display the wrong color.
export const rotateSliceCubies = (cubies, size, axis, sliceIndex, dir) => {
  const k = (size - 1) / 2;
  const moves = [];

  // Shallow-clone only the outer arrays so we can write new cubie refs
  // without mutating the original state.  Non-slice cubies are shared by reference.
  const next = cubies.map(L => L.map(R => R.slice()));

  for (let x = 0; x < size; x++) {
    for (let y = 0; y < size; y++) {
      for (let z = 0; z < size; z++) {
        const inSlice = (axis === 'col' && x === sliceIndex) ||
          (axis === 'row' && y === sliceIndex) ||
          (axis === 'depth' && z === sliceIndex);
        if (!inSlice) continue;

        let cx = x - k, cy = y - k, cz = z - k;
        if (axis === 'col') {
          const ny = -dir * cz, nz = dir * cy;
          cy = ny; cz = nz;
        } else if (axis === 'row') {
          const nx = dir * cz, nz = -dir * cx;
          cx = nx; cz = nz;
        } else {
          const nx = -dir * cy, ny = dir * cx;
          cx = nx; cy = ny;
        }
        const nxI = Math.round(cx + k), nyI = Math.round(cy + k), nzI = Math.round(cz + k);
        moves.push({ from: [x, y, z], to: [nxI, nyI, nzI] });
      }
    }
  }

  // Snapshot each cubie's original reference before any writes happen
  for (const m of moves) {
    m.original = cubies[m.from[0]][m.from[1]][m.from[2]];
  }

  for (const m of moves) {
    const src = m.original;
    next[m.to[0]][m.to[1]][m.to[2]] = {
      ...src,
      x: m.to[0], y: m.to[1], z: m.to[2],
      stickers: rotateStickers(src.stickers, axis, dir)
    };
  }

  return next;
};

// Standard cube move notation shared by Teach and Algorithm Codex.
// Independent of the archived Hands input mode.

// ---------------------------------------------------------------------------
// Named-move → engine rotation translation
// ---------------------------------------------------------------------------

// For a 3×3 cube (size=3):
//   sliceIndex 0 = first layer, sliceIndex 2 = last layer, sliceIndex 1 = middle
//
// Axis mapping:
//   col  (X-axis): sliceIndex 0 = L face, sliceIndex 2 = R face
//   row  (Y-axis): sliceIndex 0 = D face, sliceIndex 2 = U face
//   depth(Z-axis): sliceIndex 0 = B face, sliceIndex 2 = F face

// Returns the engine rotation for a single named move, or null for double moves
// and unknown names.  Double moves (U2, R2, L2, F2, B2, D2, M2, …) intentionally
// fall through to `default: null` so they're handled by expandMove() which strips
// the '2' suffix and applies the base rotation twice.  Only U2 and M2 have
// explicit null returns for documentation — all other xN moves behave the same way.
export function namedMoveToRotation(moveName, size) {
  const last = size - 1;
  const mid = Math.floor(size / 2); // Middle slice for M, E, S

  switch (moveName) {
    // --- Face moves ---
    case 'U':  return { axis: 'row',   dir: -1, sliceIndex: last };
    case "U'": return { axis: 'row',   dir:  1, sliceIndex: last };
    case 'U2': return null; // double move — expandMove() handles via endsWith('2')

    case 'D':  return { axis: 'row',   dir:  1, sliceIndex: 0 };
    case "D'": return { axis: 'row',   dir: -1, sliceIndex: 0 };

    case 'R':  return { axis: 'col',   dir: -1, sliceIndex: last };
    case "R'": return { axis: 'col',   dir:  1, sliceIndex: last };

    case 'L':  return { axis: 'col',   dir:  1, sliceIndex: 0 };
    case "L'": return { axis: 'col',   dir: -1, sliceIndex: 0 };

    case 'F':  return { axis: 'depth', dir: -1, sliceIndex: last };
    case "F'": return { axis: 'depth', dir:  1, sliceIndex: last };

    case 'B':  return { axis: 'depth', dir:  1, sliceIndex: 0 };
    case "B'": return { axis: 'depth', dir: -1, sliceIndex: 0 };

    // --- Middle slice moves ---
    // M follows L direction (down from front perspective)
    case 'M':  return { axis: 'col',   dir:  1, sliceIndex: mid };
    case "M'": return { axis: 'col',   dir: -1, sliceIndex: mid };
    case 'M2': return null; // double move — expandMove() handles via endsWith('2')

    // E follows D direction
    case 'E':  return { axis: 'row',   dir:  1, sliceIndex: mid };
    case "E'": return { axis: 'row',   dir: -1, sliceIndex: mid };

    // S follows F direction
    case 'S':  return { axis: 'depth', dir: -1, sliceIndex: mid };
    case "S'": return { axis: 'depth', dir:  1, sliceIndex: mid };

    default: return null;
  }
}

// Expand double moves (U2, M2, etc.) into two single moves
export function expandMove(moveName, size) {
  if (moveName.endsWith('2')) {
    const base = moveName.slice(0, -1); // 'U2' → 'U'
    const rot = namedMoveToRotation(base, size);
    return rot ? [rot, rot] : [];
  }
  const rot = namedMoveToRotation(moveName, size);
  return rot ? [rot] : [];
}

export const MEGA_WORM_CUBE_SIZE = 15;

const AXES = ['col', 'row', 'depth'];

// Build the opening turns shared by the scramble and its timed inverse. Only
// Mega has enough room for the two independently rotating, non-adjacent planes;
// the regular 2x2-10x10 boards use one plane per turn.
export function buildWormScramble(size, steps, random = Math.random) {
  const useParallelPlanes = size === MEGA_WORM_CUBE_SIZE;
  const seq = [];
  let prevAxis = null;
  let prevKey = null;

  for (let i = 0; i < steps; i++) {
    let move;
    let key;
    do {
      const axis = AXES[Math.floor(random() * AXES.length)];
      const sliceIndex = Math.floor(random() * size);
      const dir = random() < 0.5 ? 1 : -1;

      if (useParallelPlanes) {
        const candidates = Array.from(
          { length: size },
          (_, index) => index,
        ).filter(index => Math.abs(sliceIndex - index) >= 2);
        const second = candidates[Math.floor(random() * candidates.length)];
        const sliceIndices = [sliceIndex, second];
        move = {
          axis,
          sliceIndex,
          dir,
          sliceIndices,
          sliceDirs: [dir, -dir],
          wormScramble: true,
        };
        key = [...sliceIndices].sort((a, b) => a - b).join(',');
      } else {
        move = { axis, sliceIndex, dir, wormScramble: true };
        key = String(sliceIndex);
      }
    } while (move.axis === prevAxis && key === prevKey);

    seq.push(move);
    prevAxis = move.axis;
    prevKey = key;
  }

  return seq;
}

export function invertWormScramble(seq) {
  return [...seq].reverse().map(move => {
    if (!move.sliceDirs?.length) return { ...move, dir: -move.dir };
    const sliceDirs = move.sliceDirs.map(dir => -dir);
    return { ...move, sliceDirs, dir: sliceDirs[0] };
  });
}
