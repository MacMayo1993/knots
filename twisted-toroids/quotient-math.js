// Boundary signs are relative to counterclockwise traversal, not screen axes.
export const sizes = [4, 6, 8];

export function polygon(edges) {
  return { sides: edges.length, edges: edges.map(({ label, dir }, id) => ({ id, label, dir })) };
}

export function fromWord(word) {
  return polygon(
    [...word].map((c) => ({
      label: c === '.' ? null : c.toLowerCase(),
      dir: c !== '.' && c !== c.toLowerCase() ? -1 : 1
    }))
  );
}

export function edgeGroups(poly) {
  if (!poly || !sizes.includes(poly.sides) || poly.edges?.length !== poly.sides)
    throw new RangeError('Choose a square, hexagon or octagon.');
  const groups = new Map();
  poly.edges.forEach(({ id, label, dir }, i) => {
    if (id !== i || ![1, -1].includes(dir)) throw new TypeError('Invalid edge or arrow.');
    if (label === null) return;
    if (typeof label !== 'string' || !label.length) throw new TypeError('Invalid seam label.');
    if (!groups.has(label)) groups.set(label, []);
    const group = groups.get(label);
    group.push(i);
    if (group.length > 2) throw new RangeError('A seam can join only two edges.');
  });
  return groups;
}

function partition(n) {
  const parent = Array.from({ length: n }, (_, i) => i);
  function find(i) {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  }
  return {
    find,
    join(a, b) {
      parent[find(a)] = find(b);
    }
  };
}

export function surfaceName(orientable, genus, crosscaps, B) {
  if (orientable && genus === 0) {
    if (B < 4) return ['Sphere', 'Disk', 'Cylinder', 'Pair of pants'][B];
    return 'Sphere with ' + B + ' boundaries';
  }
  if (!orientable && crosscaps === 1 && B === 1) return 'Möbius band';
  const base = orientable
    ? ['', 'Torus', 'Double torus'][genus] || 'Orientable genus ' + genus
    : ['', 'Projective plane', 'Klein bottle', 'Dyck’s surface'][crosscaps] ||
      'Non-orientable genus ' + crosscaps;
  return B ? base + ' with ' + B + (B === 1 ? ' boundary' : ' boundaries') : base;
}

export function classifyQuotient(poly) {
  const groups = edgeGroups(poly),
    n = poly.sides,
    vertices = partition(n);
  const partner = Array(n).fill(null),
    pending = [];
  let orientable = true,
    pairs = 0;
  for (const ids of groups.values()) {
    if (ids.length === 1) {
      pending.push(ids[0]);
      continue;
    }
    const [a, b] = ids,
      flips = poly.edges[a].dir === poly.edges[b].dir;
    partner[a] = b;
    partner[b] = a;
    pairs++;
    if (flips) orientable = false;
    vertices.join(a, flips ? b : (b + 1) % n);
    vertices.join((a + 1) % n, flips ? (b + 1) % n : b);
  }
  const vertexClasses = poly.edges.map((e) => vertices.find(e.id));
  const cycles = [...new Set(vertexClasses)].map((v) =>
    poly.edges.filter((e) => vertexClasses[e.id] === v).map((e) => e.id)
  );
  // The free-edge graph is two-regular, including loops and parallel edges.
  const incidence = new Map();
  const add = (v, e) => {
    if (!incidence.has(v)) incidence.set(v, []);
    incidence.get(v).push(e);
  };
  for (let i = 0; i < n; i++)
    if (partner[i] === null) {
      add(vertexClasses[i], i);
      add(vertexClasses[(i + 1) % n], i);
    }
  const visited = new Set(),
    boundaryCycles = [];
  for (let i = 0; i < n; i++)
    if (partner[i] === null && !visited.has(i)) {
      const loop = [];
      let edge = i,
        at = vertexClasses[i];
      while (!visited.has(edge)) {
        visited.add(edge);
        loop.push(edge);
        const a = vertexClasses[edge],
          b = vertexClasses[(edge + 1) % n];
        at = at === a ? b : a;
        edge = incidence.get(at).find((next) => !visited.has(next)) ?? i;
      }
      boundaryCycles.push(loop);
    }
  const V = cycles.length,
    E = n - pairs,
    F = 1,
    chi = V - E + F;
  const B = boundaryCycles.length,
    defect = 2 - B - chi;
  const genus = orientable ? defect / 2 : null,
    crosscaps = orientable ? 0 : defect;
  return {
    V,
    E,
    F,
    chi,
    B,
    orientable,
    genus,
    crosscaps,
    cycles,
    boundaryCycles,
    partner,
    pending,
    name: surfaceName(orientable, genus, crosscaps, B)
  };
}

export function corners(n) {
  // Edge zero is horizontal and travels to the right along the bottom.
  return Array.from({ length: n }, (_, i) => {
    const theta = -Math.PI / 2 - Math.PI / n + (2 * Math.PI * i) / n;
    return [Math.cos(theta), Math.sin(theta)];
  });
}
export function edgePoint(poly, edge, t) {
  const P = corners(poly.sides),
    a = P[edge],
    b = P[(edge + 1) % P.length];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}
