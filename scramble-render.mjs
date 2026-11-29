import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { bindStickerPicking, contactColor, pairColor, stickerWidth, touchedStickers } from './trefoil-contacts.mjs';
import { stickers, routeFor } from './trefoil-stickers.mjs';
import {
  home,
  pairs,
  facePoint,
  trailPoint,
  shellRadius,
  coreArc,
  samplesPerTurn,
  sampleRoute,
  projectedCrossings,
} from './scramble-math.mjs';

const up = new THREE.Vector3(0, 1, 0),
  z = new THREE.Vector3(0, 0, 1);
const vec = (p) => new THREE.Vector3(...p);
const material = (color, glow = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.55, emissive: color, emissiveIntensity: glow });

// Parallel-transport the cross section along a sampled polyline. Indexed quads
// give each time sample an exact draw-range boundary for forward and reverse replay.
function tube(points, radius, sides = 6) {
  const vertices = [],
    normals = [],
    indices = [];
  let normal = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < points.length; i++) {
    const tangent = vec(points[Math.min(i + 1, points.length - 1)])
      .sub(vec(points[Math.max(0, i - 1)]))
      .normalize();
    if (Math.abs(tangent.dot(normal)) > 0.98)
      normal = Math.abs(tangent.x) < 0.8 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
    normal.addScaledVector(tangent, -normal.dot(tangent)).normalize();
    const binormal = new THREE.Vector3().crossVectors(tangent, normal);
    for (let j = 0; j < sides; j++) {
      const angle = (2 * Math.PI * j) / sides,
        n = normal.clone().multiplyScalar(Math.cos(angle)).addScaledVector(binormal, Math.sin(angle));
      normals.push(n.x, n.y, n.z);
      vertices.push(...points[i].map((x, k) => x + radius * n.getComponent(k)));
      if (i) {
        const a = (i - 1) * sides + j,
          b = (i - 1) * sides + ((j + 1) % sides);
        indices.push(a, b, a + sides, b, b + sides, a + sides);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setIndex(indices);
  return g;
}

export function createView(host, onPick) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  host.append(renderer.domElement);
  renderer.domElement.setAttribute('aria-label', 'Orbit the cube with a pointer or touch');
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
  camera.position.set(3.6, 2.65, 4.0);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.minDistance = 3.2;
  controls.maxDistance = 11;
  controls.addEventListener('change', () => {
    draw();
    scheduleCount();
  });
  scene.add(new THREE.HemisphereLight(0xe3f7ff, 0x8293ac, 1.8));
  const lamp = new THREE.DirectionalLight(0xfff0d3, 2.1);
  lamp.position.set(3, 5, 4);
  scene.add(lamp);
  const cage = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(2, 2, 2)),
    new THREE.LineBasicMaterial({ color: 0xa3b7c7, transparent: true, opacity: 0.6 }),
  );
  scene.add(cage);
  const colors = [0x49b8c7, 0xbb7c9f, 0x6e92df, 0x79b59e, 0xc89a80, 0x9c8cc4];
  const yarn = colors.map((c) => material(c, 0.13)),
    gold = material(0xffc144, 0.36),
    routeMat = material(0x57ddde, 0.32);
  const badge = (color, opacity) => new THREE.MeshBasicMaterial({
    color, side: THREE.DoubleSide, transparent: true, opacity, depthWrite: false, toneMapped: false
  });
  const markerGeo = new THREE.PlaneGeometry(stickerWidth, stickerWidth);
  const border = new THREE.EdgesGeometry(markerGeo);
  const pairFill = badge(pairColor,.56), contactFill = badge(contactColor,.39);
  const pairOutline = new THREE.LineBasicMaterial({color:pairColor,toneMapped:false});
  const contactOutline = new THREE.LineBasicMaterial({color:contactColor,toneMapped:false});
  const dots = stickers.map(s => {
    const basic = badge(s.face.color,.42), quiet = badge(s.face.color,.06);
    const o = new THREE.Mesh(markerGeo, basic);
    o.userData = {sticker:s, basic, quiet};
    const outline = new THREE.LineSegments(border,contactOutline);
    outline.visible = false;
    o.add(outline);
    scene.add(o);
    return o;
  });
  const beadGeo = new THREE.SphereGeometry(0.046, 12, 10);
  const beads = Array.from({ length: 6 }, () => {
    const o = new THREE.Mesh(beadGeo, gold);
    scene.add(o);
    return o;
  });
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 6),
    delta = new THREE.Vector3();
  function segment(mesh, a, b, r) {
    delta.fromArray(b).sub(vec(a));
    const len = delta.length();
    mesh.visible = len > 1e-7;
    if (!mesh.visible) return;
    mesh.position.fromArray(a).addScaledVector(delta, 0.5);
    mesh.quaternion.setFromUnitVectors(up, delta.multiplyScalar(1 / len));
    mesh.scale.set(r, len, r);
  }
  let clock,
    selected,
    mode,
    solo,
    cache,
    bundle,
    strands = [],
    cores = [],
    knot,
    knotKey = '';
  let knotPoints = [],
    time = 0,
    moving = false,
    countTimer;
  const readout = document.getElementById('cross-count');
  const contactReadout = document.getElementById('scramble-contacts');
  bindStickerPicking(renderer.domElement,camera,dots,()=>mode==='trefoil',onPick);

  function scheduleCount() {
    clearTimeout(countTimer);
    if (!clock) return;
    if (moving) {
      readout.textContent = 'pause to count';
      return;
    }
    countTimer = setTimeout(() => {
      let points = knotPoints;
      if (mode === 'pairs') {
        const [a, b] = pairs[selected],
          last = Math.floor(time * samplesPerTurn);
        const path = (i) => [
          ...cache[i].slice(0, last + 1),
          trailPoint(clock, i, time),
          facePoint(clock, i, time),
        ];
        points = [
          ...path(a).reverse(),
          ...Array.from({ length: 19 }, (_, k) => coreArc(selected, k / 18)),
          ...path(b),
        ];
      }
      const scratch = new THREE.Vector3();
      const projected = points.map((p) => {
        scratch.fromArray(p).project(camera);
        return [scratch.x, scratch.y];
      });
      readout.textContent = String(projectedCrossings(projected, mode === 'trefoil'));
    }, 120);
  }
  function build(timeline, index) {
    if (clock !== timeline) {
      cache = stickers.map((_, i) =>
        Array.from({ length: timeline.moves.length * samplesPerTurn + 1 }, (_, k) =>
          trailPoint(timeline, i, k / samplesPerTurn),
        ),
      );
    }
    clock = timeline;
    selected = index;
    if (bundle) {
      scene.remove(bundle);
      for (const s of strands) s.history.geometry.dispose();
      for (const c of cores) c.geometry.dispose();
    }
    bundle = new THREE.Group();
    scene.add(bundle);
    strands = [];
    cores = [];
    pairs.forEach((pair, n) => {
      const chosen = n === selected,
        mat = chosen ? gold : yarn[n % yarn.length],
        radius = chosen ? 0.018 : 0.007;
      const points = Array.from({ length: 19 }, (_, k) => coreArc(n, k / 18));
      const core = new THREE.Mesh(tube(points, radius), mat);
      bundle.add(core);
      cores.push(core);
      for (const i of pair) {
        const history = new THREE.Mesh(tube(cache[i], radius), mat),
          tip = new THREE.Mesh(cyl, mat),
          tail = new THREE.Mesh(cyl, mat);
        bundle.add(history, tip, tail);
        strands.push({ i, n, radius, history, tip, tail });
      }
    });
    knotKey = '';
  }
  function update(timeline, index, view, isolate, t, playing) {
    moving = playing;
    time = t;
    if (timeline !== clock || selected !== index) build(timeline, index);
    mode = view;
    solo = isolate;
    bundle.visible = mode === 'pairs';
    const whole = Math.floor(t),
      f = t - whole,
      sample = Math.floor(t * samplesPerTurn);
    const projected = stickers.map((s, i) => facePoint(clock, i, t));
    dots.forEach((o, i) => {
      const slot = clock.frames[whole].pos[i];
      const start = stickers[slot].face.normal;
      o.scale.setScalar(mode === 'trefoil' ? 1 : 0.145 / stickerWidth);
      o.position.fromArray(projected[i]);
      o.quaternion.setFromUnitVectors(z, vec(start));
      if (f) {
        const m = clock.moves[whole],
          axis = ['col', 'row', 'depth'].indexOf(m.axis),
          a = new THREE.Vector3().setComponent(axis, 1);
        if (Math.sign(home[slot][axis]) + 1 === m.sliceIndex) {
          o.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(a, (m.dir * f * Math.PI) / 2));
        }
      }
    });
    const pair = pairs[index],
      visits = routeFor(stickers[pair[0]]).map((s) => stickers.indexOf(s));
    beads.forEach((o, k) => {
      const id = mode === 'pairs' ? pair[k] : visits[k];
      o.visible = id !== undefined;
      if (o.visible) {
        o.position.fromArray(projected[id]);
        o.material = pair.includes(id) ? gold : routeMat;
      }
    });
    if (bundle.visible) {
      cores.forEach((c, n) => (c.visible = !solo || n === index));
      const r = shellRadius(t, clock.moves.length);
      for (const s of strands) {
        const show = !solo || s.n === index;
        s.history.visible = show;
        s.tip.visible = show;
        s.tail.visible = show;
        if (!show) continue;
        s.history.geometry.setDrawRange(0, sample * 36);
        const at = projected[s.i],
          inner = at.map((x) => x * r);
        segment(s.tip, cache[s.i][sample], inner, s.radius);
        segment(s.tail, inner, at, s.radius);
      }
    }
    if (knot) knot.visible = mode === 'trefoil';
    const routeKey = t + '/' + playing;
    if (mode === 'trefoil' && knotKey !== routeKey) {
      const offset = stickers[pair[0]].offset;
      const points = sampleRoute(offset, clock, t, playing);
      knotPoints = points;
      if (knot) {
        knot.geometry.dispose();
        knot.geometry = tube(points, 0.01);
      } else {
        knot = new THREE.Mesh(tube(points, 0.01), routeMat);
        scene.add(knot);
      }
      knotKey = routeKey;
    }
    const trefoilVisible = mode === 'trefoil';
    const contacts = trefoilVisible ? touchedStickers(knot, dots) : null;
    for (let i=0; i<dots.length; i++) {
      const tile = dots[i], hit = contacts?.has(stickers[i].id), picked = pair.includes(i);
      tile.material = !trefoilVisible ? tile.userData.basic : picked ? pairFill : hit ? contactFill : tile.userData.quiet;
      tile.renderOrder = trefoilVisible && hit ? 1 : 0;
      tile.children[0].visible = Boolean(hit);
      if (hit) tile.children[0].material = picked ? pairOutline : contactOutline;
    }
    contactReadout.hidden = !trefoilVisible;
    if (trefoilVisible) {
      const label = 'Touched stickers (' + contacts.size + ', home labels) · ' + [...contacts].join(', ');
      if (contactReadout.textContent !== label) contactReadout.textContent = label;
    }
    draw();
    scheduleCount();
  }
  function draw() {
    renderer.render(scene, camera);
  }
  new ResizeObserver(() => {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.fov = THREE.MathUtils.radToDeg(
      2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(19)) / Math.min(1, camera.aspect)),
    );
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    draw();
    scheduleCount();
  }).observe(host);
  controls.update();
  return { update };
}
