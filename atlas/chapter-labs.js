import { diagram, pointer, sample, teal, ink, rust, gray, grid, gold } from './drawing.js';
import {
  ball,
  preimage,
  stereo,
  height,
  distance,
  iterate,
  reduceWord,
  dyck,
  surgeries
} from './course-math.js';
import { corners } from '../twisted-toroids/quotient-math.js';
import { seamColor } from '../twisted-toroids/quotient-2d.js';
const TAU = 2 * Math.PI,
  root = document.getElementById('lab'),
  n = Number(document.body.dataset.chapter);
const el = (id) => document.getElementById(id),
  fix = (x) => (Math.abs(x) < 0.0001 ? '0' : x.toFixed(2));
const slider = (id, title, min, max, value, step = 1) =>
  '<label>' +
  title +
  ' <input type="range" id="' +
  id +
  '" min="' +
  min +
  '" max="' +
  max +
  '" step="' +
  step +
  '" value="' +
  value +
  '"></label>';
const button = (id, text) => '<button id="' + id + '">' + text + '</button>';
const options = (id, title, choices) =>
  '<label>' +
  title +
  ' <select id="' +
  id +
  '">' +
  choices.map(([v, t]) => '<option value="' + v + '">' + t + '</option>').join('') +
  '</select></label>';
const data = {
  1: [
    'Metric ball morpher',
    slider('q', 'Reciprocal exponent 1/p', 0, 1, 0.5, 0.01) +
      button('taxi', 'Taxicab') +
      button('euclid', 'Euclidean') +
      button('max', 'Maximum'),
    'A ball of radius r centered at x consists of points y with d(x,y) < r. In ℝ², every ℓᵖ norm for 1 ≤ p ≤ ∞ gives the same open sets. A sufficiently small ball for one norm fits inside a ball for any other.'
  ],
  2: [
    'Preimage flashlight',
    options('map', 'Map', [
      ['square', 'f(x) = x²'],
      ['cube', 'f(x) = x³']
    ]) + slider('center', 'Center of U', -1.3, 1.3, 0.6, 0.01),
    'Move the open interval U along the output axis. The highlighted open intervals below it contain exactly the inputs sent into U. Continuity asks for the preimage of every open set to be open.'
  ],
  4: [
    'Connectedness & compactness',
    options('topic', 'Experiment', [
      ['sine', 'Topologist’s sine curve'],
      ['cover', 'Open cover game'],
      ['infinity', 'Stereographic compactification']
    ]) + '<span id="local"></span>',
    ''
  ],
  5: [
    'Separation experiments',
    options('topic', 'Experiment', [
      ['height', 'Urysohn heightmap'],
      ['origins', 'Line with two origins']
    ]) + '<span id="local"></span>',
    ''
  ],
  6: [
    'Contraction mapping toy',
    slider('ratio', 'Scale k', 0, 0.98, 0.68, 0.01) +
      slider('angle', 'Rotation', -180, 180, 52) +
      button('step', 'Iterate once') +
      button('reset', 'Reset orbit'),
    'Click the diagram to choose a starting point in the complete plane. The map rotates and scales displacement from c. The error after n steps is kⁿ times the initial error. Every start converges to the same fixed point for 0 ≤ k < 1.'
  ],
  7: [
    'Rubber-band loops',
    slider('wind', 'Winding number', -3, 3, 1) + slider('tight', 'Tighten', 0, 1, 0, 0.01),
    'The puncture stays fixed. Tightening changes the loop’s radius and removes its backtracking while preserving its basepoint. Winding zero contracts to the basepoint. Every other class has an essential circular representative.'
  ],
  8: [
    'Path lifting',
    options('topic', 'Cover', [
      ['helix', 'Helix over the circle'],
      ['tree', 'Cayley tree over two loops']
    ]) + '<span id="local"></span>',
    ''
  ],
  10: [
    'One handle and one crosscap',
    button('prevMove', '← Previous move') +
      button('nextMove', 'Cut and reglue →') +
      button('startOver', 'Restart'),
    'The starting word abABcc presents T² # ℝP² (capitals indicate inverse letters). Each move cuts between two numbered corners and glues the two copies of a seam across that cut. The final word has three adjacent equal-sign pairs after cycling the starting corner.'
  ]
};
const [title, controls, initialText] = data[n];
root.innerHTML =
  '<h2 class="work-title">' +
  title +
  '</h2><div class="toolbar">' +
  controls +
  '</div><div class="lab-shell"><canvas class="lab-canvas" id="plot" aria-label="' +
  title +
  ' diagram"></canvas><div class="read"><output id="result"></output><p id="explain"></p></div></div>';
