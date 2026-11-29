import {
  buildManifoldGridMap,
  buildWormScramble,
  DIR_TO_VEC,
  expandMove,
  findAntipodalStickerByGrid,
  makeCubies,
  rotateSliceCubies,
} from './vendor/worm-3/engine.mjs';
import { stickers, trefoilPoint, warpPoint } from './trefoil-stickers.mjs';

const byThirds = new Map(stickers.map((s, i) => [s.thirds.join(','), i]));
export const home = stickers.map((s) => s.thirds.map((v) => v / 3));
const axes = ['col', 'row', 'depth'];
export const maxTurns = 64;
export const coreRadius = 0.3;
export const samplesPerTurn = 12;
function slot(x, y, z, dir) {
  const n = DIR_TO_VEC[dir];
  return byThirds.get([2 * x - 2 + n[0], 2 * y - 2 + n[1], 2 * z - 2 + n[2]].join(','));
}
function homeSlot(sticker) {
  const { x, y, z } = sticker.origPos;
  return slot(x, y, z, sticker.origDir);
}
const solved = makeCubies(3);
const solvedMap = buildManifoldGridMap(solved, 3);
export const pairs = [];
for (const { sticker } of solvedMap.values()) {
  const i = homeSlot(sticker),
    j = homeSlot(findAntipodalStickerByGrid(solvedMap, sticker, 3).sticker);
  if (i < j) pairs.push([i, j]);
}
pairs.sort((a, b) => a[0] - b[0]);
const names = new Map();
const key = (m) => [m.axis, m.sliceIndex, m.dir].join('/');
for (const face of 'RLUDFBMES')
  for (const suffix of ['', "'"]) {
    const word = face + suffix;
    names.set(key(expandMove(word, 3)[0]), word);
  }
