// Face-local right and up are seen from outside each face, in standard cube-net orientation.
export const faces = [
  { id: 'F', name: 'Front', normal: [0,0,1], right: [1,0,0], up: [0,1,0], color: 0x22c55e },
  { id: 'B', name: 'Back', normal: [0,0,-1], right: [-1,0,0], up: [0,1,0], color: 0x3b82f6 },
  { id: 'R', name: 'Right', normal: [1,0,0], right: [0,0,-1], up: [0,1,0], color: 0xef4444 },
  { id: 'L', name: 'Left', normal: [-1,0,0], right: [0,0,1], up: [0,1,0], color: 0xf97316 },
  { id: 'U', name: 'Up', normal: [0,1,0], right: [1,0,0], up: [0,0,-1], color: 0xf8fafc },
  { id: 'D', name: 'Down', normal: [0,-1,0], right: [1,0,0], up: [0,0,1], color: 0xfacc15 }
];

export const stickers = faces.flatMap(face => Array.from({ length: 9 }, (_, i) => {
  const col = i % 3 - 1, row = 1 - Math.floor(i / 3);
  const thirds = face.normal.map((n, j) => 3*n + 2*col*face.right[j] + 2*row*face.up[j]);
  const axis = face.normal.findIndex(Boolean), sign = face.normal[axis];
  const offset = [1,2].map(step => sign * thirds[(axis + step) % 3] / 3);
  const kind = ['center','edge','corner'][Number(col !== 0) + Number(row !== 0)];
  return { id: face.id + (i + 1), face, thirds, offset, kind };
}));
export const byId = new Map(stickers.map(s => [s.id, s]));
const byPosition = new Map(stickers.map(s => [s.thirds.join(','), s]));
export const antipode = sticker => byPosition.get(sticker.thirds.map(x => -x).join(','));

// Times 0, π/6, 2π/3, 5π/6, 4π/3, 3π/2 on the original curve.
const visitFaces = ['R', 'B', 'F', 'D', 'U', 'L'];
export function routeFor(sticker) {
  return visitFaces.map(id => stickers.find(s => s.face.id === id &&
    s.offset[0] === sticker.offset[0] && s.offset[1] === sticker.offset[1]));
}

const radialTarget = Math.sqrt(2 / 3);
export const majorRadius = minor => radialTarget - minor / Math.SQRT2;
export function torusPoint(phi, alpha, minor) {
  const radius = majorRadius(minor) + minor * Math.cos(alpha);
  const u = radius * Math.cos(phi) / Math.sqrt(6);
  const v = radius * Math.sin(phi) / Math.SQRT2;
  const w = radialTarget * Math.sin(alpha) / Math.sqrt(3);
  return [2*u + w, -u + v + w, -u - v + w];
}
export const trefoilPoint = (t, minor) => torusPoint(2*t, Math.PI / 4 - 3*t, minor);

// On each cube face this fixes the perimeter and slides the center to the offset.
// The four triangles from the center to the sides map bijectively onto the new fan.
// Scaling the offset continuously from zero gives an ambient isotopy on all shells.
export function warpPoint(point, offset) {
  if (offset[0] === 0 && offset[1] === 0) return point;
  const abs = point.map(Math.abs);
  const axis = abs.indexOf(Math.max(...abs));
  const j = (axis + 1) % 3, k = (axis + 2) % 3;
  const gap = Math.sign(point[axis]) * (abs[axis] - Math.max(abs[j], abs[k]));
  const result = point.slice();
  result[j] += gap * offset[0];
  result[k] += gap * offset[1];
  return result;
}
