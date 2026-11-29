// Sample a signed distance field on a cubic grid, mesh its zero set with
// surface nets, and count the topology of exactly the solid that is drawn.
//
// Surface nets puts one vertex in every grid cell the surface crosses and one
// quad across every grid edge with a sign change. Its quads are the boundary of
// the union of closed unit cubes centred on the inside samples, so the Betti
// numbers of that cube union describe the rendered surface.

export function makeGrid(n = 72, half = 1.45) {
  return { n, half, step: (2 * half) / (n - 1) };
}

// Index (i, j, k) ↦ (i n + j) n + k, with z innermost so that a field can reuse
// work that depends only on (x, y) along each column. The field may grow at
// most `lipschitz` times as fast as distance. Blocks of the grid whose centre
// is that far from the surface, plus one grid step, get the centre's value:
// their signs are right and no cell the surface crosses touches them.
export function sampleField(field, grid, out = new Float32Array(grid.n ** 3), lipschitz = 2) {
  const { n, half, step } = grid,
    size = 4,
    blocks = Math.ceil(n / size),
    far = new Float32Array(blocks ** 3),
    reach = lipschitz * (Math.sqrt(3) * ((size - 1) / 2) + 1) * step;
  for (let a = 0, q = 0; a < blocks; a++)
    for (let b = 0; b < blocks; b++)
      for (let c = 0; c < blocks; c++, q++) {
        const centre = (i) => -half + Math.min(i * size + (size - 1) / 2, n - 1) * step,
          v = field(centre(a), centre(b), centre(c));
        far[q] = Math.abs(v) > reach ? v : NaN;
      }
  let p = 0;
  for (let i = 0; i < n; i++) {
    const x = -half + i * step,
      a = ((i / size) | 0) * blocks;
    for (let j = 0; j < n; j++) {
      const y = -half + j * step,
        b = (a + ((j / size) | 0)) * blocks;
      for (let k = 0; k < n; k++) {
        const v = far[b + ((k / size) | 0)];
        out[p++] = v === v ? v : field(x, y, -half + k * step);
      }
    }
  }
  return out;
}

const cellCorners = [
  [0, 0, 0],
  [1, 0, 0],
  [0, 1, 0],
  [1, 1, 0],
  [0, 0, 1],
  [1, 0, 1],
  [0, 1, 1],
  [1, 1, 1]
];
const cellEdges = [
  [0, 1],
  [2, 3],
  [4, 5],
  [6, 7],
  [0, 2],
  [1, 3],
  [4, 6],
  [5, 7],
  [0, 4],
  [1, 5],
  [2, 6],
  [3, 7]
];

export function surfaceNets(values, grid) {
  const { n, half, step } = grid,
    m = n - 1,
    nn = n * n,
    corner = cellCorners.map(([a, b, c]) => a * nn + b * n + c),
    cellIndex = new Int32Array(m * m * m).fill(-1),
    v = new Float64Array(8);
  let positions = new Float32Array(3 * 4096),
    count = 0;
  for (let i = 0; i < m; i++)
    for (let j = 0; j < m; j++) {
      const row = i * nn + j * n;
      for (let k = 0; k < m; k++) {
        const base = row + k;
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          v[c] = values[base + corner[c]];
          if (v[c] < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;
        let x = 0,
          y = 0,
          z = 0,
          crossings = 0;
        for (let e = 0; e < 12; e++) {
          const a = cellEdges[e][0],
            b = cellEdges[e][1];
          if (((mask >> a) & 1) === ((mask >> b) & 1)) continue;
          const t = v[a] / (v[a] - v[b]),
            A = cellCorners[a],
            B = cellCorners[b];
          x += A[0] + (B[0] - A[0]) * t;
          y += A[1] + (B[1] - A[1]) * t;
          z += A[2] + (B[2] - A[2]) * t;
          crossings++;
        }
        if (3 * count + 3 > positions.length) {
          const grown = new Float32Array(2 * positions.length);
          grown.set(positions);
          positions = grown;
        }
        cellIndex[(i * m + j) * m + k] = count;
        positions[3 * count] = -half + (i + x / crossings) * step;
        positions[3 * count + 1] = -half + (j + y / crossings) * step;
        positions[3 * count + 2] = -half + (k + z / crossings) * step;
        count++;
      }
    }
  let indices = new Uint32Array(6 * 4096),
    used = 0;
  const cell = (i, j, k) => cellIndex[(i * m + j) * m + k];
  function quad(a, b, c, d, outward) {
    if (used + 6 > indices.length) {
      const grown = new Uint32Array(2 * indices.length);
      grown.set(indices);
      indices = grown;
    }
    if (outward) indices.set([a, b, c, a, c, d], used);
    else indices.set([a, c, b, a, d, c], used);
    used += 6;
  }
  // Each sign change on a grid edge is crossed by the quad of its four cells,
  // listed counterclockwise about the edge's positive axis.
  for (let i = 1; i < m; i++)
    for (let j = 1; j < m; j++)
      for (let k = 1; k < m; k++) {
        const p = i * nn + j * n + k,
          inside = values[p] < 0;
        if (inside !== values[p + nn] < 0)
          quad(cell(i, j - 1, k - 1), cell(i, j, k - 1), cell(i, j, k), cell(i, j - 1, k), inside);
        if (inside !== values[p + n] < 0)
          quad(cell(i - 1, j, k - 1), cell(i - 1, j, k), cell(i, j, k), cell(i, j, k - 1), inside);
        if (inside !== values[p + 1] < 0)
          quad(cell(i - 1, j - 1, k), cell(i, j - 1, k), cell(i, j, k), cell(i - 1, j, k), inside);
      }
  return { positions: positions.slice(0, 3 * count), indices: indices.slice(0, used) };
}

// Flood fill: count components of the flagged sites, which must avoid the
// grid boundary. With `diagonal`, sites touching at an edge or corner join.
function components(flag, n, diagonal) {
  const nn = n * n,
    seen = new Uint8Array(flag.length),
    stack = new Int32Array(flag.length),
    offsets = [];
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++)
      for (let c = -1; c <= 1; c++) {
        const steps = Math.abs(a) + Math.abs(b) + Math.abs(c);
        if (steps && (diagonal || steps === 1)) offsets.push(a * nn + b * n + c);
      }
  const delta = Int32Array.from(offsets);
  let count = 0;
  for (let s = 0; s < flag.length; s++) {
    if (!flag[s] || seen[s]) continue;
    count++;
    let top = 0;
    stack[top++] = s;
    seen[s] = 1;
    while (top) {
      const p = stack[--top];
      for (let d = 0; d < delta.length; d++) {
        const q = p + delta[d];
        if (flag[q] && !seen[q]) {
          seen[q] = 1;
          stack[top++] = q;
        }
      }
    }
  }
  return count;
}

