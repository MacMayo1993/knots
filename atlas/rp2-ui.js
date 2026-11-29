import {
  PI,
  TAU,
  clamp,
  dot,
  scale,
  add,
  unit,
  cross,
  antipode,
  disk,
  undisk,
  bandAndCap,
  beltLatitude,
  spherical,
  diameter,
  endpoint,
  closePath,
  contraction
} from './projective-math.js';
import { diagram, pointer, sample, strokes, teal, ink, rust, grid, gray, gold } from './drawing.js';
import { mountImmersion } from './immersion.js';
const lab = document.getElementById('lab');
const lenses = [
  ['line', 'Lines through the origin', 'One unoriented line in ℝ³.'],
  ['sphere', 'Antipodal sphere', 'The fiber over a line consists of x and −x.'],
  ['disk', 'Antipodal disk', 'Antipodal rim points represent the same point.'],
  ['band', 'Möbius band and cap', 'The belt has one boundary circle, sealed by the disk.']
];
lab.innerHTML =
  '<h2 class="work-title">Four lenses, one space</h2><div class="toolbar"><button id="move" aria-pressed="true">Move point</button><button id="draw" aria-pressed="false">Draw a loop</button><label>Longitude <input id="lon" type="range" min="-180" max="180" value="36"></label><label>Latitude <input id="lat" type="range" min="-90" max="90" value="24"></label></div><p id="how" class="annotation"></p><div class="views">' +
  lenses
    .map(
      ([id, title, desc]) =>
        '<figure class="view"><figcaption>' +
        title +
        '<small>' +
        desc +
        '</small></figcaption><canvas id="' +
        id +
        '" aria-label="' +
        title +
        '"></canvas></figure>'
    )
    .join('') +
  '</div><section class="controls"><h3>Lift a loop</h3><div class="btns"><button id="single">One diameter</button><button id="double">Twice around</button><button id="closeLoop">Close drawn loop</button><button id="relax" class="primary">Relax loop</button><button id="clear">Clear</button></div><p><label>Trace the loop <input id="trace" type="range" min="0" max="100" value="100"></label> <label>Contraction <input id="amount" type="range" min="0" max="100" value="0"></label></p><output id="lift"></output><p id="feedback" role="status"></p></section><div class="model-head"><h3>In three dimensions</h3><div class="model-options"><label>Model <select id="model"><option value="crosscap">Pinched cross-cap</option><option value="boy">Boy’s surface</option></select></label><label><input id="intersections" type="checkbox" checked> Self-intersections</label></div></div><div class="model-pane" id="immersion" tabindex="0" aria-label="Rotate the model by dragging or using the arrow keys"><canvas aria-label="Translucent projective plane"></canvas></div><p id="modelText" class="annotation"></p><section class="read"><h3>Why the four descriptions agree</h3><p>A line through the origin meets the unit sphere in two antipodal points. Every pair has a representative in the northern hemisphere. Interior representatives are unique, and each equatorial representative has its antipode on the rim. Flattening this hemisphere gives the disk model.</p><p>An equatorial belt descends to a strip with its ends glued in opposite directions, a Möbius band. The two remaining polar caps are exchanged by the antipodal map and descend to one disk attached along the band’s boundary circle.</p><p>A loop lifts from x to x or to −x. The sphere is simply connected, so a closed lift contracts. Two traversals of the nontrivial class close the lift, giving π₁(ℝP²) ≅ ℤ/2ℤ.</p><p>The nontrivial loop reverses local orientation. A closed surface smoothly embedded in ℝ³ has an outward normal and is orientable, so ℝP² cannot embed there. Boy’s surface realizes it by allowing distinct sheets to cross.</p></section><p class="sources">Further reading · <a href="https://pi.math.cornell.edu/~hatcher/AT/ATpage.html">Hatcher, Algebraic Topology, §§0 and 1.3</a> · <a href="https://mathworld.wolfram.com/BoySurface.html">Boy surface parametrization</a></p>';
const el = (id) => document.getElementById(id);
const eye = unit([1.2, -1.8, 1]),
  right = unit(cross([0, 0, 1], eye)),
  up = cross(eye, right);
const project = (p) => [dot(p, right), dot(p, up)];
function unproject(x, y) {
  const r = Math.hypot(x, y);
  if (r > 1) {
    x /= r;
    y /= r;
  }
  return unit(add(add(scale(right, x), scale(up, y)), scale(eye, Math.sqrt(Math.max(0, 1 - x * x - y * y)))));
}
const beltXY = (p) => [-1.65 + 1.72 * p[0], 0.51 * p[1]],
  capXY = (p) => [0.94 + 0.53 * p[0], 0.53 * p[1]];
let point = spherical(0.65, 0.42),
  path = [],
  shown = path,
  relaxMap = null,
  mode = 'move',
  animation = 0,
  drawing = false,
  sign = 1,
  drawSource = null;
