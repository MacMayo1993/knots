// A chart retains individual boundary parameters so every seam overlay uses the
// same map as the mesh. Vertices of an immersed self-crossing stay independent.
import { classifyQuotient, corners, edgePoint } from './quotient-math.js';

const tau = 2 * Math.PI;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const smooth = (t) => t * t * (3 - 2 * t);
const sub = (a, b) => a.map((x, i) => x - b[i]);
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// Rodrigues rotation about a unit axis.
function rotate(v, k, angle) {
  if (!angle) return v;
  const c = Math.cos(angle),
    s = Math.sin(angle),
    kv = cross3(k, v),
    d = dot(k, v) * (1 - c);
  return [0, 1, 2].map((i) => v[i] * c + kv[i] * s + k[i] * d);
}
// Axis and angle of the rotation whose rows are the orthonormal vectors e.
function axisAngle(e) {
  const trace = e[0][0] + e[1][1] + e[2][2],
    angle = Math.acos(Math.min(1, Math.max(-1, (trace - 1) / 2)));
  if (angle < 1e-9) return [[0, 0, 1], 0];
  let k = [e[2][1] - e[1][2], e[0][2] - e[2][0], e[1][0] - e[0][1]];
  if (Math.hypot(...k) < 1e-6) {
    // A half turn: the axis is the column of (R + I) / 2 with largest norm.
    const m = [0, 1, 2].map((j) => [0, 1, 2].map((i) => (e[i][j] + (i === j ? 1 : 0)) / 2));
    k = m.reduce((a, b) => (Math.hypot(...b) > Math.hypot(...a) ? b : a));
  }
  const len = Math.hypot(...k);
  return [k.map((x) => x / len), angle];
}

// Fold a sheet by growing the target surface out from the centre of the
// polygon. At stage s the sheet is the centred subpolygon of relative size s,
// mapped by `end` and magnified by 1/s. That is a similarity image of an
// embedded patch, so the paper bends with steadily increasing curvature and
// never passes through itself; only the final seams and any crossing the
// target immersion needs appear, and only once the patch reaches them. Near
// s = 0 the patch is its tangent plane, which a rotation and a positive
// stretch carry onto the flat polygon; both unwind while the patch grows.
function growFold(end, flat, n) {
  const c = end(0, 0, 0);
  const patch = (i, t, r, s) => end(i, t, s * r).map((v, k) => (v - c[k]) / s);
  // Least-squares tangent map M with patch ≈ M · flat for a tiny patch.
  const A = [0, 0, 0],
    B = [
      [0, 0],
      [0, 0],
      [0, 0]
    ];
  for (let i = 0; i < n; i++)
    for (const t of [0, 0.5])
      for (const r of [0.5, 1]) {
        const [x, y] = flat(i, t, r),
          d = patch(i, t, r, 1e-5);
        A[0] += x * x;
        A[1] += x * y;
        A[2] += y * y;
        for (let k = 0; k < 3; k++) {
          B[k][0] += d[k] * x;
          B[k][1] += d[k] * y;
        }
      }
  const det = A[0] * A[2] - A[1] * A[1];
  const M = B.map(([p, q]) => [(p * A[2] - q * A[1]) / det, (q * A[0] - p * A[1]) / det]);
  // Polar decomposition M = U S, S = sqrt(MᵀM): U has orthonormal columns.
  const col = (j) => M.map((row) => row[j]);
  const g = [dot(col(0), col(0)), dot(col(0), col(1)), dot(col(1), col(1))],
    root = Math.sqrt(g[0] * g[2] - g[1] * g[1]),
    norm = Math.sqrt(g[0] + g[2] + 2 * root);
  const S = [(g[0] + root) / norm, g[1] / norm, (g[2] + root) / norm],
    detS = S[0] * S[2] - S[1] * S[1];
  const u1 = col(0).map((v, k) => (v * S[2] - col(1)[k] * S[1]) / detS),
    u2 = col(1).map((v, k) => (v * S[0] - col(0)[k] * S[1]) / detS);
  // The rows of `frame` carry the tangent plane onto the plane of the sheet.
  const frame = [u1, u2, cross3(u1, u2)],
    [axis, angle] = axisAngle(frame),
    scale = 2 / (S[0] + S[2]);
  return (i, t, r, u) => {
    const s = Math.max(u, 1e-6),
      d = patch(i, t, r, s),
      size = scale + (1 - scale) * s,
      // The frame is a rotation by `angle`; undo a fraction 1 - s of it.
      aligned = rotate(rotate(d, axis, angle), axis, -s * angle),
      grown = aligned.map((v, k) => size * v + s * c[k]);
    return mix(flat(i, t, r), grown, smooth(Math.min(1, u / 0.25)));
  };
}

