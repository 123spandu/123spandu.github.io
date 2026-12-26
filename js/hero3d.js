/* =========================================================
   Hero 3D — an animated network graph.
   Nodes = datasets/jobs, edges = dependencies, pulses = data flowing.
   ========================================================= */
import * as THREE from "three";

const canvas = document.getElementById("hero-canvas");
const hero = document.getElementById("hero");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
} catch (e) {
  canvas.remove(); // no WebGL: the CSS gradient background remains
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x08071a, 0.04);
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 100);
camera.position.set(0, 0, 17);

const root = new THREE.Group();
scene.add(root);
const graph = new THREE.Group();
root.add(graph);

/* ---------- soft circular sprite ---------- */
function makeSprite() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.25, "rgba(255,255,255,0.85)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const sprite = makeSprite();

/* ---------- nodes ---------- */
const isSmall = window.innerWidth < 760;
const N = isSmall ? 90 : 170;
const palette = ["#a78bfa", "#f472b6", "#fb923c", "#facc15", "#4ade80", "#22d3ee", "#60a5fa"].map((c) => new THREE.Color(c));
const nodes = [];
const nodePos = new Float32Array(N * 3);
const nodeCol = new Float32Array(N * 3);

for (let i = 0; i < N; i++) {
  // fibonacci sphere shell with radial jitter -> organic globe of nodes
  const phi = Math.acos(1 - (2 * (i + 0.5)) / N);
  const theta = Math.PI * (1 + Math.sqrt(5)) * i;
  const r = 4.2 + Math.random() * 2.6;
  const v = new THREE.Vector3(
    Math.cos(theta) * Math.sin(phi) * r,
    Math.sin(theta) * Math.sin(phi) * r * 0.85,
    Math.cos(phi) * r
  );
  nodes.push(v);
  nodePos.set([v.x, v.y, v.z], i * 3);
  // colour bands around the globe, blended for smooth transitions
  const band = ((Math.atan2(v.z, v.x) / Math.PI + 1) / 2) * palette.length;
  const c = palette[Math.floor(band) % palette.length].clone().lerp(palette[(Math.floor(band) + 1) % palette.length], band % 1);
  nodeCol.set([c.r, c.g, c.b], i * 3);
}
const nodeGeo = new THREE.BufferGeometry();
nodeGeo.setAttribute("position", new THREE.BufferAttribute(nodePos, 3));
nodeGeo.setAttribute("color", new THREE.BufferAttribute(nodeCol, 3));
const nodeMat = new THREE.PointsMaterial({
  size: 0.36, map: sprite, vertexColors: true, transparent: true, depthWrite: false,
  blending: THREE.AdditiveBlending, sizeAttenuation: true,
});
graph.add(new THREE.Points(nodeGeo, nodeMat));

/* ---------- edges (k-nearest neighbours) ---------- */
const edges = [];
const K = 3;
for (let i = 0; i < N; i++) {
  const d = nodes
    .map((v, j) => ({ j, d: i === j ? Infinity : nodes[i].distanceToSquared(v) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, K);
  d.forEach(({ j, d: dist }) => {
    if (dist < 9 && !edges.some(([a, b]) => (a === j && b === i))) edges.push([i, j]);
  });
}
const edgePos = new Float32Array(edges.length * 6);
const edgeCol = new Float32Array(edges.length * 6);
edges.forEach(([a, b], k) => {
  edgePos.set([nodes[a].x, nodes[a].y, nodes[a].z, nodes[b].x, nodes[b].y, nodes[b].z], k * 6);
  edgeCol.set([nodeCol[a * 3], nodeCol[a * 3 + 1], nodeCol[a * 3 + 2], nodeCol[b * 3], nodeCol[b * 3 + 1], nodeCol[b * 3 + 2]], k * 6);
});
const edgeGeo = new THREE.BufferGeometry();
edgeGeo.setAttribute("position", new THREE.BufferAttribute(edgePos, 3));
edgeGeo.setAttribute("color", new THREE.BufferAttribute(edgeCol, 3));
const edgeMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false });
graph.add(new THREE.LineSegments(edgeGeo, edgeMat));

