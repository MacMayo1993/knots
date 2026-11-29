import { surfaceMesh, dot, cross, diff, unit } from '../atlas/projective-math.js';
export function plate() {
  const { points, indices } = surfaceMesh('boy', 12, 16);
  const eye = unit([0.75, 0.6, 1]),
    right = unit(cross([0, 1, 0], eye)),
    up = cross(eye, right);
  const proj = (p) => [dot(p, right), dot(p, up), dot(p, eye)],
    ps = points.map(proj);
  const range = (axis) => [Math.min(...ps.map((p) => p[axis])), Math.max(...ps.map((p) => p[axis]))];
  const [x0, x1] = range(0),
    [y0, y1] = range(1),
    s = Math.min(395 / (x1 - x0), 235 / (y1 - y0));
  const xy = (p) =>
    [(302 + (p[0] - (x1 + x0) / 2) * s).toFixed(1), (144 - (p[1] - (y1 + y0) / 2) * s).toFixed(1)].join(',');
  const faces = [];
  for (let i = 0; i < indices.length; i += 3) {
    const ids = indices.slice(i, i + 3),
      tri = ids.map((j) => ps[j]),
      a = unit(cross(diff(tri[1], tri[0]), diff(tri[2], tri[0])));
    const light = Math.abs(dot(a, unit([-0.3, 0.6, 1]))),
      tone = Math.round(25 + light * 85);
    faces.push([
      tri.reduce((n, p) => n + p[2], 0),
      '<polygon points="' +
        tri.map(xy).join(' ') +
        '" fill="rgb(' +
        Math.round(tone * 0.65) +
        ',' +
        (tone + 48) +
        ',' +
        (tone + 39) +
        ')" stroke="#b9e6cc" stroke-opacity=".46" stroke-width=".46"/>'
    ]);
  }
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="365" viewBox="0 0 600 365"><title>Boy’s surface, viewed along an oblique axis</title><defs><pattern id="g" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="#36505a" stroke-width=".5"/></pattern></defs><rect width="600" height="365" fill="#192d39"/><rect width="600" height="365" fill="url(#g)"/>' +
    faces
      .sort((a, b) => a[0] - b[0])
      .map((x) => x[1])
      .join('') +
    '</svg>\n'
  );
}
