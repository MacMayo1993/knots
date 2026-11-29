import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const vertexShader = `
varying vec3 vNormal;
varying vec3 vView;
varying vec3 vObject;
void main() {
  vObject = position;
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  vView = -p.xyz;
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * p;
}`;
// Ceramic-ish shading. Donuts get frosting on their front face, with sprinkles.
const fragmentShader = `
uniform vec3 colorA;
uniform vec3 colorB;
uniform float mixing;
uniform float frosting;
uniform float shine;
varying vec3 vNormal;
varying vec3 vView;
varying vec3 vObject;
float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
void main() {
  vec3 n = normalize(vNormal);
  if (!gl_FrontFacing) n = -n;
  vec3 v = normalize(vView);
  vec3 key = normalize(vec3(-0.45, 0.8, 0.55)), fill = normalize(vec3(0.75, -0.15, 0.45));
  vec3 base = mix(colorA, colorB, mixing);
  float edge = 0.04 + 0.035 * sin(9.0 * atan(vObject.y, vObject.x)) + 0.02 * sin(23.0 * atan(vObject.y, vObject.x));
  float iced = frosting * smoothstep(edge - 0.015, edge + 0.015, vObject.z);
  vec3 cell = floor(vObject * 48.0);
  float h = hash(cell);
  vec3 sprinkle = h > 0.975 ? vec3(0.98, 0.95, 0.55) : h > 0.95 ? vec3(0.45, 0.78, 0.95) : h > 0.925 ? vec3(0.98, 0.98, 0.98) : vec3(0.96, 0.52, 0.7);
  base = mix(base, sprinkle, iced);
  float diffuse = max(dot(n, key), 0.0) + 0.32 * max(dot(n, fill), 0.0);
  float gloss = mix(shine, 0.85, iced);
  float spec = pow(max(dot(n, normalize(key + v)), 0.0), mix(18.0, 70.0, gloss)) * (0.15 + 0.55 * gloss);
  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  vec3 color = base * (0.3 + 0.78 * diffuse) + spec + rim * vec3(0.32, 0.42, 0.45);
  gl_FragColor = vec4(color, 1.0);
}`;

export function createView(canvas, stage) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch {
    canvas.dataset.renderer = 'none';
    return null;
  }
  canvas.dataset.renderer = 'webgl';
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60),
    group = new THREE.Group(),
    controls = new OrbitControls(camera, canvas);
  scene.add(group);
  camera.position.set(1.5, 1.7, 5.6);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.minDistance = 3;
  controls.maxDistance = 12;
  controls.target.set(0, 0, 0);
  controls.update();
  const uniforms = {
    colorA: { value: new THREE.Color() },
    colorB: { value: new THREE.Color() },
    mixing: { value: 0 },
    frosting: { value: 0 },
    shine: { value: 0.35 }
  };
  const mesh = new THREE.Mesh(
    new THREE.BufferGeometry(),
    new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, side: THREE.DoubleSide })
  );
  mesh.frustumCulled = false;
  group.add(mesh);
  const centre = new THREE.Vector3();
  let frame = 0,
    settled = false;
  function requestDraw() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function draw() {
    frame = 0;
    const w = stage.clientWidth,
      h = stage.clientHeight;
    if (!w || !h) return;
    const ratio = renderer.getPixelRatio();
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio))
      renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // Follow the shape's centre so it stays framed as it moves.
    group.position.lerp(centre, settled ? 1 : 0.25);
    settled = group.position.distanceToSquared(centre) < 1e-6;
    const moving = controls.update();
    renderer.render(scene, camera);
    if (!settled || moving) requestDraw();
  }
  controls.addEventListener('change', requestDraw);
  new ResizeObserver(requestDraw).observe(stage);
  function restyle(look) {
    uniforms.colorA.value.set(look.from);
    uniforms.colorB.value.set(look.to);
    uniforms.mixing.value = look.t;
    uniforms.frosting.value = look.frosting;
    uniforms.shine.value = look.shine;
    requestDraw();
  }
  function show({ positions, indices }, look) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    if (!geometry.boundingBox.isEmpty()) {
      geometry.boundingBox.getCenter(centre).negate();
      if (!mesh.geometry.attributes.position) group.position.copy(centre);
    }
    mesh.geometry.dispose();
    mesh.geometry = geometry;
    settled = false;
    restyle(look);
  }
  return { show, restyle };
}
