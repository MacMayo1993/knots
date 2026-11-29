import { classifyQuotient, edgeGroups } from './quotient-math.js';
import { acts, levels, presets } from './quotient-data.js';
import { initial, edit, surgery, travel, returnToDock, judge } from './quotient-game.js';
import { drawPolygon, seamColor } from './quotient-2d.js';
import { foldChart, sampleMesh } from './quotient-fold.js';

const byId = (id) => document.getElementById(id);
// Return to the specific experiment used to enter the lab.
try {
  const back = sessionStorage.getItem('twisted-toroids-quotient-return');
  if (back) {
    const url = new URL(back),
      base = new URL('./', location.href);
    if (url.origin === base.origin && [base.pathname, base.pathname + 'index.html'].includes(url.pathname))
      document.querySelector('.back').href = url.href;
  }
} catch {
  /* The direct index link is always available. */
}
const storageKey = 'twisted-toroids-quotient-completed-v1';
let completed = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
  if (Array.isArray(saved))
    completed = new Set(saved.filter((i) => Number.isInteger(i) && i >= 0 && i < levels.length));
} catch {
  /* Progress for this session still works. */
}
const toolButtons = [...document.querySelectorAll('[data-mode]')];
const help = {
  build: 'Select an edge to cycle its letter. Select an arrow to reverse it.',
  route: 'Select a paired edge to steer toward its midpoint. The key reappears at the matching point.',
  surgery: 'Select two non-neighboring corners, then choose a seam that crosses the cut.',
  identify: 'Read the boundary word and choose the surface it describes.'
};
function option(value, text) {
  return new Option(text, value);
}
function button(label, id, click, disabled = false) {
  const b = document.createElement('button');
  b.id = id;
  b.textContent = label;
  b.disabled = disabled;
  b.onclick = click;
  return b;
}
function select(id, title, entries, value, change) {
  const s = document.createElement('select');
  s.id = id;
  s.setAttribute('aria-label', title);
  for (const [v, name] of entries) s.add(option(v, name));
  s.value = value;
  s.onchange = () => change(s.value);
  return s;
}
const toolsSelect = byId('preset');
toolsSelect.add(option('', 'Custom polygon'));
for (const [name, word] of presets) toolsSelect.add(option(word, name));
for (const [act, name] of acts.entries()) {
  const group = document.createElement('optgroup');
  group.label = 'Act ' + (act + 1) + ' · ' + name;
  levels
    .slice(4 * act, 4 * act + 4)
    .forEach((l, j) => group.append(option(4 * act + j, 4 * act + j + 1 + '. ' + l.title)));
  byId('level').append(group);
}
let state = initial(),
  mode = 'build',
  history = [],
  sandboxWord = 'abAB',
  sandboxSession,
  activeLevel = 0;
let selected = null,
  vertices = [],
  merge = '',
  answer = '',
  solved = false,
  shownPoly,
  chart,
  viewer;
let projectiveModel = 'crosscap';
let playing = 0,
  direction = 1,
  lastTick = 0;
