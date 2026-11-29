import * as THREE from 'three';
import { faces, stickers, byId, antipode, routeFor } from './trefoil-stickers.mjs';

import { bindStickerPicking, contactColor, pairColor, stickerWidth, touchedStickers } from './trefoil-contacts.mjs';

export function makeStickerView(canvas, camera, onSelect) {
  const group = new THREE.Group();
  const tile = new THREE.PlaneGeometry(stickerWidth, stickerWidth);
  const border = new THREE.EdgesGeometry(tile);
  const pickable = [];
  const contactBorder = new THREE.LineBasicMaterial({color: contactColor, toneMapped: false});
  const pairBorder = new THREE.LineBasicMaterial({color: pairColor, toneMapped: false});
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
        color: face.color, side: THREE.DoubleSide, transparent: true, opacity: 0.07, depthWrite: false, toneMapped: false
      });
      const mesh = new THREE.Mesh(tile, mat);
      mesh.position.fromArray(sticker.thirds).divideScalar(3);
      mesh.quaternion.copy(rotation);
      mesh.add(new THREE.LineSegments(border, outline));
      mesh.userData.sticker = sticker;
      mesh.userData.outline = outline;
      group.add(mesh);
      pickable.push(mesh);
    }
  }

  const select = document.getElementById('sticker-face'), grid = document.getElementById('sticker-grid');
  for (const face of faces) select.add(new Option(face.name + ' (' + face.id + ')', face.id));
  select.onchange = updateGrid;
  const buttons = Array.from({ length: 9 }, (_, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.onclick = () => onSelect(byId.get(select.value + (i+1)));
    grid.appendChild(button);
    return button;
  });
  let active, contacts;
  bindStickerPicking(canvas, camera, pickable, () => group.visible && group.parent.visible, s => {
    select.value = s.face.id;
    onSelect(s);
  });

  function updateGrid() {
    const other = antipode(active);
    buttons.forEach((button,i) => {
      const id = select.value + (i+1);
      const hit = contacts.has(id), pair = id === active.id || id === other.id;
      button.textContent = id;
      button.setAttribute('aria-pressed', String(id === active.id));
      button.dataset.contact = String(hit);
      button.dataset.pair = String(pair);
      button.setAttribute('aria-description', pair ? 'Selected antipodal pair' : hit ? 'Touched by the trefoil' : 'Clear of the trefoil');
    });
  }

  function update(sticker, tube) {
    if (sticker !== active) select.value = sticker.face.id;
    active = sticker;
    const opposite = antipode(sticker), route = routeFor(sticker);
    contacts = touchedStickers(tube, pickable);
    document.getElementById('scramble-link').href = 'scramble-threads.html?tile=' + sticker.id;
    updateGrid();
    for (const mesh of pickable) {
      const tile = mesh.userData.sticker, picked = tile === sticker || tile === opposite;
      const hit = contacts.has(tile.id), mat = mesh.material;
      mat.color.setHex(picked ? pairColor : hit ? contactColor : tile.face.color);
      mat.opacity = picked ? 0.64 : hit ? 0.46 : 0.055;
      mesh.children[0].material = picked ? pairBorder : hit ? contactBorder : mesh.userData.outline;
      mesh.renderOrder = hit ? 1 : 0;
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
    const labels = [...contacts].join(', ');
    document.getElementById('contact-readout').textContent = 'Touched tiles (' + contacts.size + ') · ' + labels;
    document.getElementById('sticker-legend').textContent = pair + ' · gold pair · cyan also touched';
    document.getElementById('cycle-info').textContent = 'Six sticker visits · ' + [...route, route[0]].map(s => s.id).join(' → ');
    canvas.setAttribute('aria-label', 'Selected pair ' + pair + '. Tiles touched by the trefoil: ' + labels);
  }
  return { group, update };
}