const immerse = mountImmersion(el('immersion'));
function stop() {
  cancelAnimationFrame(animation);
  animation = 0;
}
function usePath(points) {
  stop();
  path = points;
  shown = path;
  relaxMap = null;
  el('amount').value = 0;
  el('trace').value = 100;
  if (path.length) point = path.at(-1);
}
function hand() {
  if (path.length && Number(el('trace').value) === 100 && endpoint(shown) !== 'open')
    return endpoint(shown) === 'odd' ? -1 : 1;
  return point[2] < -1e-9 ? -1 : 1;
}
function lineView(d) {
  for (const axis of [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1]
  ]) {
    const xy = project(axis);
    d.line([scale(xy, -1.05), scale(xy, 1.05)], grid);
    d.label(scale(xy, 1.13), ['x', 'y', 'z'][axis.indexOf(1)], gray);
  }
  const a = project(point);
  d.circle([0, 0], 0.027, ink);
  d.line([scale(a, -1.35), scale(a, 1.35)], teal, 2.5);
  d.line(shown.map(project), gold, 1.8);
  d.circle(scale(a, -1), 0.06, rust);
  d.token(a, hand());
}
function globe(d) {
  d.circle([0, 0], 1, '#e0ebe0', teal);
  function geo(points) {
    d.line(
      points.map((p) => (dot(p, eye) >= 0 ? project(p) : null)),
      '#88a99c',
      1
    );
  }
  for (let i = 0; i < 12; i++) geo(sample(45, (t) => spherical((TAU * i) / 12, PI * (t - 0.5))));
  for (const lat of [-60, -30, 0, 30, 60]) geo(sample(85, (t) => spherical(TAU * t, (lat * PI) / 180)));
  d.line(shown.map(project), gold, 2);
  const a = project(point),
    b = scale(a, -1);
  d.line([a, b], gray, 1, [3, 4]);
  d.circle(b, 0.075, '#f6dbc0', rust);
  d.token(a, hand());
}
function diskView(d) {
  d.circle([0, 0], 1, '#e9eee3', teal, 2);
  d.line(
    [
      [-1, 0],
      [1, 0]
    ],
    grid
  );
  d.line(
    [
      [0, -1],
      [0, 1]
    ],
    grid
  );
  d.line(strokes(shown.map(disk)), rust, 2.3);
  const a = disk(point);
  d.token(a, hand());
  if (Math.abs(point[2]) < 1e-7) d.circle(scale(a, -1), 0.065, null, rust, 2);
  d.label([1.18, 0.02], '0', gray);
  d.label([-1.17, 0.02], 'π', gray);
}
function band(d) {
  const rect = [
    [-1.65, -0.51],
    [0.07, -0.51],
    [0.07, 0.51],
    [-1.65, 0.51]
  ];
  d.poly(rect, '#e3ede1');
  d.line([...rect, rect[0]], teal, 2);
  d.label([-1.52, 0], '↑', rust, 20);
  d.label([-0.06, 0], '↓', rust, 20);
  d.circle([0.94, 0], 0.53, '#f2e5c9', gold, 2);
  d.label([-0.79, -0.79], 'Möbius belt', gray);
  d.label([0.94, -0.79], 'cap', gray);
  for (const [key, xy] of [
    ['belt', beltXY],
    ['cap', capXY]
  ]) {
    d.line(
      strokes(
        shown.map((p) => {
          const q = bandAndCap(p)[key];
          return q ? xy(q) : null;
        })
      ),
      rust,
      2
    );
    const q = bandAndCap(point)[key];
    if (q) d.token(xy(q), hand());
  }
}
function render() {
  [lineView, globe, diskView, band].forEach((fn, i) => fn(diagram(el(lenses[i][0]))));
  const cls = endpoint(path);
  el('move').setAttribute('aria-pressed', mode === 'move');
  el('draw').setAttribute('aria-pressed', mode === 'draw');
  el('how').textContent =
    mode === 'move'
      ? 'Drag a token in any diagram, or use the two angle sliders. The letter F marks the chosen lift.'
      : 'Draw on the disk. Continue through the rim to cross its seam. Resume at the token or its paired rim point to add a second traversal.';
  el('lon').value = Math.round((Math.atan2(point[1], point[0]) * 180) / PI);
  el('lat').value = Math.round((Math.asin(clamp(point[2], -1, 1)) * 180) / PI);
  el('lift').textContent = path.length
    ? cls === 'odd'
      ? 'Lift endpoint −x · odd class · handedness reversed'
      : cls === 'even'
        ? 'Lift endpoint x · even class · contractible'
        : 'Lift is open'
    : 'No loop traced';
  el('closeLoop').disabled = path.length < 2 || cls !== 'open';
  el('relax').disabled = cls === 'open';
  el('amount').disabled = cls !== 'even';
  el('trace').disabled = path.length < 2;
  const model = el('model').value;
  el('modelText').textContent =
    model === 'boy'
      ? 'Boy’s surface is a smooth immersion. Orange segments approximate the double curves of the sampled mesh. Drag the view to rotate.'
      : 'The Roman cross-cap model has pinch points at the ends of its three double segments. The coincident sheets represent distinct surface points. Drag to rotate.';
  immerse(model, point, el('intersections').checked, shown);
}
function message(s) {
  el('feedback').textContent = s;
}
function readPoint(id, [x, y]) {
  if (id === 'disk') return undisk(x, y);
  if (id === 'line' || id === 'sphere') return unproject(x, y);
  if (x >= -1.7 && x <= 0.12 && Math.abs(y) <= 0.59)
    return spherical(PI * clamp((x + 1.65) / 1.72, 0, 1), beltLatitude * clamp(y / 0.51, -1, 1));
  const u = (x - 0.94) / 0.53,
    v = y / 0.53,
    r = Math.hypot(u, v);
  return r <= 1.12 ? spherical(Math.atan2(v, u), PI / 2 - clamp(r, 0, 1) * (PI / 2 - beltLatitude)) : null;
}
for (const [id] of lenses) {
  const c = el(id);
  function apply(e, first) {
    const xy = pointer(c, e);
    if (mode === 'draw' && id !== 'disk') return;
    const raw = readPoint(id, xy);
    if (!raw) return;
    if (first) {
      stop();
      drawSource = id;
      c.setPointerCapture(e.pointerId);
      drawing = true;
      if (mode === 'draw' && path.length) {
        if (Math.abs(dot(path.at(-1), raw)) < 0.94) {
          usePath([]);
        } else {
          // Continue on the sheet reached by the previous stroke, including
          // when the first traversal already closed in the quotient.
          usePath(path);
        }
      }
      if (mode === 'move') usePath([]);
      sign = dot(point, raw) < 0 ? -1 : 1;
      message('');
    }
    const p = scale(raw, sign);
    if (mode === 'draw') {
      if (path.length > 2500) {
        message('Close this path or clear it to draw another.');
        return;
      }
      if (path.length && dot(p, path.at(-1)) > 0.99999) return;
      path.push(p);
      shown = path.slice();
      el('trace').value = 100;
    }
    point = p;
    render();
  }
  c.onpointerdown = (e) => {
    if (mode === 'draw' && id !== 'disk') return;
    apply(e, true);
  };
  c.onpointermove = (e) => {
    if (drawing && drawSource === id) apply(e, false);
  };
  c.onpointerup =
    c.onpointercancel =
    c.onlostpointercapture =
      () => {
        drawing = false;
        drawSource = null;
      };
}
el('move').onclick = () => {
  mode = 'move';
  render();
};
el('draw').onclick = () => {
  mode = 'draw';
  usePath([]);
  message('');
  render();
};
for (const id of ['lon', 'lat'])
  el(id).oninput = () => {
    usePath([]);
    point = spherical((+el('lon').value * PI) / 180, (+el('lat').value * PI) / 180);
    message('');
    render();
  };
