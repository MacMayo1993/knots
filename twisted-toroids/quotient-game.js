import {
  fromWord,
  polygon,
  classifyQuotient,
  cutAndReglue,
  canonicalWord,
  edgePoint,
  traceRay,
  transport
} from './quotient-math.js';
import { levels } from './quotient-data.js';

export const dock = [0, 0];
function newToken() {
  return { point: [...dock], heading: 0, chirality: 1, path: [], crossings: [], atDock: true };
}
export function initial(level = null, word = 'abAB') {
  const spec = levels[level] ?? null;
  return {
    level: spec ? level : null,
    poly: fromWord(spec?.initial ?? word),
    token: newToken(),
    surgeries: 0
  };
}
export function edit(state, edge, kind) {
  const spec = levels[state.level];
  if (spec && spec.mode !== 'build') throw new Error('This challenge uses a fixed polygon.');
  if (!state.poly.edges[edge]) throw new Error('Select an edge.');
  const edges = state.poly.edges.map((e) => ({ ...e })),
    current = edges[edge];
  if (kind === 'flip') current.dir *= -1;
  else {
    const choices = [null, ...'abcd'].filter(
      (label) =>
        label === null || label === current.label || edges.filter((e) => e.label === label).length < 2
    );
    current.label = choices[(choices.indexOf(current.label) + 1) % choices.length];
  }
  return { ...state, poly: polygon(edges), token: newToken() };
}
export function surgery(state, a, b, label) {
  if (state.level !== null && levels[state.level].mode !== 'surgery')
    throw new Error('Choose a surgery challenge or sandbox.');
  return {
    ...state,
    poly: cutAndReglue(state.poly, a, b, label),
    token: newToken(),
    surgeries: state.surgeries + 1
  };
}
export function travel(state, edge = null) {
  const poly = state.poly,
    token = state.token;
  if (state.level !== null && levels[state.level].mode !== 'route')
    throw new Error('Select a routing challenge or sandbox.');
  let heading = token.heading;
  if (edge !== null) {
    if (!poly.edges[edge]) throw new Error('Select a destination edge.');
    const target = edgePoint(poly, edge, 0.5);
    if (Math.hypot(target[0] - token.point[0], target[1] - token.point[1]) < 1e-6)
      throw new Error('Choose another edge or return to the dock.');
    heading = Math.atan2(target[1] - token.point[1], target[0] - token.point[0]);
    // Start on the partner border: aiming along it does not enter the sheet.
    const last = token.crossings.at(-1);
    if (last && !token.atDock && edge === last.to)
      throw new Error('Aim into the polygon before crossing again.');
  }
  const hit = traceRay(poly, token.point, heading);
  if (!hit || hit.corner) throw new Error('This path hits a corner. Choose an edge midpoint.');
  const jump = transport(poly, hit.edge, hit.t, heading, token.chirality);
  if (!jump) throw new Error('That edge is a free boundary. Choose a paired edge.');
  const line = [token.point, edgePoint(poly, hit.edge, hit.t)];
  const crossing = {
    from: hit.edge,
    to: jump.edge,
    label: poly.edges[hit.edge].label,
    flipped: jump.chirality !== token.chirality
  };
  return {
    ...state,
    token: {
      point: jump.point,
      heading: jump.heading,
      chirality: jump.chirality,
      atDock: false,
      path: [...token.path, line],
      crossings: [...token.crossings, crossing]
    }
  };
}
export function returnToDock(state) {
  if (state.token.atDock) return state;
  return {
    ...state,
    token: {
      ...state.token,
      point: [...dock],
      atDock: true,
      path: [...state.token.path, [state.token.point, dock]]
    }
  };
}
export function judge(state, answer = null) {
  const spec = levels[state.level],
    info = classifyQuotient(state.poly);
  if (!spec) return { ok: false, text: 'Choose a campaign level to check a solution.' };
  if (info.pending.length) return { ok: false, text: 'Finish the unmatched seam first.' };
  let ok = false;
  if (spec.mode === 'build') {
    ok = info.name === spec.target;
    if (state.level === 2) ok &&= state.poly.edges.every((e) => e.label === null);
    if (state.level === 12) ok &&= canonicalWord(state.poly) === canonicalWord(fromWord('abcABC'));
  } else if (spec.mode === 'identify') ok = answer === info.name;
  else if (spec.mode === 'surgery')
    ok = state.surgeries === 1 && canonicalWord(state.poly) === canonicalWord(fromWord(spec.targetWord));
  else {
    const t = state.token,
      crossed = t.crossings.map((c) => c.label);
    if (!t.atDock) return { ok: false, text: 'Steer back to the center lock to finish this route.' };
    const proof = !spec.proof || (answer === 'impossible' && info.orientable);
    ok =
      t.chirality === spec.lock &&
      crossed.length >= (spec.min ?? 1) &&
      (spec.flips === undefined || t.crossings.filter((c) => c.flipped).length === spec.flips) &&
      (spec.labels ?? []).every((l) => crossed.includes(l)) &&
      (!spec.checkpoints || crossed.join('') === spec.checkpoints.join('')) &&
      proof;
  }
  return {
    ok,
    text: ok
      ? 'Solved. ' + spec.title + '.'
      : spec.mode === 'route'
        ? 'Check the lock hand, crossings and checkpoints.'
        : spec.mode === 'surgery'
          ? 'The topology agrees. Match the target boundary word.'
          : 'This arrangement does not meet the goal yet.'
  };
}
