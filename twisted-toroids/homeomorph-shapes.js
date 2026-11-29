// Shapes as signed distance fields (negative inside). Each shape is a family
// `at(λ)`: λ = 1 is the object and λ = 0 is the standard model of its genus —
// ball, donut, double donut or triple donut. The stages of each family are
// ordered so the solid never tears, glues or traps a bubble; the tests count
// pieces, tunnels and hollows at every sampled stage.

const tau = 2 * Math.PI;
const clamp = (t) => Math.min(1, Math.max(0, t));
const ease = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
// Eased progress of λ through the stage [a, b].
const stage = (l, a, b) => ease(clamp((l - a) / (b - a)));
const len2 = (a, b) => Math.sqrt(a * a + b * b);
const len3 = (a, b, c) => Math.sqrt(a * a + b * b + c * c);

function smin(a, b, k) {
  if (k <= 1e-9) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
// Rounded rectangle of half-sizes (a, b) and corner radius r in a 2D profile.
function roundRect(px, py, a, b, r) {
  const qx = Math.abs(px) - a + r,
    qy = Math.abs(py) - b + r;
  return Math.min(Math.max(qx, qy), 0) + len2(Math.max(qx, 0), Math.max(qy, 0)) - r;
}
const roundBox = (x, y, z, b, r) => {
  const qx = Math.abs(x) - b + r,
    qy = Math.abs(y) - b + r,
    qz = Math.abs(z) - b + r;
  return len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
};
// Vertical rounded cylinder: radius ra, half-height h, edge radius rb.
function cylinderY(x, y, z, ra, rb, h) {
  const dx = len2(x, z) - ra + rb,
    dy = Math.abs(y) - h + rb;
  return Math.min(Math.max(dx, dy), 0) + len2(Math.max(dx, 0), Math.max(dy, 0)) - rb;
}
// Extrude a planar distance d to half-thickness t with edge radius r.
function slab(d, z, t, r) {
  const dx = d + r,
    dz = Math.abs(z) - t + r;
  return Math.min(Math.max(dx, dz), 0) + len2(Math.max(dx, 0), Math.max(dz, 0)) - r;
}
// The hollow of a cup: radius rc, open upwards, floor at height yb.
function cavity(x, y, z, rc, yb, ri) {
  const dx = len2(x, z) - rc + ri,
    dy = yb + ri - y;
  return Math.min(Math.max(dx, dy), 0) + len2(Math.max(dx, 0), Math.max(dy, 0)) - ri;
}
const torusZ = (x, y, z, R, r) => len2(len2(x, y) - R, z) - r;
// Arc of the circle of radius R about the z axis, within `half` of angle phi.
function arcZ(x, y, z, R, r, phi, half) {
  if (half >= Math.PI - 1e-9) return torusZ(x, y, z, R, r);
  let a = Math.atan2(y, x) - phi;
  a -= tau * Math.round(a / tau);
  if (Math.abs(a) <= half) return torusZ(x, y, z, R, r);
  const e = phi + (a < 0 ? -half : half);
  return len3(x - R * Math.cos(e), y - R * Math.sin(e), z) - r;
}
function segment(x, y, z, a, b) {
  const px = x - a[0],
    py = y - a[1],
    pz = z - (a[2] || 0),
    bx = b[0] - a[0],
    by = b[1] - a[1],
    bz = (b[2] || 0) - (a[2] || 0),
    t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1));
  return len3(px - bx * t, py - by * t, pz - bz * t);
}
// Distance in the plane z = 0 to a polyline.
function polyline(x, y, points, closed) {
  let d = Infinity;
  const count = closed ? points.length : points.length - 1;
  for (let i = 0; i < count; i++)
    d = Math.min(d, segment(x, y, 0, points[i], points[(i + 1) % points.length]));
  return d;
}
// Closed Catmull–Rom curve through the points, resampled at `count` points.
function closedSpline(points, count) {
  const n = points.length;
  return Array.from({ length: count }, (_, s) => {
    const u = (s * n) / count,
      i = Math.floor(u),
      t = u - i;
    const [p0, p1, p2, p3] = [-1, 0, 1, 2].map((o) => points[(i + o + n) % n]);
    return [0, 1].map(
      (c) =>
        0.5 *
        (2 * p1[c] +
          (p2[c] - p0[c]) * t +
          (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t +
          (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t * t * t)
    );
  });
}
// A planar graph thickened into a tube: z only enters through the radius, so
// the planar distance is cached along each sampling column.
function planarTube(distance, r) {
  let lx = NaN,
    ly = NaN,
    d = 0;
  return (x, y, z) => {
    if (x !== lx || y !== ly) {
      lx = x;
      ly = y;
      d = distance(x, y);
    }
    return len2(d, z) - r;
  };
}

// ── Standard models ──────────────────────────────────────────────────────────
const ball = (x, y, z) => len3(x, y, z) - 0.8;
const donut = (x, y, z) => torusZ(x, y, z, 0.55, 0.3);
const ringPair = (R, r, k) => (x, y, z) => smin(torusZ(x + 0.6, y, z, R, r), torusZ(x - 0.6, y, z, R, r), k);
const doubleDonut = ringPair(0.45, 0.24, 0.12);
// Genus three: a loop around three holes at 30°, 150° and 270°, split by a
// Y whose arms leave the centre at 90°, 210° and 330°.
const loopSamples = 48;
const tripleLoop = Array.from({ length: loopSamples }, (_, k) => {
  const a = Math.PI / 2 - (tau * k) / loopSamples;
  return [Math.cos(a), Math.sin(a)];
});
const pretzelLoop = closedSpline(
  [
    [0, 0.42],
    [0.13, 0.6],
    [0.45, 0.8],
    [0.82, 0.68],
    [1.02, 0.25],
    [0.92, -0.38],
    [0.56, -0.82],
    [0, -0.96],
    [-0.56, -0.82],
    [-0.92, -0.38],
    [-1.02, 0.25],
    [-0.82, 0.68],
    [-0.45, 0.8],
    [-0.13, 0.6]
  ],
  loopSamples
);
function pointOn(loop, u) {
  const i = Math.floor(u) % loop.length,
    t = u - Math.floor(u),
    a = loop[i],
    b = loop[(i + 1) % loop.length];
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
}
function tripleGraph(l) {
  const loop = tripleLoop.map((p, k) => [lerp(p[0], pretzelLoop[k][0], l), lerp(p[1], pretzelLoop[k][1], l)]);
  const centre = [0, lerp(0, -0.14, l)],
    side = lerp(loopSamples / 3, 0.41 * loopSamples, l);
  const arms = [pointOn(loop, 0), pointOn(loop, side), pointOn(loop, loopSamples - side)];
  return {
    distance: (x, y) => Math.min(polyline(x, y, loop, true), ...arms.map((p) => segment(x, y, 0, centre, p))),
    radius: lerp(0.22, 0.12, l)
  };
}
function threeHoles(l) {
  const graph = tripleGraph(l);
  return planarTube(graph.distance, graph.radius);
}

// A cup with a handle arc around each hole centre; `side` points from the
// body to the hole. Stages: grow the body and
// thin the rings (the rings stay whole inside the body), trim each ring back
// to the cup wall, then sink the hollow from the rim.
function cupWithHandles({ holes, centre, body, handle, wall }) {
  return (l) => {
    const p = stage(l, 0, 0.4),
      q = stage(l, 0.4, 0.6),
      s = stage(l, 0.6, 1);
    const cx = lerp(centre[0], centre[1], p),
      ra = lerp(body[0], body[1], p),
      h = lerp(body[0], body[2], p),
      rb = lerp(body[0], 0.07, p),
      rt = lerp(handle.r[0], handle.r[1], p),
      k = lerp(handle.k, 0.05, p);
    const floor = lerp(h + 0.05, 0.15 - body[2], s),
      rc = body[1] - wall;
    return (x, y, z) => {
      let d = cylinderY(x - cx, y, z, ra, rb, h);
      for (const hole of holes) {
        // Each handle ends in the middle of the finished cup wall.
        const reach = Math.abs(centre[1] + body[1] * hole.side - hole.x) + wall / 2,
          half = lerp(Math.PI, Math.acos(-reach / handle.R), q);
        d = smin(d, arcZ(x - hole.x, y, z, handle.R, rt, hole.side > 0 ? 0 : Math.PI, half), k);
      }
      if (s > 0) d = Math.max(d, -cavity(x - cx, y, z, rc, floor, 0.08));
      return d;
    };
  };
}

export const shapes = [
  { id: 'ball', model: true, name: 'Ball', genus: 0, color: '#e2584a', at: () => ball },
  {
    id: 'cube',
    name: 'Sugar cube',
    genus: 0,
    color: '#e9e4d6',
    at: (l) => {
      const u = ease(l),
        b = lerp(0.8, 0.66, u),
        r = lerp(0.8, 0.08, u);
      return (x, y, z) => roundBox(x, y, z, b, r);
    }
  },
  {
    id: 'bowl',
    name: 'Cereal bowl',
    genus: 0,
    color: '#e7a33e',
    at: (l) => {
      // Flatten a rim and a foot onto the ball, then press a dent into the rim.
      const p = stage(l, 0, 0.5),
        s = stage(l, 0.5, 1),
        ro = lerp(0.8, 0.95, p),
        cy = lerp(0, 0.3, p),
        rim = lerp(cy + ro + 0.1, 0.3, p),
        foot = lerp(-1.5, -0.6, p),
        dent = 0.8 * s;
      return (x, y, z) => {
        const d = Math.max(len3(x, y - cy, z) - ro, y - rim, foot - y);
        return s > 0 ? Math.max(d, dent - len3(x, y - rim, z)) : d;
      };
    }
  },
  {
    id: 'glass',
    name: 'Drinking glass',
    genus: 0,
    color: '#7fc8e0',
    at: (l) => {
      const p = stage(l, 0, 0.5),
        s = stage(l, 0.5, 1),
        ra = lerp(0.8, 0.5, p),
        rb = lerp(0.8, 0.07, p),
        h = lerp(0.8, 0.78, p),
        floor = lerp(h + 0.05, 0.14 - 0.78, s);
      return (x, y, z) => {
        const d = cylinderY(x, y, z, ra, rb, h);
        return s > 0 ? Math.max(d, -cavity(x, y, z, 0.4, floor, 0.08)) : d;
      };
    }
  },
  { id: 'donut', model: true, name: 'Donut', genus: 1, color: '#d79a5c', frosting: true, at: () => donut },
  {
    id: 'mug',
    name: 'Coffee mug',
    genus: 1,
    color: '#2f6fb7',
    at: cupWithHandles({
      holes: [{ x: 0, side: 1 }],
      centre: [-0.55, -0.75],
      body: [0.3, 0.6, 0.65],
      handle: { R: 0.55, r: [0.3, 0.09], k: 0 },
      wall: 0.11
    })
  },
  {
    id: 'straw',
    name: 'Drinking straw',
    genus: 1,
    color: '#ec6a8c',
    at: (l) => {
      // Revolve a rounded rectangle about the z axis and stretch it.
      const u = ease(l),
        R = lerp(0.55, 0.2, u),
        a = lerp(0.3, 0.06, u),
        b = lerp(0.3, 1.25, u),
        r = lerp(0.3, 0.05, u);
      return (x, y, z) => roundRect(len2(x, y) - R, z, a, b, r);
    }
  },
  {
    id: 'ring',
    name: 'Gold ring',
    genus: 1,
    color: '#e3b23c',
    at: (l) => {
      const u = ease(l),
        R = lerp(0.55, 0.62, u),
        a = lerp(0.3, 0.09, u),
        b = lerp(0.3, 0.24, u),
        r = lerp(0.3, 0.08, u);
      return (x, y, z) => roundRect(len2(x, y) - R, z, a, b, r);
    }
  },
  {
    id: 'double',
    model: true,
    name: 'Double donut',
    genus: 2,
    color: '#d79a5c',
    frosting: true,
    at: () => doubleDonut
  },
  {
    id: 'trophy',
    name: 'Two-handled mug',
    genus: 2,
    color: '#7d5cc6',
    at: cupWithHandles({
      holes: [
        { x: -0.6, side: -1 },
        { x: 0.6, side: 1 }
      ],
      centre: [0, 0],
      body: [0.24, 0.45, 0.62],
      handle: { R: 0.45, r: [0.24, 0.085], k: 0.12 },
      wall: 0.1
    })
  },
  {
    id: 'glasses',
    name: 'Eyeglasses',
    genus: 2,
    color: '#d0463d',
    at: (l) => {
      // Thin the rims about a straight bridge, then lift and arch the bridge
      // and unfold the arms.
      const p = stage(l, 0, 0.5),
        s = stage(l, 0.5, 1),
        R = lerp(0.45, 0.42, p),
        r = lerp(0.24, 0.07, p),
        k = lerp(0.12, 0.03, p),
        a = lerp(0, 0.35, s),
        inner = [0.6 - R * Math.cos(a), R * Math.sin(a)],
        top = [0, lerp(0, inner[1] + 0.08, s)],
        out = 0.6 + R,
        arm = lerp(0, 1.1, s),
        hook = lerp(0, 0.28, s);
      return (x, y, z) => {
        const ax = Math.abs(x);
        let d = torusZ(ax - 0.6, y, z, R, r);
        d = smin(d, segment(ax, y, z, inner, top) - r, k);
        const bend = [out, 0.12, -arm];
        const temple = Math.min(
          segment(ax, y, z, [out, 0.12, 0], bend),
          segment(ax, y, z, bend, [out, 0.12 - hook, -arm - 0.55 * hook])
        );
        return smin(d, temple - 0.065, 0.04);
      };
    }
  },
  {
    id: 'scissors',
    name: 'Scissors',
    genus: 2,
    color: '#e48a2a',
    at: (l) => {
      // Thin the finger rings about a straight joint, then slide the joint up
      // to the pivot and draw out the crossed blades.
      const p = stage(l, 0, 0.5),
        s = stage(l, 0.5, 0.75),
        e = stage(l, 0.75, 1),
        R = lerp(0.45, 0.36, p),
        r = lerp(0.24, 0.09, p),
        k = lerp(0.12, 0.03, p),
        a = lerp(0, 0.95, s),
        grip = [0.6 - R * Math.cos(a), R * Math.sin(a)],
        pivot = [0, lerp(0, 0.62, s)],
        reach = lerp(0, 1.6, e),
        tip = [pivot[0] - (grip[0] - pivot[0]) * reach, pivot[1] - (grip[1] - pivot[1]) * reach];
      // The far blade runs from the near ring through the pivot.
      const blades = (x, y, z) => {
        const zz = z * 1.7;
        return Math.min(
          segment(x, y, zz, [-grip[0], grip[1]], [-tip[0], tip[1]]),
          segment(x, y, zz, grip, tip)
        );
      };
      return (x, y, z) => smin(torusZ(Math.abs(x) - 0.6, y, z, R, r), blades(x, y, z) - r, k);
    }
  },
  {
    id: 'triple',
    model: true,
    name: 'Triple donut',
    genus: 3,
    color: '#d79a5c',
    frosting: true,
    at: () => threeHoles(0)
  },
  { id: 'pretzel', name: 'Pretzel', genus: 3, color: '#a35d27', at: threeHoles },
  {
    id: 'spinner',
    name: 'Fidget spinner',
    genus: 3,
    color: '#35b3a5',
    at: (l) => {
      // Both models are slabs over a planar outline with the same three holes
      // (a round tube is a slab as thick as it is wide). First fill the
      // outline out to a disk with three round holes, which contains the
      // donut's outline, then carve the disk down to the spinner's lobes.
      const p = stage(l, 0, 0.5),
        s = stage(l, 0.5, 1),
        graph = tripleGraph(0),
        t = lerp(lerp(0.22, 0.16, p), 0.13, s),
        r = lerp(lerp(0.22, 0.1, p), 0.06, s),
        holes = [Math.PI / 6, (5 * Math.PI) / 6, -Math.PI / 2].map((a) => [
          0.6 * Math.cos(a),
          0.6 * Math.sin(a)
        ]);
      let lx = NaN,
        ly = NaN,
        d = 0;
      return (x, y, z) => {
        if (x !== lx || y !== ly) {
          lx = x;
          ly = y;
          let disk = len2(x, y) - 1.22,
            plate = len2(x, y) - 0.36;
          for (const [hx, hy] of holes) plate = smin(plate, len2(x - hx, y - hy) - 0.36, 0.2);
          for (const [hx, hy] of holes) {
            const hole = 0.17 - len2(x - hx, y - hy);
            disk = Math.max(disk, hole);
            plate = Math.max(plate, hole);
          }
          d = s > 0 ? lerp(disk, plate, s) : lerp(graph.distance(x, y) - 0.22, disk, p);
        }
        return slab(d, z, t, r);
      };
    }
  }
];
export const byId = Object.fromEntries(shapes.map((s) => [s.id, s]));
export const genusName = ['No holes', 'One hole', 'Two holes', 'Three holes'];

// A morph runs in three stages: A relaxes into its standard model, that model
// cross-fades into B's, and B grows out of it. A standard model has no relax
// stage. For shapes of one genus the two models agree and the cross-fade is
// only a pause, so nothing tears; for different genera the cross-fade is where
// the tear (or glue) has to happen. Returns the stage boundaries in [0, 1].
export function plan(a, b) {
  const legA = a.model || a === b ? 0 : 1,
    legB = b.model || a === b ? 0 : 1,
    fade = a.genus === b.genus ? 0.18 : 0.45,
    total = legA + fade + legB;
  return [legA / total, (legA + fade) / total];
}
export function morph(a, b, s) {
  if (a === b) return a.at(1);
  const [p, q] = plan(a, b);
  if (s < p) return a.at(1 - ease(s / p));
  if (s > q) return b.at(ease((s - q) / (1 - q)));
  const w = ease((s - p) / (q - p)),
    fa = a.at(0),
    fb = b.at(0);
  if (w === 0) return fa;
  return (x, y, z) => fa(x, y, z) * (1 - w) + fb(x, y, z) * w;
}

export const models = ['Ball', 'Donut', 'Double donut', 'Triple donut'];
// How each shape relaxes into its standard model, and how it grows back out.
export const recipes = {
  cube: ['Round off the corners.', 'Square up the corners.'],
  bowl: ['Fill in the bowl and round off the rim.', 'Flatten a rim and a foot, then press the bowl in.'],
  glass: ['Fill in the glass and round it off.', 'Stretch it into a cylinder and hollow it from the top.'],
  mug: [
    'Fill in the cup, push the handle’s ends through the wall until they meet, and melt the body into the ring.',
    'Swell one side of the ring into a cup, pull the handle’s ends back to the wall, and hollow out the cup.'
  ],
  straw: ['Squash it short and fat.', 'Thin the wall and pull it long.'],
  ring: ['Fatten the band.', 'Flatten it into a band.'],
  trophy: [
    'Fill in the cup, push both handles through the wall into rings, and melt the body into them.',
    'Swell the middle into a cup, pull both handles back to its wall, and hollow it out.'
  ],
  glasses: [
    'Fold in the arms, lower the bridge, and fatten the rims.',
    'Thin the rims, arch the bridge, and unfold the arms.'
  ],
  scissors: [
    'Pull in the blades, slide the joint down between the rings, and fatten them.',
    'Thin the rings, slide the joint up into a pivot, and draw out the blades.'
  ],
  pretzel: [
    'Round out the loops and fatten the dough.',
    'Twist the loops into a pretzel and thin the dough.'
  ],
  spinner: [
    'Fill the spinner out to a disk around its holes, then slim it into tubes.',
    'Fill the tubes out to a disk, then carve the three lobes.'
  ]
};