function frame(n, i) {
  const P = corners(n),
    a = P[i],
    b = P[(i + 1) % n],
    dx = b[0] - a[0],
    dy = b[1] - a[1],
    len = Math.hypot(dx, dy);
  return [dx / len, dy / len];
}
export function transport(poly, edge, t, heading, chirality = 1) {
  if (
    !Number.isInteger(edge) ||
    !poly.edges[edge] ||
    !(t >= 0 && t <= 1) ||
    !Number.isFinite(heading) ||
    ![1, -1].includes(chirality)
  )
    throw new RangeError('Invalid crossing.');
  const pair = classifyQuotient(poly).partner[edge];
  if (pair === null) return null;
  const same = poly.edges[edge].dir === poly.edges[pair].dir;
  const [ax, ay] = frame(poly.sides, edge),
    [bx, by] = frame(poly.sides, pair);
  const x = Math.cos(heading),
    y = Math.sin(heading);
  const tangent = (same ? 1 : -1) * (x * ax + y * ay),
    normal = -(-x * ay + y * ax);
  const u = same ? t : 1 - t;
  return {
    edge: pair,
    t: u,
    point: edgePoint(poly, pair, u),
    chirality: same ? -chirality : chirality,
    heading: Math.atan2(tangent * by + normal * bx, tangent * bx - normal * by)
  };
}

// Continue a straight ray in the polygon chart. A ray hitting a corner is ambiguous.
export function traceRay(poly, point, heading) {
  const P = corners(poly.sides),
    vx = Math.cos(heading),
    vy = Math.sin(heading);
  let nearest = null;
  for (let i = 0; i < P.length; i++) {
    const a = P[i],
      b = P[(i + 1) % P.length],
      ex = b[0] - a[0],
      ey = b[1] - a[1],
      det = vx * ey - vy * ex;
    if (Math.abs(det) < 1e-10) continue;
    const dx = a[0] - point[0],
      dy = a[1] - point[1];
    const distance = (dx * ey - dy * ex) / det,
      t = (dx * vy - dy * vx) / det;
    if (distance > 1e-7 && t >= -1e-9 && t <= 1 + 1e-9 && (!nearest || distance < nearest.distance))
      nearest = { edge: i, t: Math.max(0, Math.min(1, t)), distance, corner: t < 1e-7 || t > 1 - 1e-7 };
  }
  return nearest;
}

function reverse(edges) {
  return edges
    .slice()
    .reverse()
    .map((e) => ({ ...e, dir: -e.dir }));
}
function after(edges, cut) {
  return edges.slice(cut + 1).concat(edges.slice(0, cut));
}

export function cutAndReglue(poly, start, end, mergeLabel) {
  const groups = edgeGroups(poly),
    n = poly.sides;
  if (![start, end].every((i) => Number.isInteger(i) && i >= 0 && i < n))
    throw new RangeError('Choose two corners.');
  const lo = Math.min(start, end),
    hi = Math.max(start, end);
  if (hi - lo < 2 || hi - lo === n - 1)
    throw new RangeError('The diagonal must join non-neighboring corners.');
  if (!mergeLabel || groups.get(mergeLabel)?.length !== 2)
    throw new RangeError('Choose a paired seam to merge.');
  const labels = [...'abcdefghijklmnopqrstuvwxyz'];
  let fresh = labels.find((c) => !groups.has(c));
  for (let i = 1; fresh === undefined; i++) if (!groups.has('s' + i)) fresh = 's' + i;
  const A = [...poly.edges.slice(lo, hi), { label: fresh, dir: 1 }];
  let B = [...poly.edges.slice(hi), ...poly.edges.slice(0, lo), { label: fresh, dir: -1 }];
  const a = A.findIndex((e) => e.label === mergeLabel),
    b = B.findIndex((e) => e.label === mergeLabel);
  if (a < 0 || b < 0) throw new RangeError('The merge seam must have one edge on each side of the diagonal.');
  if (A[a].dir === B[b].dir) B = reverse(B);
  return polygon(
    after(A, a).concat(
      after(
        B,
        B.findIndex((e) => e.label === mergeLabel)
      )
    )
  );
}

// Compare cyclic words up to base corner, traversal direction, seam names and arrow gauges.
export function canonicalWord(poly) {
  edgeGroups(poly);
  const words = [];
  for (const cycle of [poly.edges, reverse(poly.edges)])
    for (let shift = 0; shift < cycle.length; shift++) {
      const labels = new Map(),
        letters = [];
      for (let j = 0; j < cycle.length; j++) {
        const { label, dir } = cycle[(j + shift) % cycle.length];
        if (label === null) {
          letters.push('.');
          continue;
        }
        if (!labels.has(label)) labels.set(label, { code: String.fromCharCode(97 + labels.size), sign: dir });
        const { code, sign } = labels.get(label);
        letters.push(dir === sign ? code : code.toUpperCase());
      }
      words.push(letters.join(''));
    }
  return words.sort()[0];
}