function diamond(a) {
  const p = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0]
    ],
    h = (((a % 1) + 1) % 1) * 4,
    i = Math.floor(h) % 4;
  return mix(p[i], p[(i + 1) % 4], h - Math.floor(h));
}
function torus(u, v, t) {
  const a = tau * u,
    b = tau * (v - 0.5),
    tube = 0.54,
    radius = 1.28;
  const ca = Math.cos(a),
    sa = Math.sin(a);
  // Start with a straight cylinder of the same centerline length as the ring.
  if (t < 1e-6) return [radius + tube * ca, tube * sa, radius * b];
  const r = radius / t;
  return [(r + tube * ca) * Math.cos(t * b) - r + radius, tube * sa, (r + tube * ca) * Math.sin(t * b)];
}
function klein(u, v, bend = 1) {
  const a = tau * u,
    b = tau * v,
    ca = Math.cos(b / 2),
    sa = Math.sin(b / 2);
  const x = 0.67 * Math.sin(a),
    y = 0.5 * Math.sin(2 * a),
    ring = 1.24 + x * ca - y * sa;
  const h = x * sa + y * ca,
    turn = b - Math.PI;
  if (bend < 1e-6) return [ring, h, 1.24 * turn];
  const radius = 1.24 / bend,
    offset = radius + ring - 1.24;
  return [offset * Math.cos(bend * turn) - radius + 1.24, h, offset * Math.sin(bend * turn)];
}
function projective(x, y) {
  const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
  // Generic rotation before the Roman cross-cap projection avoids putting a
  // whole boundary semicircle in a coordinate plane. The model has pinch points.
  const a = 0.8 * x + 0.6 * z,
    b = -0.6 * x + 0.8 * z,
    c = 0.8 * y + 0.6 * b,
    d = -0.6 * y + 0.8 * b;
  return [3.1 * a * c, 3.1 * c * d, 3.1 * d * a];
}

function seamGraph(poly, info) {
  const n = poly.sides;
  const reps = info.cycles.map((ids) => ids[0]);
  const vertices = info.cycles.map((_, i) => {
    const a = (i * tau) / reps.length;
    return [1.13 * Math.cos(a), 0.4 * Math.sin(2 * a + 0.35), 1.13 * Math.sin(a)];
  });
  function curve(i, t) {
    const j = info.partner[i];
    if (j !== null && j < i) return curve(j, poly.edges[i].dir === poly.edges[j].dir ? t : 1 - t);
    const a = vertices[info.cycles.findIndex((c) => c.includes(i))];
    const b = vertices[info.cycles.findIndex((c) => c.includes((i + 1) % n))];
    const h = (tau * (i + 0.37)) / n,
      bulge = Math.sin(Math.PI * t),
      twist = Math.sin(tau * t);
    const m = mix(a, b, t);
    return [
      m[0] + bulge * Math.cos(h) + 0.32 * twist * Math.sin(h),
      m[1] + bulge * (0.72 + 0.26 * Math.cos(2 * h)) + 0.33 * twist,
      m[2] + bulge * Math.sin(h) - 0.32 * twist * Math.cos(h)
    ];
  }
  return (i, t, r) => mix([0, -1.05, 0], curve(i, t), r);
}

// Bryant–Kusner formula on the unit disk. Clear the common denominator
// before inversion so each preimage of the triple point has a finite limit.
function boy(angle, r) {
  const re = (n) => r ** n * Math.cos(n * angle),
    im = (n) => r ** n * Math.sin(n * angle);
  const dr = re(6) + Math.sqrt(5) * re(3) - 1,
    di = im(6) + Math.sqrt(5) * im(3);
  const d = dr * dr + di * di;
  if (d < 1e-20) return [0, 1.05, 0];
  const x = -1.5 * ((im(1) - im(5)) * dr - (re(1) - re(5)) * di);
  const y = -1.5 * ((re(1) + re(5)) * dr + (im(1) + im(5)) * di);
  const z = im(6) * dr - (1 + re(6)) * di - 0.5 * d;
  const scale = (1.18 * d) / (x * x + y * y + z * z);
  return [x * scale, 1.05 + z * scale, y * scale];
}

