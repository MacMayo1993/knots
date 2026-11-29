import { shapes, byId, genusName, models, recipes, plan } from './homeomorph-shapes.js';

const $ = (id) => document.getElementById(id);
const samples = 81;
const shine = { ring: 1, glass: 0.75, cube: 0.5 };
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const ease = (t) => t * t * (3 - 2 * t);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

// ── Picking ──────────────────────────────────────────────────────────────────
for (const select of [$('from'), $('to')])
  genusName.forEach((label, genus) => {
    const group = document.createElement('optgroup');
    group.label = label;
    for (const s of shapes.filter((s) => s.genus === genus)) group.append(new Option(s.name, s.id));
    select.append(group);
  });
const query = new URL(location.href).searchParams;
let pair = {
  a: byId[query.get('from')] ? query.get('from') : 'mug',
  b: byId[query.get('to')] ? query.get('to') : 'donut',
  id: 0
};
let frameWanted = null,
  frameBusy = false;
let s = 0,
  playing = 0,
  last = 0,
  timeline = [],
  current = null;

// ── Computing ────────────────────────────────────────────────────────────────
let send,
  fellBack = false;
function receive(message) {
  if (message.type === 'frame' && message.id !== pair.id) {
    // A frame for an earlier pair: release the queue for the newest request.
    frameBusy = false;
    flushFrame();
    return;
  }
  if (message.id !== pair.id) return;
  if (message.type === 'check') {
    timeline[message.k] = message.topology;
    drawTimeline();
    judge();
  } else showFrame(message);
}
try {
  const worker = new Worker(new URL('./homeomorph-worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = (e) => receive(e.data);
  worker.onerror = () => fallback();
  send = (job) => worker.postMessage(job);
} catch {
  fallback();
}
function fallback() {
  if (fellBack) return;
  fellBack = true;
  frameBusy = false;
  const pending = [];
  send = (job) => pending.push(job);
  import('./homeomorph-engine.js').then(({ createScheduler }) => {
    const scheduler = createScheduler((message) => receive(message));
    send = scheduler;
    // Restart the current pair: the worker's answers are gone.
    choose(pair.a, pair.b, { keep: true });
    pending.length = 0;
  });
}
function requestFrame() {
  frameWanted = { type: 'frame', id: pair.id, a: pair.a, b: pair.b, s };
  if (!frameBusy) flushFrame();
}
function flushFrame() {
  if (!frameWanted) return;
  frameBusy = true;
  send(frameWanted);
  frameWanted = null;
}

// ── Drawing ──────────────────────────────────────────────────────────────────
let viewer = null;
import('./homeomorph-view.js')
  .then(({ createView }) => {
    viewer = createView($('view'), $('stage'));
    if (!viewer) $('fallback').hidden = false;
    if (current) viewer?.show(current, look());
  })
  .catch(() => ($('fallback').hidden = false));

function look() {
  const A = byId[pair.a],
    B = byId[pair.b],
    [p, q] = plan(A, B),
    // Paint changes while the standard models cross-fade.
    t = q > p ? ease(Math.min(1, Math.max(0, (s - p) / (q - p)))) : s;
  return {
    from: A.color,
    to: B.color,
    t,
    frosting: (A.frosting ? 1 - t : 0) + (B.frosting ? t : 0),
    shine: (shine[pair.a] || 0.35) * (1 - t) + (shine[pair.b] || 0.35) * t
  };
}
function counts(t) {
  return t
    ? [
        plural(t.pieces, 'piece', 'pieces'),
        plural(t.holes, 'hole', 'holes'),
        plural(t.hollows, 'hollow', 'hollows')
      ].join(' · ')
    : '';
}
function showFrame(message) {
  current = message;
  frameBusy = false;
  viewer?.show(message, look());
  $('live').textContent = counts(message.topology);
  fillCounts();
  flushFrame();
}

// ── Timeline and verdict ─────────────────────────────────────────────────────
const ticks = Array.from({ length: samples }, () => document.createElement('b'));
$('timeline').prepend(...ticks);
const same = (x, y) => x && y && x.pieces === y.pieces && x.holes === y.holes && x.hollows === y.hollows;
function drawTimeline() {
  ticks.forEach((tick, k) => {
    if (timeline[k] && timeline[0]) tick.dataset.ok = String(same(timeline[k], timeline[0]));
    else delete tick.dataset.ok;
  });
  $('playhead').style.left = 100 * s + '%';
}
function judge() {
  const done = timeline.filter(Boolean).length,
    verdict = $('verdict');
  const A = byId[pair.a],
    B = byId[pair.b];
  const firstBad = timeline.findIndex((t) => t && timeline[0] && !same(t, timeline[0]));
  fillCounts();
  if (firstBad > 0) {
    const before = timeline[firstBad - 1] || timeline[0],
      after = timeline[firstBad],
      where = Math.round((100 * firstBad) / (samples - 1)) + '%';
    let what;
    if (after.holes > before.holes) what = 'a new hole is punched through — that’s a tear';
    else if (after.holes < before.holes) what = 'a hole is sealed shut — that’s gluing';
    else if (after.pieces !== before.pieces) what = 'the solid comes apart — that’s a tear';
    else what = 'a bubble is sealed inside — that’s gluing';
    verdict.dataset.state = 'bad';
    $('mark').textContent = '✗';
    $('verdictTitle').textContent = 'Not homeomorphic';
    $('verdictText').textContent =
      `${A.name} has ${plural(A.genus, 'hole', 'holes')} and ${B.name} has ${plural(B.genus, 'hole', 'holes')}. ` +
      `At ${where} ${what}, and no amount of stretching can avoid it.`;
    return;
  }
  if (done < samples) {
    verdict.dataset.state = 'checking';
    $('mark').textContent = '…';
    $('verdictTitle').textContent = 'Checking every frame';
    $('verdictText').textContent = `${done} of ${samples} frames checked so far.`;
    return;
  }
  const t = timeline[0];
  verdict.dataset.state = 'good';
  $('mark').textContent = '✓';
  $('verdictTitle').textContent = pair.a === pair.b ? 'Homeomorphic (trivially)' : 'Homeomorphic';
  $('verdictText').textContent =
    `All ${samples} checked frames are ${counts(t).replace(/ · /g, ', ')}. ` +
    (pair.a === pair.b ? 'Every shape is homeomorphic to itself.' : 'Nothing was cut and nothing was glued.');
}
function fillCounts() {
  const start = timeline[0],
    end = timeline[samples - 1],
    now = current?.topology;
  const rows = [
    ['Pieces', 'pieces'],
    ['Holes', 'holes', 'handles'],
    ['Hollows', 'hollows', 'sealed bubbles'],
    ['Euler χ', 'euler', 'of the surface']
  ];
  const cell = (t, key) => {
    if (!t) return '<td>·</td>';
    const v = key === 'euler' ? 2 * t.euler : t[key],
      changed = start && (key === 'euler' ? t.euler !== start.euler : t[key] !== start[key]);
    return `<td${changed ? ' data-changed' : ''}>${v}</td>`;
  };
  $('counts').innerHTML = rows
    .map(
      ([label, key, note]) =>
        `<tr><th scope="row">${label}${note ? `<small>${note}</small>` : ''}</th>${cell(start, key)}${cell(now, key)}${cell(end, key)}</tr>`
    )
    .join('');
}

// ── Choosing a pair ──────────────────────────────────────────────────────────
function recipe() {
  const A = byId[pair.a],
    B = byId[pair.b],
    steps = [];
  if (pair.a === pair.b) steps.push(`<b>${A.name}</b> stays put.`);
  else {
    if (recipes[pair.a]) steps.push(`<b>${A.name} → ${models[A.genus]}.</b> ${recipes[pair.a][0]}`);
    if (A.genus !== B.genus)
      steps.push(
        `<b>${models[A.genus]} → ${models[B.genus]}.</b> ` +
          (A.genus < B.genus ? 'Punch a new hole. Not allowed!' : 'Seal a hole shut. Not allowed!')
      );
    if (recipes[pair.b]) steps.push(`<b>${models[B.genus]} → ${B.name}.</b> ${recipes[pair.b][1]}`);
    if (!steps.length) steps.push(`<b>${A.name}</b> is already the standard model.`);
  }
  $('recipe').innerHTML = steps.map((x) => `<li>${x}</li>`).join('');
  $('fromStop').textContent = A.name;
  // Mark the cross-fade under the slider, unless it sits at an end.
  const middle = plan(A, B).reduce((x, y) => x + y) / 2,
    mid = $('midStop');
  mid.textContent = A.genus === B.genus ? models[A.genus] : '✂';
  mid.dataset.tear = String(A.genus !== B.genus);
  mid.hidden =
    pair.a === pair.b || (A.genus === B.genus && (A.model || B.model)) || middle < 0.12 || middle > 0.88;
  mid.style.left = 100 * middle + '%';
  $('toStop').textContent = B.name;
  $('title').textContent = `${A.name} → ${B.name}`;
}
function choose(a, b, { keep = false } = {}) {
  pair = { a, b, id: pair.id + 1 };
  $('from').value = a;
  $('to').value = b;
  timeline = [];
  current = keep ? current : null;
  if (!keep) setProgress(0);
  recipe();
  drawTimeline();
  judge();
  send({ type: 'timeline', id: pair.id, a, b, count: samples });
  requestFrame();
  const url = new URL(location.href);
  url.searchParams.set('from', a);
  url.searchParams.set('to', b);
  history.replaceState(null, '', url);
}
function generate() {
  let a, b;
  do {
    const genus = Math.floor(Math.random() * 4),
      family = shapes.filter((x) => x.genus === genus);
    a = family[Math.floor(Math.random() * family.length)].id;
    b = family[Math.floor(Math.random() * family.length)].id;
  } while (a === b || (a === pair.a && b === pair.b));
  choose(a, b);
  play();
}

// ── Playing ──────────────────────────────────────────────────────────────────
function setProgress(v) {
  s = Math.min(1, Math.max(0, v));
  $('morph').value = String(Math.round(1000 * s));
  $('percent').value = Math.round(100 * s) + '%';
  $('playhead').style.left = 100 * s + '%';
  if (current) viewer?.restyle(look());
  requestFrame();
}
function stop() {
  cancelAnimationFrame(playing);
  playing = 0;
  $('play').textContent = s >= 1 ? '↺' : '▷';
  $('play').setAttribute('aria-label', s >= 1 ? 'Replay the morph' : 'Play the morph');
}
function tick(now) {
  const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
  last = now;
  setProgress(s + dt / 7);
  if (s >= 1) stop();
  else playing = requestAnimationFrame(tick);
}
function play() {
  if (s >= 1) setProgress(0);
  last = 0;
  $('play').textContent = 'Ⅱ';
  $('play').setAttribute('aria-label', 'Pause the morph');
  cancelAnimationFrame(playing);
  playing = requestAnimationFrame(tick);
}
$('play').onclick = () => (playing ? stop() : play());
$('morph').oninput = (e) => {
  stop();
  setProgress(Number(e.target.value) / 1000);
};
$('from').onchange = (e) => (stop(), choose(e.target.value, pair.b));
$('to').onchange = (e) => (stop(), choose(pair.a, e.target.value));
$('swap').onclick = () => (stop(), choose(pair.b, pair.a));
$('generate').onclick = generate;
document.addEventListener('visibilitychange', () => document.hidden && playing && stop());

choose(pair.a, pair.b);
if (!reduced.matches && !query.has('from')) setTimeout(play, 600);