el('explain').textContent = initialText;
if (n === 10) {
  const note = document.createElement('section');
  note.className = 'read';
  note.innerHTML =
    '<h3>Classifying a compact connected surface</h3><p>Count its boundary circles B and determine orientability. For an orientable surface, χ = 2 − 2g − B, where g counts handles. For a non-orientable surface, χ = 2 − c − B, where c counts crosscaps. These data determine the surface up to homeomorphism.</p><p>Here χ = −1, B = 0 and the surface is non-orientable throughout, so c = 3. The three moves exhibit the homeomorphism T² # ℝP² ≅ ℝP² # ℝP² # ℝP².</p><a class="tool-link" href="../twisted-toroids/quotient.html">Try other polygon gluings →</a>';
  root.append(note);
}
const canvas = el('plot'),
  num = (id) => Number(el(id).value),
  wordmark = (w) => w || '∅';
const keep = (v, a, b) => Math.max(a, Math.min(b, v));
let count = 0,
  start = [-1.38, -0.65],
  sets = [[[-0.73, -0.12, 0.25]], [[0.72, 0.24, 0.24]]],
  pen = 0,
  word = '',
  step = 0;
const swap = (id, value) => {
  el(id).value = value;
  render();
};
function bind(id, fn) {
  el(id).onclick = () => {
    fn();
    render();
  };
}
function local(html, text) {
  el('local').innerHTML = html;
  el('explain').textContent = text;
}
function changeTopic() {
  const topic = el('topic').value;
  if (topic === 'sine')
    local(
      slider('zoom', 'Magnification', 1, 9, 1),
      'The closure of the graph of sin(1/x) for x > 0 includes the entire vertical segment at x = 0. The closure is connected. No path in it joins the segment to the graph. The shaded region marks oscillations finer than the plotted resolution.'
    );
  if (topic === 'cover')
    local(
      options('interval', 'Space', [
        ['open', '(0,1)'],
        ['closed', '[0,1]']
      ]) + slider('terms', 'Largest index N', 2, 16, 3),
      'The sets Uₙ = (−1, 1 − 1/n) cover (0,1). Every finite choice misses a tail. For [0,1], add the open neighborhood (0.8, 2) of the endpoint and look for a finite subcover. Compactness requires that every open cover have a finite subcover.'
    );
  if (topic === 'infinity')
    local(
      slider('radius', 'Distance in the plane', 0, 30, 1, 0.05) +
        slider('direction', 'Direction', 0, 360, 40),
      'Stereographic projection identifies ℝ² with the sphere minus its north pole. As the radius tends to infinity, every direction approaches that same point. Adding it gives the one-point compactification.'
    );
  if (topic === 'origins')
    local(
      slider('terms', 'Sequence index n', 1, 100, 5),
      'Give the real line two origins, sharing all nonzero points. Any neighborhoods of the two origins overlap in nonzero points. The sequence 1/n converges to both, so this space fails the Hausdorff condition.'
    );
  if (topic === 'height') {
    local(
      button('paintA', 'Paint A') +
        button('paintB', 'Paint B') +
        button('resetSets', 'Reset sets') +
        slider('brushX', 'Brush x', -1, 1, 0, 0.05) +
        slider('brushY', 'Brush y', -0.65, 0.65, 0, 0.05) +
        button('stamp', 'Place brush'),
      'Paint disjoint closed disks A and B. The height is d(x,A)/(d(x,A) + d(x,B)), continuous with value 0 on A and 1 on B. The formula uses the metric. Urysohn’s lemma guarantees a separating function for disjoint closed sets in any normal space.'
    );
    bind('paintA', () => (pen = 0));
    bind('paintB', () => (pen = 1));
    bind('resetSets', () => {
      sets = [[[-0.73, -0.12, 0.25]], [[0.72, 0.24, 0.24]]];
      notice = '';
    });
    bind('stamp', () => paint([num('brushX'), num('brushY')]));
  }
  if (topic === 'helix')
    local(
      slider('turn', 'Turns along the circle', -3, 3, 0, 0.01) + slider('sheet', 'Starting sheet', -2, 2, 0),
      'The cover sends t ∈ ℝ to (cos 2πt, sin 2πt). Draw the covering line as a helix. A chosen starting sheet determines a unique lift. One positive circuit ends one sheet higher.'
    );
  if (topic === 'tree') {
    local(
      ['a', 'A', 'b', 'B'].map((c) => button('letter' + c, c)).join('') + button('treeReset', 'Reset path'),
      'The bouquet of two circles has one vertex and loops a and b. Its universal cover is the four-valent Cayley tree of the free group. A letter followed by its inverse retraces an edge. The tree shows the neighborhood of your current vertex.'
    );
    for (const c of 'aAbB')
      bind('letter' + c, () => {
        word += c;
      });
    bind('treeReset', () => {
      word = '';
    });
  }
  render();
}
function paint(p) {
  if (distance(p, sets[1 - pen]) <= 0.14) {
    notice = 'The brush touches the other set. Choose another position.';
    return;
  }
  if (distance(p, sets[pen]) < 0.025) return;
  if (sets[pen].length >= 100) {
    notice = 'Reset the sets to start a new painting.';
    return;
  }
  sets[pen].push([...p, 0.14]);
  notice = '';
}
let notice = '';
function render() {
  const d = diagram(canvas),
    out = el('result');
  let text = '';
  const axis = (a, b) => d.line([a, b], gray, 1);
  if (n === 1) {
    const q = num('q'),
      pts = sample(180, (t) => ball(q, TAU * t).map((v) => v * 0.84));
    d.poly(pts, '#d9e9dc');
    axis([-1.45, 0], [1.45, 0]);
    axis([0, -1.04], [0, 1.04]);
    d.line(pts, teal, 2.4);
    d.circle([0, 0], 0.035, rust);
    text = 'p = ' + (q === 0 ? '∞' : fix(1 / q)) + ' · radius 1 · solid outline marks the excluded boundary';
  } else if (n === 2) {
    const lo = num('center') - 0.29,
      hi = num('center') + 0.29,
      cube = el('map').value === 'cube',
      ints = preimage(lo, hi, cube);
    for (const y of [-0.5, 0.5]) axis([-1.65, y], [1.65, y]);
    function segment(a, b, y, c) {
      d.line(
        [
          [a, y],
          [b, y]
        ],
        c,
        6
      );
      for (const x of [a, b]) d.circle([x, y], 0.04, '#f6f7ee', c, 1.5);
    }
    segment(lo, hi, 0.5, rust);
    for (const [a, b] of ints) segment(a, b, -0.5, teal);
    for (const [a, b] of ints)
      for (const x of [a, b])
        d.line(
          [
            [x, -0.43],
            [cube ? x ** 3 : x * x, 0.43]
          ],
          grid,
          1,
          [3, 3]
        );
    d.label([-1.6, 0.76], 'output U', rust, 13, 'left');
    d.label([-1.6, -0.83], 'input f⁻¹(U)', teal, 13, 'left');
    text =
      'U = (' +
      fix(lo) +
      ', ' +
      fix(hi) +
      ') · f⁻¹(U) = ' +
      (ints.map(([a, b]) => '(' + fix(a) + ', ' + fix(b) + ')').join(' ∪ ') || '∅');
  } else if (n === 4) {
    const topic = el('topic').value;
    if (topic === 'sine') {
      const z = num('zoom'),
        left = -1.38,
        W = 2.8,
        xmax = 1 / z;
      axis([left, -0.84], [left, 0.84]);
      axis([left, 0], [1.56, 0]);
      const minX = Math.sqrt((xmax / Math.max(100, d.k * W)) * 2),
        sx = (x) => left + (W * x) / xmax;
      d.poly(
        [
          [left, -0.74],
          [sx(minX), -0.74],
          [sx(minX), 0.74],
          [left, 0.74]
        ],
        '#d7e6d4'
      );
      d.line(
        sample(1800, (t) => {
          const x = minX + (xmax - minX) * t;
          return [sx(x), 0.74 * Math.sin(1 / x)];
        }),
        teal,
        1.6
      );
      d.line(
        [
          [left, -0.74],
          [left, 0.74]
        ],
        rust,
        3
      );
      text = 'Window 0 ≤ x ≤ ' + fix(xmax) + ' · vertical limit segment {0} × [−1,1]';
    } else if (topic === 'cover') {
      const N = num('terms'),
        closed = el('interval').value === 'closed',
        X = (x) => -1.38 + 2.76 * x,
        b = 1 - 1 / N;
      axis([X(0), 0], [X(1), 0]);
      for (const x of [0, 1]) d.circle([X(x), 0], 0.045, closed ? ink : '#f6f7ee', ink);
      d.line(
        [
          [X(0) - 0.12, 0.35],
          [X(b), 0.35]
        ],
        teal,
        6
      );
      d.circle([X(b), 0.35], 0.045, '#f6f7ee', teal);
      if (closed) {
        d.line(
          [
            [X(0.8), -0.35],
            [X(1) + 0.12, -0.35]
          ],
          rust,
          6
        );
        d.circle([X(0.8), -0.35], 0.045, '#f6f7ee', rust);
      }
      text = closed
        ? N > 5
          ? 'Finite subcover found.'
          : 'A gap remains. Increase N.'
        : 'The tail [' + fix(b) + ', 1) remains uncovered.';
    } else {
      const r = num('radius'),
        a = (num('direction') * TAU) / 360,
        p = stereo(r * Math.cos(a), r * Math.sin(a));
      d.circle([0.76, 0], 0.75, '#e2ede2', teal);
      d.line(
        [
          [0.01, 0],
          [1.51, 0]
        ],
        grid
      );
      d.circle([0.76, 0.75], 0.045, rust);
      d.label([0.76, 0.94], '∞', rust);
      const start = [-1.07, 0],
        f = r / (r + 3);
      d.circle(start, 0.59, null, grid);
      d.line([start, [start[0] + 0.59 * f * Math.cos(a), 0.59 * f * Math.sin(a)]], rust, 3);
      d.label([-1.07, -0.9], 'plane · radial scale compressed', gray, 10);
      d.circle([0.76 + 0.75 * p[0], 0.75 * p[2]], 0.06, gold, ink);
      text =
        'Sphere point (' +
        p.map(fix).join(', ') +
        ') · distance to north pole ' +
        fix(Math.sqrt(2 - 2 * p[2]));
    }
  } else if (n === 5) {
    if (el('topic').value === 'origins') {
      const k = num('terms'),
        x = 1 / k;
      axis([-1.5, 0], [1.5, 0]);
      d.circle([0, 0], 0.055, '#f6f7ee', gray);
      for (const y of [-0.39, 0.39]) {
        d.line(
          [
            [-0.62, 0],
            [0, y],
            [0.62, 0]
          ],
          grid
        );
        d.circle([0, y], 0.055, y < 0 ? rust : teal);
        d.label([0, y + Math.sign(y) * 0.19], y > 0 ? '0₊' : '0₋', gray);
      }
      d.circle([x, 0], 0.05, ink);
      text = 'xₙ = 1/' + k + ' = ' + fix(x) + ' · two distinct limits';
    } else {
      const W = 48,
        H = 27;
      const screen = (x, y, h) => [x + 0.13 * y, 0.68 * y + 0.4 * h - 0.2];
      const colors = (h) =>
        'rgb(' +
        Math.round(38 + 176 * h) +
        ',' +
        Math.round(122 + 8 * h) +
        ',' +
        Math.round(116 - 50 * h) +
        ')';
      const field = Array.from({ length: H + 1 }, (_, j) =>
        Array.from({ length: W + 1 }, (_, i) => {
          const x = -1.38 + (2.76 * i) / W,
            y = 0.9 - (1.8 * j) / H,
            h = height([x, y], ...sets);
          return { p: screen(x, y, h), h };
        })
      );
      for (let j = 0; j < H; j++)
        for (let i = 0; i < W; i++) {
          const v = [field[j][i], field[j][i + 1], field[j + 1][i + 1], field[j + 1][i]];
          d.poly(
            v.map((q) => q.p),
            colors(v.reduce((s, p) => s + p.h, 0) / 4)
          );
        }
      for (const [idx, set] of sets.entries()) {
        const [x, y] = set[0];
        d.label(screen(x, y, idx), idx ? 'B · 1' : 'A · 0', 'white', 13);
      }
      el('paintA').setAttribute('aria-pressed', pen === 0);
      el('paintB').setAttribute('aria-pressed', pen === 1);
      text = notice || 'Brush ' + (pen ? 'B' : 'A') + ' · distance-ratio height 0 ≤ h ≤ 1';
    }
  } else if (n === 6) {
    const c = [0.26, 0.05],
      k = num('ratio'),
      a = (num('angle') * Math.PI) / 180,
      pts = [start];
    for (let i = 0; i < count; i++) pts.push(iterate(pts.at(-1), c, k, a));
    axis([-1.5, 0], [1.5, 0]);
    axis([0, -1], [0, 1]);
    d.line(pts, teal, 2);
    for (const p of pts) d.circle(p, 0.025, teal);
    d.circle(pts.at(-1), 0.06, rust);
    d.circle(c, 0.05, null, ink);
    d.label([c[0] + 0.08, c[1] + 0.14], 'c', ink);
    text =
      'Iteration ' +
      count +
      ' · distance to c = ' +
      Math.hypot(pts.at(-1)[0] - c[0], pts.at(-1)[1] - c[1]).toPrecision(4);
  } else if (n === 7) {
    const w = num('wind'),
      t = num('tight'),
      pts = sample(320, (u) => {
        const angle = TAU * w * u + (1 - t) * 1.8 * Math.sin(TAU * u),
          r = 0.7 + (1 - t) * 0.23 * Math.sin(3 * TAU * u);
        return [r * Math.cos(angle), r * Math.sin(angle)];
      });
    d.circle([0, 0], 0.055, '#f6f7ee', rust, 2);
    d.line(pts, teal, 2.7);
    d.circle([0.7, 0], 0.05, gold, ink);
    text =
      'Winding ' + w + ' · ' + (w === 0 ? 'null-homotopic' : 'essential based loop') + ' · π₁(ℝ² ∖ {0}) ≅ ℤ';
  } else if (n === 8) {
    if (el('topic').value === 'tree') {
      const w = reduceWord(word),
        cx = 0.77,
        xys = [
          [0.44, 0.47],
          [0.44, -0.47],
          [-0.44, 0.47],
          [-0.44, -0.47]
        ];
      const latest = word.at(-1)?.toLowerCase();
      for (const [c, sign] of [
        ['a', -1],
        ['b', 1]
      ]) {
        d.circle([-1.03 + sign * 0.23, 0], 0.23, null, latest === c ? rust : teal, latest === c ? 3 : 1.5);
        d.label([-1.03 + sign * 0.28, 0.37], c, gray);
      }
      d.circle([-1.03, 0], 0.04, ink);
      d.label([-1.03, -0.69], 'base bouquet', gray, 11);
      [...'aAbB'].forEach((c, i) => {
        const [x, y] = xys[i],
          p = [cx + x, y];
        d.line([[cx, 0], p], i < 2 ? teal : rust, 2);
        d.circle(p, 0.034, ink);
        for (const tilt of [-0.72, 0, 0.72]) {
          const a = Math.atan2(y, x) + tilt;
          d.line([p, [p[0] + 0.21 * Math.cos(a), p[1] + 0.21 * Math.sin(a)]], grid, 1.3);
        }
        d.label([cx + x * 1.48, y * 1.73], wordmark(reduceWord(w + c)).slice(-7), gray, 10);
        d.label([cx + x * 0.54, y * 0.54 + 0.08], c, ink);
      });
      d.circle([cx, 0], 0.065, gold, ink);
      d.label([cx, -0.17], wordmark(w).slice(-10), ink, 10);
      text =
        'Input ' + wordmark(word) + ' · reduced vertex ' + wordmark(w) + ' · distance from root ' + w.length;
    } else {
      const t = num('turn'),
        s = num('sheet'),
        a = TAU * t;
      d.circle([-0.98, 0], 0.57, '#e6ede1', teal);
      d.circle([-0.98 + 0.57 * Math.cos(a), 0.57 * Math.sin(a)], 0.066, rust);
      const helix = (u) => [0.78 + 0.4 * Math.cos(TAU * u), u * 0.18 + 0.09 * Math.sin(TAU * u)];
      d.line(
        sample(1200, (i) => helix(-5 + 10 * i)),
        grid,
        1.4
      );
      d.line(
        sample(200, (i) => helix(s + t * i)),
        teal,
        2.5
      );
      d.circle(helix(s + t), 0.055, rust);
      text =
        'Base angle ' + fix(t) + ' turns mod 1 · lifted coordinate ' + fix(s + t) + ' · starting sheet ' + s;
    }
  } else if (n === 10) {
    const { poly, info } = dyck(step),
      pts = corners(6),
      m = surgeries[step];
    d.poly(pts, '#e4ebe0');
    for (const [i, e] of poly.edges.entries()) {
      const a = pts[i],
        b = pts[(i + 1) % 6],
        mid = a.map((v, k) => (v + b[k]) / 2),
        col = seamColor(e.label);
      d.line([a, b], col, 3);
      d.label(
        mid.map((v) => v * 1.19),
        e.label + (e.dir === -1 ? '⁻¹' : ''),
        col
      );
      d.circle(a, 0.066, '#f8f6ef', ink);
      d.label([a[0], a[1] - 0.035], String(i + 1), ink, 10);
    }
    if (m) d.line([pts[m[0]], pts[m[1]]], rust, 2, [4, 4]);
    el('prevMove').disabled = step === 0;
    el('nextMove').disabled = step === 3;
    text =
      'Move ' +
      step +
      '/3 · ' +
      poly.edges.map((e) => (e.dir < 0 ? e.label.toUpperCase() : e.label)).join('') +
      ' · χ = ' +
      info.chi +
      ' · ' +
      info.crosscaps +
      ' crosscaps. ' +
      (m
        ? 'Cut corners ' + (m[0] + 1) + ' and ' + (m[1] + 1) + ', then merge ' + m[2] + '.'
        : 'Three crosscaps. Cycle the word to group each pair.');
  }
  out.textContent = text;
}
if (n === 1)
  for (const [id, q] of [
    ['taxi', 1],
    ['euclid', 0.5],
    ['max', 0]
  ])
    bind(id, () => swap('q', q));
