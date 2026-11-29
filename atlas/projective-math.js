import { foldChart, sampleMesh } from '../twisted-toroids/quotient-fold.js';
import { fromWord } from '../twisted-toroids/quotient-math.js';
export const PI = Math.PI,
  TAU = 2 * PI;
export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
export const scale = (p, k) => p.map((v) => k * v);
export const add = (a, b) => a.map((x, i) => x + b[i]);
export const diff = (a, b) => a.map((x, i) => x - b[i]);
export const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0]
];
export const unit = (p) => scale(p, 1 / Math.hypot(...p));
export const antipode = (p) => scale(p, -1);
export const spherical = (lon, lat) => [
  Math.cos(lon) * Math.cos(lat),
  Math.sin(lon) * Math.cos(lat),
  Math.sin(lat)
];
export const north = (p) => (p[2] < -1e-10 ? antipode(p) : p);
export function disk(p) {
  const q = north(p),
    rho = (2 * Math.acos(clamp(q[2], 0, 1))) / PI,
    a = Math.atan2(q[1], q[0]);
  return [rho * Math.cos(a), rho * Math.sin(a)];
}
// Extending radius beyond 1 continues the lift across the equator. The disk
// representative then re-enters on the opposite side of the boundary.
export function undisk(x, y) {
  return spherical(Math.atan2(y, x), (PI * (1 - Math.min(2, Math.hypot(x, y)))) / 2);
}
export const beltLatitude = PI / 6;
export function bandAndCap(p) {
  const lat = Math.asin(clamp(p[2], -1, 1)),
    angle = (Math.atan2(p[1], p[0]) + TAU) % TAU;
  const q = north(p),
    a = Math.atan2(q[1], q[0]),
    rad = (PI / 2 - Math.abs(lat)) / (PI / 2 - beltLatitude);
  return {
    belt:
      Math.abs(lat) <= beltLatitude + 1e-8
        ? [(angle % PI) / PI, ((angle >= PI ? -1 : 1) * lat) / beltLatitude]
        : null,
    cap: Math.abs(lat) >= beltLatitude - 1e-8 ? [rad * Math.cos(a), rad * Math.sin(a)] : null
  };
}
export function diameter(laps, n = 80) {
  return Array.from({ length: laps * n + 1 }, (_, i) => [Math.cos((PI * i) / n), 0, Math.sin((PI * i) / n)]);
}
export function endpoint(path) {
  if (path.length < 2) return 'open';
  const d = dot(path[0], path.at(-1));
  return d > 1 - 1e-7 ? 'even' : d < -1 + 1e-7 ? 'odd' : 'open';
}
export function closePath(path) {
  if (path.length < 2) return path;
  const a = path.at(-1),
    b = dot(a, path[0]) >= 0 ? path[0] : antipode(path[0]);
  const n = Math.max(1, Math.ceil(Math.acos(clamp(dot(a, b), -1, 1)) / 0.045));
  return [
    ...path,
    ...Array.from({ length: n }, (_, i) => unit(add(scale(a, 1 - (i + 1) / n), scale(b, (i + 1) / n))))
  ];
}
// Contract a closed lift by linear interpolation in a stereographic chart.
// Dense path samples represent short geodesic segments. Choose a pole off every
// segment's supporting great circle so the entire interpolated path avoids it.
export function contraction(path) {
  if (endpoint(path) !== 'even') return null;
  const normals = path
    .slice(1)
    .map((p, i) => cross(p, path[i]))
    .filter((v) => Math.hypot(...v) > 1e-10)
    .map(unit);
  let pole,
    best = -1;
  for (let i = 0; i < 160; i++) {
    const v = spherical(i * 2.39996323, Math.asin(1 - (2 * (i + 0.5)) / 160));
    if (normals.some((n) => Math.abs(dot(n, v)) < 1e-9)) continue;
    let clearance = 2;
    for (const p of path) clearance = Math.min(clearance, 1 - dot(p, v));
    if (clearance > best) {
      best = clearance;
      pole = v;
    }
  }
  if (!pole) {
    // Each great circle meets the normalized moment curve at most twice:
    // its plane equation on (1,t,t²) is quadratic. A finite path cannot
    // exhaust the candidates. Choose the one farthest from all its planes.
    let margin = -1;
    const count = 2 * normals.length + 3;
    for (let i = 0; i < count; i++) {
      const t = -1 + (2 * i) / (count - 1);
      const v = unit([1, t, t * t]);
      let gap = 1;
      for (const normal of normals) gap = Math.min(gap, Math.abs(dot(normal, v)));
      if (gap > margin) {
        pole = v;
        margin = gap;
      }
    }
  }
  const coords = path.map((p) => scale(diff(p, scale(pole, dot(p, pole))), 1 / (1 - dot(p, pole))));
  return (t) =>
    t === 0
      ? path
      : coords.map((y) => {
          const u = add(scale(y, 1 - t), scale(coords[0], t)),
            r2 = dot(u, u);
          return scale(add(scale(u, 2), scale(pole, r2 - 1)), 1 / (r2 + 1));
        });
}
export const rpPolygon = fromWord('abab');
const charts = new Map();
export function immersion(model, u, v) {
  if (!charts.has(model)) charts.set(model, foldChart(rpPolygon, model));
  const angle = (Math.atan2(v, u) + TAU) % TAU,
    index = angle / (PI / 2),
    edge = Math.min(3, Math.floor(index));
  return charts.get(model).at(edge, index - edge, Math.min(1, Math.hypot(u, v)), 1);
}
export function surfaceMesh(model, steps = 14, rings = 15) {
  const { samples, indices, welded } = sampleMesh(rpPolygon, steps, rings);
  const points = samples.map(([i, t, r]) => {
    const a = ((i + t) * PI) / 2;
    return immersion(model, r * Math.cos(a), r * Math.sin(a));
  });
  return { points, indices, welded };
}
// Intersect pairs of nonadjacent mesh triangles. Sharing an identified boundary
// vertex is ordinary surface adjacency, so exclude it along with ordinary edges.
export function doubleSegments(mesh) {
  const { points, indices, welded } = mesh,
    triangles = [];
  for (let i = 0; i < indices.length; i += 3) {
    const v = indices.slice(i, i + 3).map((j) => points[j]),
      normal = cross(diff(v[1], v[0]), diff(v[2], v[0]));
    if (Math.hypot(...normal) < 1e-10) continue;
    triangles.push({
      v,
      ids: welded.slice(i, i + 3),
      n: unit(normal),
      bounds: [0, 1, 2].map((k) => [Math.min(...v.map((p) => p[k])), Math.max(...v.map((p) => p[k]))])
    });
  }
  triangles.sort((a, b) => a.bounds[0][0] - b.bounds[0][0]);
  function hits(a, b, out) {
    for (let k = 0; k < 3; k++) {
      const start = a.v[k],
        end = a.v[(k + 1) % 3],
        d = dot(b.n, diff(start, b.v[0])),
        e = dot(b.n, diff(end, b.v[0]));
      if (d * e > 0 || Math.abs(d - e) < 1e-10) continue;
      const p = add(start, scale(diff(end, start), d / (d - e)));
      if (
        b.v.every((q, j) => dot(b.n, cross(diff(b.v[(j + 1) % 3], q), diff(p, q))) >= -1e-8) &&
        out.every((q) => Math.hypot(...diff(q, p)) > 1e-6)
      )
        out.push(p);
    }
  }
  const lines = [];
  triangles.forEach((a, i) => {
    for (let j = i + 1; j < triangles.length; j++) {
      const b = triangles[j];
      if (b.bounds[0][0] > a.bounds[0][1]) break;
      if (
        [1, 2].some((k) => a.bounds[k][1] < b.bounds[k][0] || b.bounds[k][1] < a.bounds[k][0]) ||
        a.ids.some((id) => b.ids.includes(id))
      )
        continue;
      const out = [];
      hits(a, b, out);
      hits(b, a, out);
      if (out.length >= 2) lines.push(out.slice(0, 2));
    }
  });
  return lines;
}
