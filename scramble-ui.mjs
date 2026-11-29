import { stickers } from './trefoil-stickers.mjs';
import { invertWormScramble } from './vendor/worm-3/engine.mjs';
import { maxTurns, pairs, parseMoves, makeTimeline, moveName, randomMoves } from './scramble-math.mjs';
import { createView } from './scramble-render.mjs';

const el = (id) => document.getElementById(id);
const url = new URL(location.href);
let view;
try {
  view = createView(el('scene'), sticker => {
    selected = pairs.findIndex(pair => pair.includes(stickers.indexOf(sticker)));
    el('pair').value = String(selected);
    render();
    share();
  });
  el('graphics').hidden = true;
} catch {
  el('graphics').textContent =
    '3D graphics are unavailable. You can still replay moves and inspect the sticker positions below.';
}
let timeline,
  cursor = 0,
  selected = 0,
  mode = 'pairs',
  playing = false,
  raf = 0,
  last = null;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const example = "R U R' U'";
pairs.forEach(([a, b], i) => {
  el('pair').add(new Option(stickers[a].id + ' ↔ ' + stickers[b].id + ' · ' + stickers[a].kind, String(i)));
});
const requestedTile = url.searchParams.get('tile') || 'F3';
selected = Math.max(
  0,
  pairs.findIndex((pair) => pair.some((i) => stickers[i].id === requestedTile)),
);
el('pair').value = String(selected);
if (url.searchParams.get('view') === 'trefoil') mode = 'trefoil';
function share() {
  const u = new URL(location.href);
  u.searchParams.set('moves', timeline.moves.map(moveName).join(' '));
  u.searchParams.set('step', String(Math.floor(cursor)));
  u.searchParams.set('tile', stickers[pairs[selected][0]].id);
  if (mode === 'trefoil') u.searchParams.set('view', mode);
  else u.searchParams.delete('view');
  history.replaceState(null, '', u);
}
let lastCaption = '';
function render() {
  const total = timeline.moves.length,
    step = Math.floor(cursor),
    f = cursor - step;
  const frame = timeline.frames[step],
    next = timeline.frames[Math.min(step + 1, total)];
  const [a, b] = pairs[selected],
    start = stickers[a].id + ' ↔ ' + stickers[b].id;
  el('bundle').setAttribute('aria-pressed', String(mode === 'pairs'));
  el('trefoil').setAttribute('aria-pressed', String(mode === 'trefoil'));
  el('model-note').textContent =
    mode === 'pairs'
      ? 'Read from the solved core outward. Gold joins the selected pair through its turn history.'
      : 'Tap a tile to follow its trefoil. Gold marks your pair and cyan lights every other tile the tube touches.';
  el('solo').disabled = mode !== 'pairs';
  el('intact').textContent = frame.intact + ' / 27';
  el('travel').textContent = (frame.travel + f * (next.travel - frame.travel)).toFixed(1) + ' widths';
  const landing = stickers[frame.pos[a]].id + ' and ' + stickers[frame.pos[b]].id;
  const caption =
    'After ' + step + ' turns, ' + stickers[a].id + ' and ' + stickers[b].id + ' occupy ' + landing + '.';
  if (lastCaption !== caption) {
    el('landing').textContent = caption;
    lastCaption = caption;
  }
  const turn = f
    ? 'Turning ' + moveName(timeline.moves[step])
    : step
      ? moveName(timeline.moves[step - 1])
      : 'Start';
  el('stage-step').textContent = turn + ' · ' + step + '/' + total;
  el('stage-pair').textContent = start;
  el('progress').textContent = step + ' of ' + total;
  el('timeline').value = String(step);
  el('previous').disabled = cursor === 0;
  el('next').disabled = cursor === total;
  el('inverse').disabled = step === 0 || 2 * step > maxTurns;
  el('inverse').title =
    2 * step > maxTurns ? 'Choose an earlier step to fit the inverse within ' + maxTurns + ' turns.' : '';
  el('play').disabled = total === 0;
  el('play').textContent = playing ? 'Pause' : cursor === total && total ? 'Replay' : 'Play';
  el('pair-link').href = 'pierced-trefoil-cube.html?view=stickers&tile=' + stickers[a].id;
  view?.update(timeline, selected, mode, el('solo').checked, cursor, playing);
}
function halt() {
  playing = false;
  cancelAnimationFrame(raf);
  raf = 0;
}
function seek(t) {
  halt();
  cursor = Math.max(0, Math.min(t, timeline.moves.length));
  render();
  share();
}
function install(moves, step) {
  timeline = makeTimeline(moves);
  el('timeline').max = String(moves.length);
  el('timeline').disabled = !moves.length;
  el('word').value = moves.map(moveName).join(' ');
  el('error').hidden = true;
  seek(step);
}
function report(error) {
  el('error').textContent = error.message;
  el('error').hidden = false;
}
function tick(now) {
  if (!playing) return;
  // Pause elapsed time while the tab is hidden. Reduced-motion uses discrete turns.
  const dt = last === null ? 0 : Math.min(Math.max(0, now - last), 100);
  last = now;
  continuous = Math.min(continuous + dt / 660, timeline.moves.length);
  if (continuous >= timeline.moves.length) {
    seek(timeline.moves.length);
    return;
  }
  const next = reduced ? Math.floor(continuous) : continuous;
  if (cursor !== next) {
    cursor = next;
    render();
  }
  raf = requestAnimationFrame(tick);
}
let continuous = 0;
el('play').onclick = () => {
  if (playing) {
    seek(Math.round(cursor));
    return;
  }
  if (cursor >= timeline.moves.length) cursor = 0;
  continuous = cursor;
  playing = true;
  last = null;
  render();
  raf = requestAnimationFrame(tick);
};
el('timeline').oninput = (e) => seek(Number(e.target.value));
el('previous').onclick = () => seek(Math.ceil(cursor) - 1);
el('next').onclick = () => seek(Math.floor(cursor) + 1);
el('pair').onchange = (e) => {
  selected = Number(e.target.value);
  render();
  share();
};
el('solo').onchange = render;
for (const [id, name] of [
  ['bundle', 'pairs'],
  ['trefoil', 'trefoil'],
]) {
  el(id).onclick = () => {
    mode = name;
    render();
    share();
  };
}
el('apply').onclick = () => {
  try {
    const moves = parseMoves(el('word').value);
    install(moves, moves.length);
  } catch (e) {
    report(e);
  }
};
el('inverse').onclick = () => {
  const prefix = timeline.moves.slice(0, Math.floor(cursor));
  install([...prefix, ...invertWormScramble(prefix)], prefix.length);
  el('play').click();
};
el('random').onclick = () => {
  install(randomMoves(), 0);
  el('play').click();
};
const supplied = url.searchParams.get('moves') ?? example;
try {
  const moves = parseMoves(supplied);
  const step = url.searchParams.has('step') ? Number(url.searchParams.get('step')) : moves.length;
  install(moves, Number.isInteger(step) ? step : moves.length);
} catch (e) {
  install([], 0);
  el('word').value = supplied;
  report(e);
}