/* ---------- pulses travelling along edges ---------- */
const P = isSmall ? 40 : 90;
const pulses = Array.from({ length: P }, () => ({ e: Math.floor(Math.random() * edges.length), t: Math.random(), s: 0.004 + Math.random() * 0.01 }));
const pulsePos = new Float32Array(P * 3);
const pulseGeo = new THREE.BufferGeometry();
pulseGeo.setAttribute("position", new THREE.BufferAttribute(pulsePos, 3));
const pulseMat = new THREE.PointsMaterial({
  size: 0.22, map: sprite, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
graph.add(new THREE.Points(pulseGeo, pulseMat));

/* ---------- core: wireframe icosahedron + ring ---------- */
const core = new THREE.Mesh(
  new THREE.IcosahedronGeometry(2.1, 1),
  new THREE.MeshBasicMaterial({ color: 0xf472b6, wireframe: true, transparent: true, opacity: 0.22 })
);
root.add(core);
const coreInner = new THREE.Mesh(
  new THREE.IcosahedronGeometry(1.1, 0),
  new THREE.MeshBasicMaterial({ color: 0xfacc15, wireframe: true, transparent: true, opacity: 0.4 })
);
root.add(coreInner);
const ring = new THREE.Mesh(
  new THREE.TorusGeometry(8.2, 0.012, 8, 220),
  new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.3 })
);
ring.rotation.x = Math.PI / 2.3;
root.add(ring);

/* ---------- background dust ---------- */
const D = isSmall ? 250 : 600;
const dustPos = new Float32Array(D * 3);
for (let i = 0; i < D; i++) dustPos.set([(Math.random() - 0.5) * 60, (Math.random() - 0.5) * 40, (Math.random() - 0.5) * 40 - 10], i * 3);
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 0.06, color: 0xb3b0cc, transparent: true, opacity: 0.5, depthWrite: false }));
scene.add(dust);

/* ---------- layout: graph sits to the right on desktop ---------- */
function layout() {
  const w = hero.clientWidth, h = hero.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  root.position.x = w > 1000 ? 4.6 : w > 760 ? 2.5 : 0;
  root.position.y = w > 760 ? 0 : 1.5;
  root.scale.setScalar(w > 760 ? 1 : 0.8);
}
layout();
window.addEventListener("resize", layout);

/* ---------- interaction ---------- */
const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
window.addEventListener("pointermove", (e) => {
  pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
  pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
});
let scrollP = 0;
window.addEventListener("scroll", () => { scrollP = Math.min(window.scrollY / window.innerHeight, 1.5); }, { passive: true });

let visible = true;
new IntersectionObserver(([en]) => (visible = en.isIntersecting)).observe(hero);

/* ---------- loop ---------- */
const clock = new THREE.Clock();
function frame() {
  requestAnimationFrame(frame);
  if (!visible) return;
  const t = clock.getElapsedTime();
  const speed = reduceMotion ? 0 : 1;

  pointer.x += (pointer.tx - pointer.x) * 0.04;
  pointer.y += (pointer.ty - pointer.y) * 0.04;

  graph.rotation.y = t * 0.06 * speed + pointer.x * 0.35;
  graph.rotation.x = pointer.y * 0.2 + scrollP * 0.4;
  core.rotation.set(t * 0.15 * speed, t * 0.2 * speed, 0);
  coreInner.rotation.set(-t * 0.3 * speed, -t * 0.25 * speed, 0);
  coreInner.scale.setScalar(1 + Math.sin(t * 2) * 0.06 * speed);
  ring.rotation.z = t * 0.05 * speed;
  dust.rotation.y = t * 0.01 * speed;

  // pulses
  {
    for (let i = 0; i < P; i++) {
      const p = pulses[i];
      p.t += p.s * speed;
      if (p.t >= 1) {
        // continue downstream from the edge's end node when possible
        const end = edges[p.e][1];
        const next = edges.findIndex(([a], idx) => a === end && idx !== p.e && Math.random() < 0.7);
        p.e = next >= 0 ? next : Math.floor(Math.random() * edges.length);
        p.t = 0;
      }
      const [a, b] = edges[p.e];
      const A = nodes[a], B = nodes[b];
      pulsePos[i * 3] = A.x + (B.x - A.x) * p.t;
      pulsePos[i * 3 + 1] = A.y + (B.y - A.y) * p.t;
      pulsePos[i * 3 + 2] = A.z + (B.z - A.z) * p.t;
    }
    pulseGeo.attributes.position.needsUpdate = true;
  }

  // scroll: pull camera back & fade
  camera.position.z = 17 + scrollP * 7;
  camera.position.y = -scrollP * 2;
  camera.lookAt(0, 0, 0);
  const fade = Math.max(0, 1 - scrollP * 0.8);
  nodeMat.opacity = fade;
  edgeMat.opacity = 0.3 * fade;
  pulseMat.opacity = fade;

  renderer.render(scene, camera);
}
frame();