if (n === 6) {
  bind('step', () => {
    count = Math.min(500, count + 1);
  });
  bind('reset', () => {
    count = 0;
    start = [-1.38, -0.65];
  });
}
if (n === 10) {
  bind('prevMove', () => step--);
  bind('nextMove', () => step++);
  bind('startOver', () => (step = 0));
}
function brushAt(e) {
  const [x, y] = pointer(canvas, e);
  // Invert the displayed projected grid near the cursor, including the height displacement.
  let choice,
    best = Infinity;
  for (let j = 0; j <= 55; j++) {
    const v = -0.9 + (j * 1.8) / 55,
      u = x - 0.13 * v;
    if (Math.abs(u) > 1.38) continue;
    const gap = Math.abs(0.68 * v + 0.4 * height([u, v], ...sets) - 0.2 - y);
    if (gap < best) {
      best = gap;
      choice = [u, v];
    }
  }
  if (choice && best < 0.09) paint(choice);
}
let painting = false;
canvas.onpointerdown = (e) => {
  if (n === 6) {
    start = pointer(canvas, e);
    count = 0;
    render();
  }
  if (n === 5 && el('topic').value === 'height') {
    painting = true;
    canvas.setPointerCapture(e.pointerId);
    brushAt(e);
    render();
  }
};
canvas.onpointermove = (e) => {
  if (painting) {
    brushAt(e);
    render();
  }
};
canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = () => (painting = false);
root.addEventListener('input', (e) => {
  if (e.target.id === 'topic') return;
  if (n === 6) count = 0;
  render();
});
if (el('topic')) {
  const select = el('topic');
  const url = new URL(window.location.href);
  const requested = url.searchParams.get('view');
  if ([...select.options].some(option => option.value === requested)) select.value = requested;
  select.onchange = () => {
    const current = new URL(window.location.href);
    current.searchParams.set('view', select.value);
    history.replaceState(null, '', current);
    changeTopic();
  };
  changeTopic();
} else render();
new ResizeObserver(render).observe(canvas);
