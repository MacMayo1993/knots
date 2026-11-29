export const ink = '#27354a',
  teal = '#146e68',
  rust = '#af4d30',
  gray = '#68767b',
  grid = '#d7dbd1',
  gold = '#cb983d';
function dimensions(c) {
  const r = c.getBoundingClientRect(),
    w = r.width,
    h = r.height;
  return { w, h, k: Math.min(w / 3.6, h / 2.4), cx: w / 2, cy: h / 2 };
}
export function pointer(c, e) {
  const { k, cx, cy } = dimensions(c),
    r = c.getBoundingClientRect();
  return [(e.clientX - r.left - cx) / k, (cy - e.clientY + r.top) / k];
}
export function diagram(c) {
  const { w, h, k, cx, cy } = dimensions(c),
    dpr = Math.min(devicePixelRatio || 1, 2);
  c.width = Math.round(w * dpr);
  c.height = Math.round(h * dpr);
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const pixel = ([x, y]) => [cx + k * x, cy - k * y];
  function line(points, color = ink, width = 1.5, dash = []) {
    ctx.beginPath();
    let move = true;
    for (const p of points) {
      if (!p) {
        move = true;
        continue;
      }
      const xy = pixel(p);
      if (move) ctx.moveTo(...xy);
      else ctx.lineTo(...xy);
      move = false;
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  function circle(p, r, fill, stroke, width = 1.5) {
    ctx.beginPath();
    ctx.arc(...pixel(p), r * k, 0, Math.PI * 2);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.lineWidth = width;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }
  function poly(points, fill) {
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(...pixel(p)) : ctx.moveTo(...pixel(p))));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function label(p, text, color = ink, size = 12, align = 'center') {
    ctx.fillStyle = color;
    ctx.font = size + 'px system-ui';
    ctx.textAlign = align;
    ctx.fillText(text, ...pixel(p));
  }
  function token(p, sign = 1) {
    circle(p, 0.094, '#fff5db', rust, 2);
    ctx.save();
    ctx.translate(...pixel(p));
    ctx.scale(sign, 1);
    ctx.fillStyle = rust;
    ctx.textAlign = 'center';
    ctx.font = 'bold 12px system-ui';
    ctx.fillText('F', 0, 4);
    ctx.restore();
  }
  return { line, circle, poly, label, token, ctx, k, w, h, pixel };
}
export const sample = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
export function strokes(points, threshold = 0.65) {
  const result = [];
  let prev;
  for (const p of points) {
    if (!p || (prev && Math.hypot(p[0] - prev[0], p[1] - prev[1]) > threshold)) result.push(null);
    if (p) result.push(p);
    prev = p;
  }
  return result;
}
