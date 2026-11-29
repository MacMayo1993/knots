import { fromWord, cutAndReglue, classifyQuotient } from '../twisted-toroids/quotient-math.js';
export function ball(q, a) {
  const x = Math.cos(a),
    y = Math.sin(a),
    m = Math.max(Math.abs(x), Math.abs(y));
  const n = q === 0 ? m : m * (Math.pow(Math.abs(x) / m, 1 / q) + Math.pow(Math.abs(y) / m, 1 / q)) ** q;
  return [x / n, y / n];
}
export function preimage(lo, hi, cubic = false) {
  if (cubic) return [[Math.cbrt(lo), Math.cbrt(hi)]];
  if (hi <= 0) return [];
  const a = Math.sqrt(Math.max(0, lo)),
    b = Math.sqrt(hi);
  return lo < 0
    ? [[-b, b]]
    : [
        [-b, -a],
        [a, b]
      ];
}
export function stereo(x, y) {
  const d = 1 + x * x + y * y;
  return [(2 * x) / d, (2 * y) / d, 1 - 2 / d];
}
export function distance(p, blobs) {
  return Math.min(...blobs.map((b) => Math.max(0, Math.hypot(p[0] - b[0], p[1] - b[1]) - b[2])));
}
export function height(p, a, b) {
  const x = distance(p, a),
    y = distance(p, b);
  return x / (x + y);
}
export function iterate(p, c, k, angle) {
  const x = p[0] - c[0],
    y = p[1] - c[1],
    a = Math.cos(angle),
    b = Math.sin(angle);
  return [c[0] + k * (a * x - b * y), c[1] + k * (b * x + a * y)];
}
export const inverse = (c) => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase());
export function reduceWord(word) {
  const stack = [];
  for (const c of word) {
    if (stack.at(-1) === inverse(c)) stack.pop();
    else stack.push(c);
  }
  return stack.join('');
}
export const surgeries = [
  [1, 5, 'a'],
  [0, 2, 'c'],
  [1, 3, 'b']
];
export function dyck(step) {
  let p = fromWord('abABcc');
  for (const m of surgeries.slice(0, step)) p = cutAndReglue(p, ...m);
  return { poly: p, info: classifyQuotient(p) };
}