export function foldChart(poly, projectiveModel = 'crosscap') {
  const n = poly.sides,
    P = corners(n),
    s = classifyQuotient(poly);
  const high = s.genus > 1 || s.crosscaps > 2;
  const flat = (i, t, r) => {
    const a = mix(P[i], P[(i + 1) % n], t);
    return [1.95 * r * a[0], 1.95 * r * a[1], 0];
  };
  let end,
    cylinderStage = null,
    label = s.name,
    schematic = false,
    antipodal = false;
  const pairs = s.partner.filter((j, i) => j !== null && i < j);
  const reverseEdge = (i) => poly.edges[i].dir !== poly.edges[s.partner[i]].dir;
  // A single paired edge on each end of a strip, with nonempty free arcs between.
  const first = s.partner.findIndex((j) => j !== null);
  const gap = first < 0 ? 0 : (s.partner[first] - first + n) % n;
  function rectangle(i, t, r, start, opposite) {
    const k = (i - start + n) % n;
    let uv;
    if (k === 0) uv = [t, 0];
    else if (k < opposite) uv = [1, (k - 1 + t) / (opposite - 1)];
    else if (k === opposite) uv = [1 - t, 1];
    else uv = [0, 1 - (k - opposite - 1 + t) / (n - opposite - 1)];
    return mix([0.5, 0.5], uv, r);
  }
  if (!pairs.length) end = flat;
  else if (pairs.length === 1 && gap > 1 && gap < n - 1) {
    end = (i, t, r) => {
      const [u, v] = rectangle(i, t, r, first, gap),
        a = tau * v,
        w = (u - 0.5) * 1.45;
      if (s.orientable) return [1.1 * Math.cos(a), w * 1.7, 1.1 * Math.sin(a)];
      const R = 1.14 + w * Math.cos(a / 2);
      return [R * Math.cos(a), w * Math.sin(a / 2), R * Math.sin(a)];
    };
  } else if (
    s.name === 'Torus' &&
    s.partner.every((j, i) => j === (i + n / 2) % n && reverseEdge(i)) &&
    (n === 4 || n === 6)
  ) {
    let uv;
    if (n === 4) uv = (i, t, r) => rectangle(i, t, r, 0, 2);
    else {
      const vec = (i) => sub(edgePoint(poly, i + n / 2, 0.5), edgePoint(poly, i, 0.5));
      const a = vec(0),
        b = vec(1),
        det = cross(a, b);
      uv = (i, t, r) => {
        const x = mix(P[i], P[(i + 1) % n], t).map((v) => v * r);
        return [cross(x, b) / det + 0.5, cross(a, x) / det + 0.5];
      };
    }
    cylinderStage = (i, t, r, bend) => torus(...uv(i, t, r), bend);
    end = (i, t, r) => cylinderStage(i, t, r, 1);
  } else if (s.name === 'Klein bottle' && n === 4 && gap === 2) {
    // No tube stage: a straight figure-eight tube already crosses itself.
    // Growing the whole chart keeps the sheet embedded until both seams close.
    const start = s.partner.findIndex((j, i) => j !== null && !reverseEdge(i));
    end = (i, t, r) => klein(...rectangle(i, t, r, start, 2));
  } else if (s.name === 'Klein bottle' && n === 4) {
    // Two adjacent equal-sign pairs. Cut the square into triangles and map
    // their three corners onto the alternating Klein chart, using the surviving
    // seam as internal diagonal. Common diagonal points differ by its gluing.
    const start = s.partner.findIndex((j, i) => j === (i + 1) % 4);
    // Canonical a a b b: use the two triangles along original corners 1--3.
    // Develop the triangles on the Klein plane via a horizontal period and
    // the glide (u,v) -> (-u,v+1).
    // Their outer edges follow a and b, two glides whose product is a translation.
    const uv = [
      [-0.25, -0.5],
      [0.25, 0.5],
      [-0.25, 1.5],
      [1.25, 0.5]
    ];
    end = (i, t, r) => {
      const k = (i - start + n) % n,
        h = mix(uv[k], uv[(k + 1) % n], t);
      const center = mix(uv[1], uv[3], 0.5),
        at = mix(center, h, r);
      return klein(...at);
    };
  } else if (
    s.name === 'Projective plane' &&
    s.partner.every((j, i) => j === (i + n / 2) % n && !reverseEdge(i))
  ) {
    antipodal = true;
    end = (i, t, r) => {
      const a = (tau * (i + t)) / n;
      return projectiveModel === 'boy' ? boy(a, r) : projective(r * Math.cos(a), r * Math.sin(a));
    };
    label = projectiveModel === 'boy' ? 'Boy’s surface' : 'Projective plane · cross-cap';
  } else if (s.name === 'Sphere') {
    const tip = s.partner.findIndex((j, i) => j === (i + n - 1) % n);
    const path = tip >= 0 && P.every((_, k) => s.partner[(tip + k) % n] === (tip + n - 1 - k + n) % n);
    if (path)
      end = (i, t, r) => {
        const [dx, dy] = diamond((i - tip + t) / n),
          x = r * dx,
          y = r * dy;
        if (Math.abs(y) > 1 - 1e-9) return [0, 1.4 * y, 0];
        const h = 1.4 * Math.sqrt(1 - y * y),
          angle = (Math.PI * x) / (1 - Math.abs(y));
        return [h * Math.cos(angle), 1.4 * y, h * Math.sin(angle)];
      };
  }
  if (!end) {
    end = high ? flat : seamGraph(poly, s);
    schematic = true;
    label = high ? 'Seam portals' : s.name + ' · welded cell diagram';
  }
  // Schematic cones and flat portal sheets keep the straight blend; every
  // geometric model grows, rolling into a straight tube first when there is one.
  const grow = schematic
    ? null
    : growFold(cylinderStage ? (i, t, r) => cylinderStage(i, t, r, 0) : end, flat, n);
  const doubleCurve =
    s.name === 'Klein bottle' && !schematic
      ? (t) => [1.24 * Math.cos(tau * t), 0, 1.24 * Math.sin(tau * t)]
      : null;
  return {
    label,
    schematic,
    antipodal,
    doubleCurve,
    portals: high,
    info: s,
    at(i, t, r, amount) {
      const a = flat(i, t, r);
      if (amount === 0) return a;
      if (!grow) return mix(a, end(i, t, r), smooth(amount));
      if (cylinderStage) {
        if (amount < 0.5) return grow(i, t, r, smooth(amount * 2));
        return cylinderStage(i, t, r, smooth(2 * amount - 1));
      }
      return grow(i, t, r, smooth(amount));
    }
  };
}