const tell = (s) => {
  byId('feedback').textContent = s;
};
const specification = () => levels[state.level];
function stop() {
  cancelAnimationFrame(playing);
  playing = 0;
  lastTick = 0;
  byId('animate').textContent = '▷';
  byId('animate').setAttribute('aria-pressed', 'false');
}
function setFold(n) {
  n = Math.round(n);
  byId('fold').value = n;
  byId('percent').textContent = n + '%';
  viewer?.fold(n / 100);
}
function tick(time) {
  if (!lastTick) lastTick = time;
  const delta = (time - lastTick) / 26;
  if (delta >= 1) {
    let n = Number(byId('fold').value) + direction * Math.floor(delta);
    if (n >= 100 || n <= 0) {
      n = Math.max(0, Math.min(100, n));
      direction *= -1;
    }
    setFold(n);
    lastTick = time;
  }
  playing = requestAnimationFrame(tick);
}
function chooseMode(m) {
  mode = m;
  vertices = [];
  merge = '';
  answer = '';
  selected = null;
  tell('');
  render();
}
function setState(next) {
  if (next === state) return;
  history.push(state);
  if (history.length > 100) history.shift();
  state = next;
  solved = false;
  answer = '';
  tell('');
  render();
}
function action(fn) {
  try {
    setState(fn());
  } catch (err) {
    tell(err.message);
  }
}
function edgeClick(i, flip) {
  selected = i;
  if (mode === 'build') action(() => edit(state, i, flip ? 'flip' : 'cycle'));
  else if (mode === 'route') action(() => travel(state, i));
  else if (mode === 'surgery') {
    merge = state.poly.edges[i].label || '';
  }
  render();
  viewer?.highlight(i);
}
function cornerClick(i) {
  if (vertices.includes(i)) vertices = vertices.filter((v) => v !== i);
  else vertices = vertices.length === 2 ? [i] : [...vertices, i];
  merge = '';
  tell('');
  render();
}
function startLevel(i) {
  if (!Number.isInteger(i) || !levels[i]) return;
  if (state.level === null) sandboxSession = { state, mode, history: [...history], sandboxWord };
  stop();
  state = initial(i);
  activeLevel = i;
  mode = levels[i].mode;
  history = [];
  clearSelection();
  const url = new URL(location.href);
  url.searchParams.set('level', i + 1);
  window.history.replaceState(null, '', url);
  render();
}
function clearSelection() {
  vertices = [];
  merge = '';
  selected = null;
  answer = '';
  solved = false;
  tell('');
}
function sandbox() {
  stop();
  if (sandboxSession) ({ state, mode, history, sandboxWord } = sandboxSession);
  else {
    state = initial();
    mode = 'build';
    history = [];
    sandboxWord = 'abAB';
  }
  clearSelection();
  const url = new URL(location.href);
  url.searchParams.delete('level');
  window.history.replaceState(null, '', url);
  render();
}
function freshSandbox(word) {
  stop();
  sandboxWord = word;
  state = initial(null, word);
  history = [];
  clearSelection();
  render();
}
function undo() {
  if (!history.length) return;
  state = history.pop();
  clearSelection();
  render();
}
function context() {
  const root = byId('context'),
    spec = specification();
  root.replaceChildren();
  if (mode === 'route') {
    const status = document.createElement('span');
    status.className = 'routeinfo';
    status.textContent =
      (state.token.chirality === 1 ? 'Right-handed (+1)' : 'Left-handed (−1)') +
      ' · ' +
      (state.token.crossings.map((c) => c.label).join(' → ') || 'No crossings') +
      (state.token.atDock ? ' · At lock' : '');
    root.append(
      status,
      button('Continue straight', 'straight', () => action(() => travel(state))),
      button('Steer to lock', 'dock', () => action(() => returnToDock(state)), state.token.atDock)
    );
    if (spec?.proof)
      root.append(
        select(
          'answer',
          'Can a torus reverse the key?',
          [
            ['', 'Can a torus flip it?'],
            ['possible', 'Yes'],
            ['impossible', 'No']
          ],
          answer,
          (v) => {
            answer = v;
          }
        )
      );
  } else if (mode === 'surgery') {
    const [a, b] = [...vertices].sort((x, y) => x - y),
      legal = b - a > 1 && b - a < state.poly.sides - 1;
    const names = legal
      ? [...edgeGroups(state.poly)]
          .filter(([, ids]) => ids.length === 2 && ids.filter((i) => i >= a && i < b).length === 1)
          .map(([name]) => name)
      : [];
    if (!names.includes(merge)) merge = names[0] || '';
    const description = document.createElement('label');
    description.htmlFor = 'merge';
    description.textContent = vertices.length
      ? 'Corners ' + vertices.map((v) => v + 1).join('–')
      : 'Choose corners';
    const picker = select(
      'merge',
      'Merge seam',
      names.length ? names.map((v) => [v, 'Merge ' + v]) : [['', 'Choose seam']],
      merge,
      (v) => {
        merge = v;
      }
    );
    picker.disabled = !names.length;
    root.append(
      description,
      picker,
      button(
        'Cut and merge',
        'applyCut',
        () => {
          const [i, j] = vertices;
          const label = merge;
          try {
            const next = surgery(state, i, j, label);
            vertices = [];
            merge = '';
            selected = null;
            setState(next);
            tell('Cut joined. Read the new boundary word.');
          } catch (err) {
            tell(err.message);
          }
        },
        !names.length
      )
    );
    if (vertices.length === 2 && !names.length)
      tell(
        legal
          ? 'No paired seam crosses this cut. Choose another corner.'
          : 'The corners must be non-neighbors.'
      );
  } else if (mode === 'identify') {
    root.append(
      select(
        'answer',
        'Surface identification',
        [['', 'Choose a surface'], ...spec.choices.map((v) => [v, v])],
        answer,
        (v) => {
          answer = v;
        }
      )
    );
  }
}
function readout(info, blind) {
  const word = byId('word');
  word.replaceChildren();
  for (const e of state.poly.edges) {
    const s = document.createElement('span');
    s.style.color = seamColor(e.label);
    s.textContent = e.label || '·';
    if (e.label && e.dir === -1) {
      const sup = document.createElement('sup');
      sup.textContent = '−1';
      s.append(sup);
    }
    word.append(s, document.createTextNode(' '));
  }
  const stats = byId('stats');
  stats.replaceChildren();
  const fields = blind
    ? [['Classification', 'Hidden']]
    : [
        ['V', info.V],
        ['E', info.E],
        ['F', info.F],
        ['χ', info.chi],
        ['Boundaries', info.B],
        [info.orientable ? 'Genus' : 'Crosscaps', info.orientable ? info.genus : info.crosscaps],
        ['Orientation', info.orientable ? 'Orientable' : 'Non-orientable']
      ];
  for (const [name, value] of fields) {
    const cell = document.createElement('div'),
      label = document.createElement('small'),
      v = document.createElement('b');
    cell.className = 'stat';
    label.textContent = name;
    v.textContent = value;
    cell.append(label, v);
    stats.append(cell);
  }
}
function inspectMesh(info) {
  byId('vertices').textContent =
    'Corner classes  ' + info.cycles.map((ids) => '(' + ids.map((i) => i + 1).join(', ') + ')').join(' ');
  byId('boundary').textContent = info.B
    ? 'Boundary loops by edge  ' +
      info.boundaryCycles.map((ids) => '(' + ids.map((i) => i + 1).join(', ') + ')').join(' ')
    : 'All edges are paired.';
  if (!window.MeshKit) return;
  const mesh = sampleMesh(state.poly, 3, 2);
  const piece = window.MeshKit.analyze(mesh.welded, mesh.samples.length).pieces[0];
  byId('meshCheck').textContent =
    'Triangulated quotient  χ = ' +
    piece.euler +
    ' · ' +
    piece.boundaries +
    ' boundary loops · ' +
    (piece.orientable ? 'orientable' : 'non-orientable');
}
byId('inspection').ontoggle = () => {
  if (byId('inspection').open && chart) inspectMesh(chart.info);
};
function render() {
  const spec = specification(),
    inCampaign = !!spec,
    blind = mode === 'identify' && !solved;
  if (shownPoly !== state.poly) {
    shownPoly = state.poly;
    chart = viewer?.setPolygon(state.poly, projectiveModel) ?? foldChart(state.poly, projectiveModel);
  }
  const info = chart.info;
  byId('inspection').hidden = blind;
  if (!blind && byId('inspection').open) inspectMesh(info);
  byId('sandboxTab').setAttribute('aria-pressed', String(!inCampaign));
  byId('campaignTab').setAttribute('aria-pressed', String(inCampaign));
  byId('progress').textContent = completed.size + '/16';
  byId('presetBox').hidden = inCampaign;
  byId('challenge').hidden = !inCampaign;
  if (spec) {
    byId('actName').textContent =
      'Act ' + (Math.floor(state.level / 4) + 1) + ' · ' + acts[Math.floor(state.level / 4)];
    byId('goalTitle').textContent = spec.title;
    byId('brief').textContent = spec.brief;
    byId('level').value = state.level;
  }
  byId('checking').hidden = !spec;
  byId('next').hidden = !solved;
  byId('check').hidden = solved;
  byId('next').textContent = state.level === 15 ? 'Return to sandbox' : 'Next level →';
  byId('sides').disabled = inCampaign;
  byId('sides').value = state.poly.sides;
  const word = state.poly.edges
    .map((e) => (e.label ? (e.dir === 1 ? e.label : e.label.toUpperCase()) : '.'))
    .join('');
  toolsSelect.value = presets.some(([, w]) => w === word) ? word : '';
  for (const b of toolButtons) {
    b.disabled = inCampaign && b.dataset.mode !== mode;
    b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
  }
  byId('toolHelp').textContent = help[mode];
  byId('undo').disabled = !history.length;
  drawPolygon(
    byId('polygon'),
    state,
    mode,
    { edge: selected, corners: vertices },
    edgeClick,
    cornerClick,
    (i) => viewer?.highlight(i)
  );
  context();
  readout(info, blind);
  byId('projectiveModel').hidden = blind || !chart.antipodal;
  byId('modelName').textContent = blind ? 'Surface hidden' : chart.portals ? info.name : chart.label;
  byId('modelNote').textContent = chart.portals
    ? 'Paired seam portals'
    : byId('model').dataset.renderer === 'projection'
      ? 'Projected mesh'
      : chart.schematic
        ? 'Boundary identifications'
        : 'Drag to rotate';
  byId('modelNote').hidden = blind;
  byId('foldEnd').textContent = blind
    ? 'Folded'
    : chart.portals
      ? 'Seam portals'
      : chart.schematic
        ? 'Cell diagram'
        : 'Welded surface';
  for (const id of ['fold', 'animate', 'viewReset'])
    byId(id).disabled =
      blind || !viewer || (id === 'viewReset' && byId('model').dataset.renderer === 'projection');
  byId('stage').classList.toggle('blind', blind);
  viewer?.setBlind(blind);
}
byId('sandboxTab').onclick = () => {
  if (state.level !== null) sandbox();
};
byId('campaignTab').onclick = () => {
  if (state.level === null) startLevel(activeLevel);
};
byId('level').onchange = (e) => startLevel(Number(e.target.value));
byId('hint').onclick = () => tell(specification().hint);
byId('sides').onchange = (e) => freshSandbox('.'.repeat(Number(e.target.value)));
toolsSelect.onchange = (e) => {
  if (e.target.value) freshSandbox(e.target.value);
  else render();
};
for (const b of toolButtons) b.onclick = () => chooseMode(b.dataset.mode);
byId('undo').onclick = undo;
byId('restart').onclick = () => (state.level === null ? freshSandbox(sandboxWord) : startLevel(state.level));
byId('check').onclick = () => {
  const result = judge(state, answer);
  solved = result.ok;
  if (solved) {
    completed.add(state.level);
    try {
      localStorage.setItem(storageKey, JSON.stringify([...completed]));
    } catch {}
  }
  render();
  tell(result.text);
  if (solved) byId('next').focus({ preventScroll: true });
};
byId('next').onclick = () => {
  if (solved) {
    if (state.level === 15) sandbox();
    else startLevel(state.level + 1);
  }
};
byId('projectiveModel').onchange = (e) => {
  projectiveModel = e.target.value;
  shownPoly = null;
  render();
};
byId('viewReset').onclick = () => viewer?.reset();
byId('fold').oninput = (e) => {
  stop();
  setFold(Number(e.target.value));
};
byId('animate').onclick = () => {
  if (playing) {
    stop();
    return;
  }
  direction = Number(byId('fold').value) === 100 ? -1 : 1;
  byId('animate').textContent = 'Ⅱ';
  byId('animate').setAttribute('aria-pressed', 'true');
  playing = requestAnimationFrame(tick);
};
document.addEventListener('keydown', (e) => {
  if (
    e.key.toLowerCase() === 'z' &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    !['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)
  ) {
    e.preventDefault();
    undo();
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stop();
});
const requested = Number(new URL(location.href).searchParams.get('level'));
if (Number.isInteger(requested) && requested >= 1 && requested <= 16) startLevel(requested - 1);
else render();
import('./quotient-3d.js')
  .then(({ createViewer }) => {
    viewer = createViewer(byId('model'), byId('stage'));
    shownPoly = null;
    render();
    setFold(Number(byId('fold').value));
  })
  .catch(() => {
    byId('fallback').hidden = false;
    byId('fallback').textContent =
      'The folding viewer could not load. The polygon editor and campaign are available.';
  });