// Betti numbers of the union of closed cubes centred on the inside samples:
// pieces b0, tunnels b1 (handles) and hollows b2. The Euler characteristic is
// counted cell by cell in the dual cubical complex. Samples on the grid
// boundary count as outside, and the outside is filled from the boundary.
export function topology(values, grid) {
  const { n } = grid,
    nn = n * n,
    inside = new Uint8Array(values.length);
  let cubes = 0;
  for (let i = 1; i < n - 1; i++)
    for (let j = 1; j < n - 1; j++)
      for (let k = 1, p = i * nn + j * n + 1; k < n - 1; k++, p++)
        if (values[p] < 0) {
          inside[p] = 1;
          cubes++;
        }
  // Dual squares cross grid edges, dual edges cross grid squares and dual
  // vertices sit in grid cells; each is present when it touches an inside site.
  let faces = 0,
    edges = 0,
    vertices = 0;
  for (let i = 0; i < n - 1; i++)
    for (let j = 0; j < n - 1; j++)
      for (let k = 0, p = i * nn + j * n; k < n - 1; k++, p++) {
        const a = inside[p],
          x = inside[p + nn],
          y = inside[p + n],
          z = inside[p + 1],
          xy = inside[p + nn + n],
          xz = inside[p + nn + 1],
          yz = inside[p + n + 1],
          xyz = inside[p + nn + n + 1];
        faces += (a | x) + (a | y) + (a | z);
        edges += (a | y | z | yz) + (a | x | z | xz) + (a | x | y | xy);
        vertices += a | x | y | z | xy | xz | yz | xyz;
      }
  // Boundary sites are outside, so the grid edges, squares and cells that
  // stick out of the far faces carry no inside site and are rightly skipped.
  const euler = vertices - edges + faces - cubes,
    pieces = components(inside, n, true);
  // The outside: fill from the boundary through face neighbours, then count
  // the outside sites the fill missed, one component at a time.
  const outside = new Uint8Array(values.length),
    stack = new Int32Array(values.length);
  let top = 0;
  for (let p = 0; p < values.length; p++) {
    const i = (p / nn) | 0,
      j = ((p / n) | 0) % n,
      k = p % n;
    if (i === 0 || j === 0 || k === 0 || i === n - 1 || j === n - 1 || k === n - 1) {
      outside[p] = 1;
      stack[top++] = p;
    }
  }
  const step = [nn, -nn, n, -n, 1, -1];
  while (top) {
    const p = stack[--top];
    for (let d = 0; d < 6; d++) {
      const q = p + step[d];
      if (q >= 0 && q < values.length && !outside[q] && !inside[q]) {
        outside[q] = 1;
        stack[top++] = q;
      }
    }
  }
  for (let p = 0; p < values.length; p++) outside[p] = outside[p] || inside[p] ? 0 : 1;
  const hollows = components(outside, n, false);
  return { pieces, holes: pieces + hollows - euler, hollows, euler };
}
