import * as THREE from 'three';
import { faces, stickers, byId, antipode, routeFor } from './trefoil-stickers.mjs';

export function makeStickerView(canvas, camera, onSelect) {
  const group = new THREE.Group();
  const tile = new THREE.PlaneGeometry(0.625, 0.625);
  const border = new THREE.EdgesGeometry(tile);
  const pickable = [];
  const tileMaterials = new Map();
  const z = new THREE.Vector3(0, 0, 1);
  const ring = new THREE.RingGeometry(0.07, 0.095, 32);
  const selectedRing = new THREE.MeshBasicMaterial({ color: 0xffcb58, side: THREE.DoubleSide, depthTest: false });
  const otherRing = new THREE.MeshBasicMaterial({ color: 0x67e8f9, side: THREE.DoubleSide, depthTest: false });
  const markers = Array.from({ length: 6 }, () => {
    const mesh = new THREE.Mesh(ring, otherRing);
    mesh.renderOrder = 3;
    group.add(mesh);
    return mesh;
  });
  const endpoints = new Float32Array(6);
  const chordGeo = new THREE.BufferGeometry();
  chordGeo.setAttribute('position', new THREE.BufferAttribute(endpoints, 3));
  chordGeo.setAttribute('lineDistance', new THREE.BufferAttribute(new Float32Array(2), 1));
  const chord = new THREE.Line(chordGeo, new THREE.LineDashedMaterial({
    color: 0xffcb58, dashSize: 0.08, gapSize: 0.05, transparent: true, opacity: 0.9, depthTest: false
  }));
  chord.renderOrder = 2;
  group.add(chord);
  for (const face of faces) {
    const outline = new THREE.LineBasicMaterial({ color: face.color, transparent: true, opacity: 0.5 });
    const rotation = new THREE.Quaternion().setFromUnitVectors(z, new THREE.Vector3(...face.normal));
    for (const sticker of stickers.filter(s => s.face === face)) {
      const mat = new THREE.MeshBasicMaterial({
        color: face.color, side: THREE.DoubleSide, transparent: true, opacity: 0.07, depthWrite: false
      });
      const mesh = new THREE.Mesh(tile, mat);
      mesh.position.fromArray(sticker.thirds).divideScalar(3);
      mesh.quaternion.copy(rotation);
      mesh.add(new THREE.LineSegments(border, outline));
      mesh.userData.sticker = sticker;
      tileMaterials.set(sticker.id, mat);
      group.add(mesh);
      pickable.push(mesh);
    }
  }

  const select = document.getElementById('sticker-face'), grid = document.getElementById('sticker-grid');
  for (const face of faces) select.add(new Option(face.name + ' (' + face.id + ')', face.id));
  select.onchange = () => onSelect(byId.get(select.value + active.id.slice(1)));
  const buttons = Array.from({ length: 9 }, (_, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.onclick = () => onSelect(byId.get(select.value + (i+1)));
    grid.appendChild(button);
    return button;
  });
  const ray = new THREE.Raycaster();
  let press = null, active;
  canvas.addEventListener('pointerdown', e => {
    press = e.isPrimary && e.button === 0 && group.visible && group.parent.visible ? [e.clientX,e.clientY] : null;
  });
  canvas.addEventListener('pointermove', e => {
    if (press && Math.hypot(e.clientX - press[0], e.clientY - press[1]) > 5) press = null;
  });
  canvas.addEventListener('pointercancel', () => { press = null; });
  canvas.addEventListener('pointerup', e => {
    if (!press) return;
    press = null;
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(
      2*(e.clientX - rect.left)/rect.width - 1, 1 - 2*(e.clientY - rect.top)/rect.height
    ), camera);
    const hit = ray.intersectObjects(pickable, false)[0];
    if (hit) onSelect(hit.object.userData.sticker);
  });

  function update(sticker) {
    active = sticker;
    const opposite = antipode(sticker), route = routeFor(sticker);
    select.value = sticker.face.id;
    document.getElementById('scramble-link').href = 'scramble-threads.html?tile=' + sticker.id;
    buttons.forEach((button,i) => {
      button.textContent = sticker.face.id + (i+1);
      button.setAttribute('aria-pressed', String(button.textContent === sticker.id));
    });
    for (const [id, mat] of tileMaterials) {
      mat.opacity = id === sticker.id || id === opposite.id ? 0.39 : 0.07;
    }
    route.forEach((s,i) => {
      const marker = markers[i];
      marker.position.fromArray(s.thirds).divideScalar(3);
      marker.quaternion.setFromUnitVectors(z, new THREE.Vector3(...s.face.normal));
      const picked = s === sticker || s === opposite;
      marker.material = picked ? selectedRing : otherRing;
      marker.scale.setScalar(picked ? 1.6 : 1);
    });
    chordGeo.attributes.position.setXYZ(0, ...sticker.thirds.map(x => x/3));
    chordGeo.attributes.position.setXYZ(1, ...opposite.thirds.map(x => x/3));
    chordGeo.attributes.position.needsUpdate = true;
    chordGeo.computeBoundingSphere();
    chordGeo.attributes.lineDistance.setX(1, 2*Math.hypot(...sticker.thirds)/3);
    chordGeo.attributes.lineDistance.needsUpdate = true;
    const pair = sticker.id + ' ↔ ' + opposite.id;
    document.getElementById('pair-readout').textContent = pair + ' · ' + sticker.kind + ' stickers';
    document.getElementById('sticker-legend').textContent = pair + ' · gold marks the antipodal pair';
    document.getElementById('cycle-info').textContent = 'Six sticker visits · ' + [...route, route[0]].map(s => s.id).join(' → ');
    canvas.setAttribute('aria-label', 'Trefoil through six sticker centers. Selected pair ' + pair);
  }
  return { group, update };
}