export const moveName = (m) => names.get(key(m));
export const randomMoves = () => buildWormScramble(3, 20);
export function parseMoves(input) {
  const text = input.trim().replaceAll('’', "'").replaceAll('′', "'");
  if (!text) return [];
  let moves;
  if (text.startsWith('[')) {
    let items;
    try {
      items = JSON.parse(text);
    } catch {
      throw Error('The WORM³ move list must be valid JSON.');
    }
    moves = [];
    for (const m of items) {
      if (
        !m ||
        !axes.includes(m.axis) ||
        ![0, 1, 2].includes(m.sliceIndex) ||
        ![-1, 1].includes(m.dir) ||
        m.sliceIndices ||
        m.sliceDirs ||
        ![1, 2].includes(m.numTurns ?? 1)
      ) {
        throw Error('Each 3×3 turn needs an axis, sliceIndex 0–2 and dir ±1. numTurns can be 1 or 2.');
      }
      for (let i = 0; i < (m.numTurns ?? 1); i++)
        moves.push({ axis: m.axis, sliceIndex: m.sliceIndex, dir: m.dir });
    }
  } else {
    const word = text.toUpperCase().replace(/[\s,]+/g, '');
    const tokens = word.match(/[RLUDFBMES]['2]?/g) || [];
    if (tokens.join('') !== word) throw Error('Use R L U D F B M E S, with an optional prime or 2.');
    moves = tokens.flatMap((t) => expandMove(t, 3));
  }
  if (moves.length > maxTurns) throw Error('Use up to ' + maxTurns + ' quarter-turns per replay.');
  return moves;
}
function positions(cubies) {
  const result = Array(54);
  for (const layer of cubies)
    for (const row of layer)
      for (const c of row) {
        for (const [dir, s] of Object.entries(c.stickers)) result[homeSlot(s)] = slot(c.x, c.y, c.z, dir);
      }
  return result;
}
function turnTravel(before, after, m) {
  const axis = axes.indexOf(m.axis),
    j = (axis + 1) % 3,
    k = (axis + 2) % 3;
  // WORM's rigid quarter-turn arc, in cube widths (the cube spans two units).
  return before.reduce(
    (sum, cell, i) =>
      cell === after[i] ? sum : sum + (Math.PI / 4) * Math.hypot(home[cell][j], home[cell][k]),
    0,
  );
}
export function makeTimeline(moves) {
  let cubies = solved,
    travel = 0;
  const frames = [];
  function record(pos) {
    const intact = pairs.filter(([a, b]) => home[pos[a]].every((v, i) => v === -home[pos[b]][i])).length;
    frames.push({ pos, intact, travel });
  }
  record(positions(cubies));
  for (const m of moves) {
    cubies = rotateSliceCubies(cubies, 3, m.axis, m.sliceIndex, m.dir);
    const pos = positions(cubies);
    travel += turnTravel(frames.at(-1).pos, pos, m);
    record(pos);
  }
  return { moves, frames };
}

// Square-perimeter rotation keeps the display inside its cubic shell. A completed
// quarter-turn agrees exactly with the game's rigid rotation at every facelet.
// Between sticker rows the layer blends smoothly, giving an invertible surface map.
export function shellTurn(p, m, fraction) {
  if (fraction === 0) return p;
  const i = axes.indexOf(m.axis),
    j = (i + 1) % 3,
    k = (i + 2) % 3;
  const s = Math.min(1, Math.abs(p[i]) * 1.5),
    blend = s * s * (3 - 2 * s);
  const weight = m.sliceIndex === 1 ? 1 - blend : Math.sign(p[i]) === m.sliceIndex - 1 ? blend : 0;
  const r = Math.max(Math.abs(p[j]), Math.abs(p[k]));
  if (!weight || !r) return p;
  const angle = (Math.PI / 2) * m.dir * fraction * weight,
    c = Math.cos(angle),
    sA = Math.sin(angle);
  const x = c * p[j] - sA * p[k],
    y = sA * p[j] + c * p[k],
    scale = r / Math.max(Math.abs(x), Math.abs(y));
  const q = p.slice();
  q[j] = x * scale;
  q[k] = y * scale;
  return q;
}
export const shellRadius = (t, total) => coreRadius + ((1 - coreRadius) * t) / Math.max(1, total);
export function facePoint(timeline, i, t) {
  const step = Math.floor(t),
    p = home[timeline.frames[step].pos[i]];
  return t === step ? p : shellTurn(p, timeline.moves[step], t - step);
}
export function trailPoint(timeline, i, t) {
  const r = shellRadius(t, timeline.moves.length);
  return facePoint(timeline, i, t).map((x) => x * r);
}

// Each core arc lies in span(endpoint, direction). For different pairs these
// planes meet only on that direction; each arc crosses it at a distinct height.
export function coreArc(pairIndex, t) {
  const h = (pairIndex - 13) / 33,
    axis = [1, Math.SQRT2, Math.sqrt(3)];
  return home[pairs[pairIndex][0]].map(
    (x, i) => coreRadius * ((1 - 2 * t) * x + (4 * t * (1 - t) * h * axis[i]) / Math.sqrt(3)),
  );
}

export function routePoint(angle, offset, timeline, cursor) {
  const p = warpPoint(trefoilPoint(angle, 0.34), offset);
  const r = Math.max(...p.map(Math.abs));
  if (r <= coreRadius || !cursor) return p;
  let q = p.map((x) => x / r);
  const until = Math.min(cursor, ((r - coreRadius) / (1 - coreRadius)) * timeline.moves.length);
  for (let i = 0; i < until; i++) q = shellTurn(q, timeline.moves[i], Math.min(1, until - i));
  return q.map((x) => x * r);
}

// Refine the paused diagram in regions where a turn bends a strand sharply.
// The initial multiple of twelve includes all six marked sticker visits.
export function sampleRoute(offset, timeline, cursor, playing) {
  const count = 192 + 24 * Math.min(16, Math.ceil(cursor));
  const at = (angle) => routePoint(angle, offset, timeline, cursor);
  const points = [at(0)];
  function append(a, p, b, q, depth) {
    if (depth < (playing ? 2 : 5)) {
      const mid = (a + b) / 2,
        r = at(mid);
      if (r.some((x, i) => Math.abs(x - (p[i] + q[i]) / 2) > (playing ? 0.003 : 0.0005))) {
        append(a, p, mid, r, depth + 1);
        append(mid, r, b, q, depth + 1);
        return;
      }
    }
    points.push(q);
  }
  for (let i = 0; i < count; i++) {
    const a = (2 * Math.PI * i) / count,
      b = (2 * Math.PI * (i + 1)) / count;
    append(a, points.at(-1), b, at(b), 0);
  }
  return points;
}

// Count transverse intersections in the current polygonal projection. Neighbors,
// tangencies, overlaps, and intersections exactly at sampled vertices are omitted.
export function projectedCrossings(points, closed) {
  const segments = [];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-10) continue;
    segments.push({
      i: segments.length,
      a,
      b,
      left: Math.min(a[0], b[0]),
      right: Math.max(a[0], b[0]),
      low: Math.min(a[1], b[1]),
      high: Math.max(a[1], b[1]),
    });
  }
  const last = segments.length - 1;
  const side = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const straddle = (a, b) => (a > 1e-14 && b < -1e-14) || (a < -1e-14 && b > 1e-14);
  segments.sort((a, b) => a.left - b.left);
  let count = 0;
  for (let i = 0; i < segments.length; i++) {
    const a = segments[i];
    for (let j = i + 1; j < segments.length && segments[j].left <= a.right; j++) {
      const b = segments[j],
        gap = Math.abs(a.i - b.i);
      if (gap === 1 || (closed && gap === last) || b.low > a.high || b.high < a.low) continue;
      if (
        straddle(side(a.a, a.b, b.a), side(a.a, a.b, b.b)) &&
        straddle(side(b.a, b.b, a.a), side(b.a, b.b, a.b))
      )
        count++;
    }
  }
  return count;
}
