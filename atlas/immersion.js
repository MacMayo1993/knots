import { surfaceMesh, immersion, disk, doubleSegments } from './projective-math.js';
import { diagram } from './drawing.js';
const cache = new Map();
function modelData(name) {
  if (!cache.has(name)) {
    const mesh = surfaceMesh(name);
    const curves =
      name === 'crosscap'
        ? [0, 1, 2].map((axis) => [-1, 1].map((sign) => [0, 1, 2].map((i) => (i === axis ? 1.55 * sign : 0))))
        : doubleSegments(surfaceMesh(name, 12, 13));
    cache.set(name, { mesh, curves });
  }
  return cache.get(name);
}
export function mountImmersion(container) {
  const surface = container.querySelector('canvas'),
    fallback = document.createElement('canvas');
  fallback.setAttribute('aria-label', 'Rotatable projected surface');
  container.append(fallback);
  let name = 'crosscap',
    point = [1, 0, 0],
    path = [],
    highlight = true,
    yaw = 0.55,
    pitch = 0.28,
    three = null,
    frame = 0;
  function project([x, y, z]) {
    const h = Math.sin(yaw) * x + Math.cos(yaw) * z;
    return [
      (Math.cos(yaw) * x - Math.sin(yaw) * z) * 0.62,
      (Math.cos(pitch) * y - Math.sin(pitch) * h) * 0.62
    ];
  }
  function draw() {
    frame = 0;
    const { mesh, curves } = modelData(name),
      p = immersion(name, ...disk(point));
    if (three) {
      three.draw(p);
      return;
    }
    const d = diagram(fallback),
      ps = mesh.points.map(project);
    for (let i = 0; i < mesh.indices.length; i += 3) {
      const [a, b, c] = mesh.indices.slice(i, i + 3);
      d.line([ps[a], ps[b], ps[c]], '#80c7b740', 0.65);
    }
    if (highlight) for (const l of curves) d.line(l.map(project), '#ffb669', 2);
    if (path.length)
      d.line(
        path.map((q) => project(immersion(name, ...disk(q)))),
        '#f5e3a4',
        2
      );
    d.token(project(p));
  }
  function redraw() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  let drag;
  container.addEventListener('pointerdown', (e) => {
    drag = [e.clientX, e.clientY];
    container.setPointerCapture(e.pointerId);
  });
  container.addEventListener('pointermove', (e) => {
    if (!drag) return;
    yaw += (e.clientX - drag[0]) * 0.012;
    pitch += (e.clientY - drag[1]) * 0.012;
    drag = [e.clientX, e.clientY];
    redraw();
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
    container.addEventListener(ev, () => {
      drag = null;
    });
  container.addEventListener('keydown', (e) => {
    const shift = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12] }[
      e.key
    ];
    if (shift) {
      e.preventDefault();
      yaw += shift[0];
      pitch += shift[1];
      redraw();
    }
  });
  new ResizeObserver(redraw).observe(container);
  surface.hidden = true;
  container.dataset.renderer = 'projection';
  import('../twisted-toroids/vendor/three/three.module.js')
    .then((T) => {
      let renderer;
      try {
        renderer = new T.WebGLRenderer({ canvas: surface, alpha: true, antialias: true });
      } catch {
        return;
      }
      const scene = new T.Scene(),
        group = new T.Group(),
        cam = new T.PerspectiveCamera(32, 1, 0.1, 20);
      scene.add(group);
      cam.position.z = 6.5;
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      const skin = new T.MeshPhongMaterial({
        color: 0x64bcae,
        emissive: 0x10272c,
        specular: 0xbee9d4,
        shininess: 52,
        side: T.DoubleSide,
        transparent: true,
        opacity: 0.7,
        depthWrite: false
      });
      const body = new T.Mesh(new T.BufferGeometry(), skin),
        seams = new T.LineSegments(
          new T.BufferGeometry(),
          new T.LineBasicMaterial({ color: 0xffa85f, depthTest: false, transparent: true })
        ),
        trail = new T.Line(
          new T.BufferGeometry(),
          new T.LineBasicMaterial({ color: 0xffdf7b, depthTest: false, transparent: true })
        ),
        marker = new T.Mesh(
          new T.SphereGeometry(0.071, 14, 10),
          new T.MeshBasicMaterial({ color: 0xffdf88, depthTest: false, transparent: true })
        );
      group.add(body, seams, trail, marker);
      seams.renderOrder = 2;
      trail.renderOrder = 3;
      marker.renderOrder = 4;
      scene.add(new T.HemisphereLight(0xe4fff2, 0x334851, 1.8));
      const sun = new T.DirectionalLight(0xffe3b0, 2.2);
      sun.position.set(3, 4, 5);
      scene.add(sun);
      let current = '',
        previousPath = null;
      const geo = (points) =>
        new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(points.flat(), 3));
      function replace(obj, g) {
        obj.geometry.dispose();
        obj.geometry = g;
      }
      three = {
        draw(p) {
          if (current !== name) {
            const { curves } = modelData(name),
              mesh = surfaceMesh(name, 24, 30),
              g = geo(mesh.points);
            g.setIndex(mesh.indices);
            g.computeVertexNormals();
            replace(body, g);
            replace(seams, geo(curves.flat()));
            current = name;
            previousPath = null;
          }
          if (previousPath !== path) {
            replace(trail, geo(path.map((q) => immersion(name, ...disk(q)))));
            previousPath = path;
          }
          const w = container.clientWidth,
            h = container.clientHeight;
          if (!w || !h) return;
          if (
            surface.width !== Math.floor(w * renderer.getPixelRatio()) ||
            surface.height !== Math.floor(h * renderer.getPixelRatio())
          )
            renderer.setSize(w, h, false);
          cam.aspect = w / h;
          cam.updateProjectionMatrix();
          group.rotation.set(pitch, -yaw, 0, 'XYZ');
          seams.visible = highlight;
          trail.visible = path.length > 1;
          marker.position.fromArray(p);
          renderer.render(scene, cam);
        }
      };
      surface.hidden = false;
      fallback.hidden = true;
      container.dataset.renderer = 'webgl';
      redraw();
    })
    .catch(() => {
      redraw();
    });
  return (model, lift, show, loop) => {
    name = model;
    point = lift;
    highlight = show;
    path = loop;
    redraw();
  };
}