// The welded index shares paired boundary samples, including corner cycles.
// Keeping self-intersections distinct is essential on a Klein bottle.
export function sampleMesh(poly, steps = 18, rings = 16) {
  const info = classifyQuotient(poly),
    around = poly.sides * steps,
    samples = [[0, 0, 0]],
    indices = [];
  for (let k = 1; k <= rings; k++)
    for (let i = 0; i < around; i++) samples.push([Math.floor(i / steps), (i % steps) / steps, k / rings]);
  const id = (k, i) => (k === 0 ? 0 : 1 + (k - 1) * around + (i % around));
  for (let k = 1; k <= rings; k++)
    for (let i = 0; i < around; i++) {
      const a = id(k - 1, i),
        b = id(k, i),
        c = id(k, i + 1);
      indices.push(a, b, c);
      if (k > 1) indices.push(a, c, id(k - 1, i + 1));
    }
  const weld = samples.map((_, i) => i);
  for (let i = 0; i < around; i++) {
    const edge = Math.floor(i / steps),
      substep = i % steps,
      mate = info.partner[edge];
    if (substep === 0) {
      weld[id(rings, i)] = id(rings, Math.min(...info.cycles.find((c) => c.includes(edge))) * steps);
      continue;
    }
    if (mate !== null && mate < edge)
      weld[id(rings, i)] = id(
        rings,
        mate * steps + (poly.edges[edge].dir === poly.edges[mate].dir ? substep : steps - substep)
      );
  }
  return { samples, indices, welded: indices.map((v) => weld[v]) };
}
