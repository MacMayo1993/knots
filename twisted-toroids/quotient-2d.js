import { corners } from './quotient-math.js';

const ns = 'http://www.w3.org/2000/svg';
const palette = ['#c95a32', '#157572', '#8a56a0', '#877119', '#4769b2', '#aa4970'];
export function seamColor(label) {
  if (!label) return '#829185';
  return palette[(label.charCodeAt(0) - 97 + palette.length) % palette.length];
}
const screen = ([x, y]) => [210 + 121 * x, 150 - 121 * y];
function svg(tag, attrs, content) {
  const node = document.createElementNS(ns, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (content !== undefined) node.textContent = content;
  return node;
}
function control(node, action, label, handler) {
  node.setAttribute('data-action', action);
  node.setAttribute('role', 'button');
  node.setAttribute('tabindex', '0');
  node.setAttribute('aria-label', label);
  node.addEventListener('click', handler);
  node.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handler(e);
    }
  });
}
const line = (a, b) => 'M' + a.join(',') + ' L' + b.join(',');
function marker(point, label, color) {
  const [x, y] = point;
  const g = svg('g', { transform: 'translate(' + x + ' ' + y + ')', 'pointer-events': 'none' });
  g.append(
    svg('circle', { r: 10, fill: '#f8f8f1', stroke: color, 'stroke-width': 1.5 }),
    svg('text', { 'text-anchor': 'middle', y: 4, fill: color, 'font-size': 11, 'font-weight': 700 }, label)
  );
  return g;
}

export function drawPolygon(root, state, mode, selection, onEdge, onCorner, inspect) {
  const active = document.activeElement;
  const focus = root.contains(active) ? [active.dataset.action, active.dataset.id] : null;
  const points = corners(state.poly.sides).map(screen);
  const sheet = svg('polygon', {
    points: points.map((p) => p.join(',')).join(' '),
    fill: '#e7eee0',
    stroke: '#a3afa0'
  });
  root.replaceChildren(sheet);
  state.poly.edges.forEach(({ id, label, dir }) => {
    const a = points[id],
      b = points[(id + 1) % points.length],
      color = seamColor(label);
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]),
      dx = (b[0] - a[0]) / length,
      dy = (b[1] - a[1]) / length;
    const nx = -dy,
      ny = dx,
      x = (a[0] + b[0]) / 2,
      y = (a[1] + b[1]) / 2;
    const edge = svg('g', { class: 'edge-target', 'data-id': id });
    edge.append(
      svg('path', {
        d: line(a, b),
        stroke: color,
        'stroke-width': selection.edge === id ? 6 : 4,
        'stroke-dasharray': label ? 'none' : '6 5'
      }),
      svg('rect', {
        class: 'edge-hit',
        x: -length / 2,
        y: -8,
        width: length,
        height: 24,
        fill: 'transparent',
        transform: 'translate(' + x + ' ' + y + ') rotate(' + (Math.atan2(dy, dx) * 180) / Math.PI + ')'
      }),
      svg(
        'text',
        {
          x: x + 17 * nx,
          y: y + 17 * ny + 5,
          'text-anchor': 'middle',
          fill: color,
          'font-size': label ? 18 : 12,
          'font-family': 'Georgia,serif',
          'font-style': 'italic'
        },
        label || '·'
      )
    );
    control(edge, 'edge', 'Edge ' + (id + 1) + ', ' + (label || 'free'), () => onEdge(id, false));
    edge.addEventListener('pointerenter', () => inspect(id));
    edge.addEventListener('focus', () => inspect(id));
    if (mode === 'build')
      edge.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        onEdge(id, true);
      });
    root.append(edge);
    const angle = (Math.atan2(dy * dir, dx * dir) * 180) / Math.PI;
    const arrow = svg('g', {
      class: 'arrow-target',
      'data-id': id,
      transform: 'translate(' + (x - 13 * nx) + ' ' + (y - 13 * ny) + ') rotate(' + angle + ')'
    });
    arrow.append(
      svg('rect', { x: -16, y: -11, width: 32, height: 22, rx: 6, fill: 'transparent' }),
      svg('path', {
        d: 'M-10 0 H8 M3 -4.5 L9 0 L3 4.5',
        stroke: color,
        'stroke-width': 2.4,
        fill: 'none',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round'
      })
    );
    if (mode === 'build') control(arrow, 'arrow', 'Flip edge ' + (id + 1), () => onEdge(id, true));
    else arrow.setAttribute('pointer-events', 'none');
    root.append(arrow);
  });
  if (mode === 'surgery' && selection.corners.length === 2) {
    root.append(
      svg('path', {
        d: line(...selection.corners.map((i) => points[i])),
        stroke: '#244e42',
        'stroke-width': 2,
        'stroke-dasharray': '5 4',
        'pointer-events': 'none'
      })
    );
  }
  points.forEach((pt, i) => {
    const selected = selection.corners.includes(i);
    if (mode === 'surgery') {
      const corner = svg('g', { class: 'corner-target', 'data-id': i });
      const [x, y] = pt;
      corner.append(
        svg('circle', {
          cx: x,
          cy: y,
          r: 13,
          fill: selected ? '#244e42' : '#fffdf4',
          stroke: '#426a52',
          'stroke-width': 2
        }),
        svg(
          'text',
          { x, y: y + 4, 'text-anchor': 'middle', 'font-size': 12, fill: selected ? 'white' : '#284737' },
          String(i + 1)
        )
      );
      control(corner, 'corner', 'Corner ' + (i + 1), () => onCorner(i));
      root.append(corner);
    } else
      root.append(svg('circle', { cx: pt[0], cy: pt[1], r: 3, fill: '#344e43', 'pointer-events': 'none' }));
  });
  if (mode === 'route') {
    const token = state.token;
    for (const [a, b] of token.path)
      root.append(
        svg('path', {
          d: line(screen(a), screen(b)),
          stroke: '#a06f25',
          'stroke-width': 2,
          'stroke-dasharray': '4 3',
          'pointer-events': 'none'
        })
      );
    root.append(marker(screen([0, 0]), '◎', '#94732e'));
    const [x, y] = screen(token.point);
    const key = svg('g', {
      transform: 'translate(' + x + ' ' + y + ')',
      'pointer-events': 'none',
      'aria-label': token.chirality === 1 ? 'Right-handed key' : 'Left-handed key'
    });
    key.append(
      svg('circle', { r: 9, fill: '#274b41' }),
      svg(
        'text',
        {
          y: 4,
          transform: 'scale(' + token.chirality + ' 1)',
          'text-anchor': 'middle',
          'font-weight': 800,
          'font-size': 12,
          fill: 'white'
        },
        'R'
      )
    );
    root.append(key);
  }
  if (focus)
    root
      .querySelector('[data-action="' + focus[0] + '"][data-id="' + focus[1] + '"]')
      ?.focus({ preventScroll: true });
}