for (const [id, n] of [
  ['single', 1],
  ['double', 2]
])
  el(id).onclick = () => {
    mode = 'move';
    usePath(diameter(n));
    message('Trace the lift or relax the loop.');
    render();
  };
el('clear').onclick = () => {
  usePath([]);
  message('');
  render();
};
el('closeLoop').onclick = () => {
  usePath(closePath(path));
  message('Closed by the shortest return in the quotient.');
  render();
};
function trace() {
  point = shown[Math.round(((shown.length - 1) * +el('trace').value) / 100)];
  render();
}
el('trace').oninput = () => {
  stop();
  trace();
};
function relax(t) {
  relaxMap ??= contraction(path);
  if (!relaxMap) return;
  shown = relaxMap(t);
  el('amount').value = Math.round(100 * t);
  trace();
}
el('amount').oninput = () => {
  stop();
  relax(+el('amount').value / 100);
};
el('relax').onclick = () => {
  stop();
  if (endpoint(path) === 'odd') {
    message(
      'This loop stays essential. Its lift ends at the antipode, so a based contraction is impossible.'
    );
    return;
  }
  message('The closed lift shrinks to its starting point on the sphere.');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    relax(1);
    return;
  }
  const start = performance.now();
  function step(now) {
    const t = Math.min(1, (now - start) / 1300);
    relax(t);
    if (t < 1) animation = requestAnimationFrame(step);
  }
  animation = requestAnimationFrame(step);
};
el('model').onchange = el('intersections').onchange = render;
new ResizeObserver(render).observe(el('disk'));
render();
