// Effects as closed-form functions of time (no simulation state), so frames can be drawn in any order.
import * as THREE from 'three';
import { clamp, E, lerp, rng, hash } from './util.js';
import { canvasTex } from './stage.js';
import { starGeo, heartGeo, gemGeo } from './props.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const flake = () => canvasTex(128, 128, (g) => { g.strokeStyle = '#fff'; g.lineWidth = 9; g.lineCap = 'round'; g.translate(64, 64); for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 50); g.moveTo(0, 30); g.lineTo(14, 43); g.moveTo(0, 30); g.lineTo(-14, 43); g.stroke(); } });
const puffTex = (c1, c2, ed) => canvasTex(256, 256, (g) => { const lobes = (r) => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.4, x = 128 + Math.cos(a) * r * 0.62, y = 128 + Math.sin(a) * r * 0.62; g.moveTo(x + r * 0.5, y); g.arc(x, y, r * 0.5, 0, 7); } g.moveTo(128 + r * 0.6, 128); g.arc(128, 128, r * 0.6, 0, 7); g.fill(); }; g.fillStyle = ed; lobes(112); g.fillStyle = c1; lobes(101); g.globalCompositeOperation = 'source-atop'; g.filter = 'blur(9px)'; g.strokeStyle = c2; g.lineWidth = 17; for (const [a, b] of [[3.6, 4.6], [4.8, 5.6], [2.9, 3.4]]) { g.beginPath(); g.arc(128, 128, 82, a, b); g.stroke(); } });
const bellTex = () => canvasTex(256, 128, (g) => { g.fillStyle = '#ffc21a'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#5a2c10'; g.fillRect(0, 56, 256, 14); g.fillStyle = '#1b0f16'; for (const x of [40, 104, 168, 232]) { g.beginPath(); g.arc(x, 98, 12, 0, 7); g.fill(); } });

// Torn scraps of coloured paper.
const scrapGeo = () => { const s = new THREE.Shape(); [[-0.12, -0.05], [-0.03, -0.09], [0.08, -0.07], [0.13, 0.02], [0.07, 0.09], [-0.04, 0.07], [-0.13, 0.06]].forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); return new THREE.ShapeGeometry(s); };
const drawn = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); s.closePath(); return new THREE.ShapeGeometry(s); };
const petalGeo = () => { const s = new THREE.Shape(); s.moveTo(0, -0.11); s.quadraticCurveTo(0.12, 0, 0, 0.11); s.quadraticCurveTo(-0.12, 0, 0, -0.11); return new THREE.ShapeGeometry(s, 8); };
const noteGeo = () => { const s = new THREE.Shape(); s.absellipse(-0.05, -0.13, 0.085, 0.062, 0, Math.PI * 2); const q = drawn([[0.005, -0.13], [0.035, -0.13], [0.035, 0.1], [0.14, 0.03], [0.14, 0.09], [0.035, 0.18], [0.005, 0.18]]), h = new THREE.ShapeGeometry(s, 12), P = [...h.toNonIndexed().attributes.position.array, ...q.toNonIndexed().attributes.position.array], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g; };
const batGeo = () => drawn([[0, 0.03], [0.05, 0.09], [0.07, 0.04], [0.2, 0.1], [0.32, 0.02], [0.22, 0.02], [0.17, -0.05], [0.1, -0.01], [0, -0.09], [-0.1, -0.01], [-0.17, -0.05], [-0.22, 0.02], [-0.32, 0.02], [-0.2, 0.1], [-0.07, 0.04], [-0.05, 0.09]]);
const ghostGeo = () => { const s = new THREE.Shape(); s.absarc(0, 0.05, 0.11, Math.PI, 0, true); s.lineTo(0.11, -0.14); s.lineTo(0.055, -0.09); s.lineTo(0, -0.14); s.lineTo(-0.055, -0.09); s.lineTo(-0.11, -0.14); s.closePath(); return new THREE.ShapeGeometry(s, 10); };
const flat = () => new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), shine = () => new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide });
const facet = (k) => { const m = k.mat('#fff', { rough: 0.6 }); m.flatShading = true; return m; };
// Bits that drift through the whole scene. m: how they move.
export const AIR = {
  embers: { n: 46, geo: () => new THREE.IcosahedronGeometry(0.035), mat: shine, m: 'up', v: 0.75 }, bubbles: { n: 26, geo: () => new THREE.SphereGeometry(0.09, 12, 10), mat: () => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.42, depthWrite: false }), m: 'up', v: 0.7 }, fireflies: { n: 30, geo: () => new THREE.SphereGeometry(0.035, 8, 6), mat: shine, m: 'float', v: 1, blink: true }, sparkle: { n: 34, geo: () => drawn(Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4, r = i % 2 ? 0.022 : 0.1; return [Math.cos(a) * r, Math.sin(a) * r]; })), mat: shine, m: 'float', v: 0.5, blink: true, face: true }, stars: { n: 26, geo: () => drawn(Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4, r = i % 2 ? 0.025 : 0.1; return [Math.cos(a) * r, Math.sin(a) * r]; })), mat: shine, m: 'float', v: 0.35, blink: true, face: true },
  dust: { n: 34, geo: () => new THREE.CircleGeometry(0.022, 8), mat: () => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6, depthWrite: false }), m: 'side', v: 0.45, face: true }, ghosts: { n: 9, geo: ghostGeo, mat: () => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }), m: 'up', v: 0.4, face: true, size: 1.6 }, notes: { n: 16, geo: noteGeo, mat: flat, m: 'up', v: 0.6, face: true, size: 1.25 }, pixels: { n: 26, geo: () => new THREE.PlaneGeometry(0.075, 0.075), mat: flat, m: 'up', v: 0.55, face: true },
  petals: { n: 30, geo: petalGeo, mat: flat, m: 'down', v: 0.75 }, leaves: { n: 22, geo: petalGeo, mat: flat, m: 'down', v: 0.8, size: 1.25 }, confetti: { n: 34, geo: () => new THREE.PlaneGeometry(0.1, 0.065), mat: flat, m: 'down', v: 0.95 }, snow: { n: 70, geo: () => new THREE.CircleGeometry(0.045, 10), mat: flat, m: 'down', v: 0.85, face: true },
};
function drift(e, seed) {
  const K = AIR[e.kind] || AIR.dust, R = rng(seed), n = Math.max(1, Math.round((e.count ?? K.n) * (e.density ?? 1))), cols = e.colors || ['#ffffff'], im = new THREE.InstancedMesh(K.geo(), K.mat(), n), C = new THREE.Color(), O = new THREE.Object3D(), W = e.wide ? 6.5 : 3.4, H = 6.4; im.frustumCulled = false;
  // Nothing drifts right in front of the lens or across the face: the middle lane is kept clear near the camera.
  const P = Array.from({ length: n }, (_, i) => { im.setColorAt(i, C.set(cols[i % cols.length])); const z = lerp(-4.2, 2.2, R()); let x = lerp(-W, W, R()); if (z > 0.2 && Math.abs(x) < 0.75) x += x < 0 ? -0.75 : 0.75; return { x, y: R() * H, z, s: (0.6 + R() * 0.8) * (K.size ?? 1) * (e.scale ?? 1), v: 0.6 + R() * 0.8, p: R() * 6.3, ax: new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize() }; });
  return { obj: im, update(t) { const tau = t - (e.t ?? 0) + 20; im.visible = t >= (e.t ?? 0) && (e.end === undefined || t < e.end); if (!im.visible) return; P.forEach((p, i) => { const d = tau * K.v * p.v; let x = p.x + Math.sin(t * 0.9 * p.v + p.p) * 0.28, y = p.y, k = 1; if (K.m === 'up') y = (p.y + d) % H; else if (K.m === 'down') y = H - ((p.y + d) % H); else if (K.m === 'side') { x = ((((p.x + d + W) % (2 * W)) + 2 * W) % (2 * W)) - W; y = p.y + Math.sin(t + p.p) * 0.12; } else { x = p.x + Math.sin(t * 0.7 * K.v + p.p) * 0.4; y = p.y * 0.85 + Math.cos(t * 0.9 * K.v + p.p * 2) * 0.35; } k = clamp(y / 0.5) * clamp((H - y) / 0.6); if (K.blink) k *= 0.35 + 0.65 * Math.abs(Math.sin(t * 2.1 * p.v + p.p)); O.position.set(x, y, p.z); if (K.face) O.rotation.set(0, 0, Math.sin(t * 1.3 + p.p) * 0.3); else O.quaternion.setFromAxisAngle(p.ax, p.p + t * 2.2 * p.v); O.scale.setScalar(Math.max(1e-4, p.s * k)); O.updateMatrix(); im.setMatrixAt(i, O.matrix); }); im.instanceMatrix.needsUpdate = true; } };
}
export const KIND = {
  rocks: { n: 24, geo: () => new THREE.IcosahedronGeometry(0.16), mat: facet, colors: ['#6d6478', '#8a7f94'], v: 7, up: 1.15, drag: 0.5, g: 14, spin: 7, life: 2.6, floor: true, size: [0.45, 1.35], shadow: true },
  sticks: { n: 9, geo: () => new THREE.CylinderGeometry(0.055, 0.055, 0.42, 14), mat: (k) => k.mat('#fff'), colors: ['#e0321f', '#f04a30', '#c8281a'], v: 6.4, up: 1.4, drag: 0.5, g: 12, spin: 9, life: 2.8, floor: true, size: [0.75, 1.25], shadow: true },
  petals: { n: 54, geo: petalGeo, mat: flat, colors: ['#ffb3cc', '#ffffff'], v: 7, up: 1.1, drag: 2.6, g: 2.4, spin: 6, life: 3.4, size: [0.8, 1.7] },
  leaves: { n: 40, geo: petalGeo, mat: flat, colors: ['#8ad05a', '#5cb04a'], v: 7, up: 1.1, drag: 2.4, g: 3, spin: 6, life: 3, size: [1, 2] },
  notes: { n: 20, geo: noteGeo, mat: flat, colors: ['#ff6ab8', '#6ae0ff', '#ffe24a'], v: 5.6, up: 1.2, drag: 2.2, g: -0.4, spin: 1, life: 2.2, size: [0.9, 1.9], shrink: true, face: true },
  bats: { n: 13, geo: batGeo, mat: flat, colors: ['#1c1430', '#3a2a5a'], v: 6.4, up: 1.3, drag: 1.6, g: -1.8, spin: 1, life: 2, size: [0.9, 1.7], shrink: true, face: true },
  pixels: { n: 46, geo: () => new THREE.BoxGeometry(0.11, 0.11, 0.11), mat: () => new THREE.MeshBasicMaterial(), colors: ['#3ff0ff', '#ff3fb0', '#ffe24a'], v: 8, up: 1, drag: 1.8, g: 6, spin: 0, life: 2, floor: true, size: [0.5, 1.4], shrink: true },
  bolts: { n: 22, geo: () => new THREE.CylinderGeometry(0.09, 0.09, 0.09, 6), mat: (k) => k.mat('#fff', { rough: 0.35 }), colors: ['#c8d0dc', '#ffc93a', '#8a94a8'], v: 6.8, up: 1.3, drag: 0.5, g: 13, spin: 10, life: 3, floor: true, bounce: 0.35, size: [0.7, 1.4], shadow: true },
  bubbles: { n: 32, geo: () => new THREE.SphereGeometry(0.12, 14, 10), mat: () => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6, depthWrite: false }), colors: ['#d8ffff', '#8ae8ff'], v: 5.4, up: 1.1, drag: 2.4, g: -1.2, spin: 0, life: 2, size: [0.5, 1.7], shrink: true },
  crystals: { n: 20, geo: () => gemGeo(0.17), mat: (k) => { const m = k.mat('#fff', { rough: 0.2, noFreeze: true }); m.flatShading = true; return m; }, colors: ['#bff0ff', '#ffffff', '#7ad0f5'], v: 6.6, up: 1.3, drag: 1.1, g: 8, spin: 5, life: 2.6, floor: true, size: [0.6, 1.4], shadow: true },
  snowballs: { n: 22, geo: () => new THREE.SphereGeometry(0.13, 14, 10), mat: (k) => k.mat('#fff', { noFreeze: true }), colors: ['#ffffff', '#e4f6ff'], v: 6, up: 1.1, drag: 0.7, g: 12, spin: 0, life: 2, floor: true, size: [0.5, 1.5], shadow: true },
  spikes: { n: 26, geo: () => new THREE.ConeGeometry(0.05, 0.36, 8), mat: (k) => k.mat('#fff'), colors: ['#7ad05a', '#b8f07a'], v: 10, up: 0.8, drag: 2.6, g: 5, spin: 0, life: 1.3, size: [0.7, 1.3], shrink: true, align: true },
  candies: { n: 24, geo: () => new THREE.SphereGeometry(0.13, 16, 12), mat: (k) => k.mat('#fff', { rough: 0.25 }), colors: ['#ff5f9a', '#4ac8e8', '#ffe24a', '#8a5ae0'], v: 6.2, up: 1.4, drag: 0.6, g: 12, spin: 4, life: 3.4, floor: true, bounce: 0.45, size: [0.6, 1.3], shadow: true },
  popcorns: { n: 36, geo: () => new THREE.IcosahedronGeometry(0.095, 1), mat: facet, colors: ['#fff3c4', '#ffe08a', '#ffffff'], v: 6.6, up: 1.5, drag: 0.9, g: 10, spin: 8, life: 3, floor: true, size: [0.6, 1.4], shadow: true },
  cards: { n: 18, geo: () => new THREE.PlaneGeometry(0.2, 0.3), mat: flat, colors: ['#ffffff', '#c04ae0', '#ffd23f'], v: 7.4, up: 1.2, drag: 2.3, g: 2.6, spin: 9, life: 2.8, size: [0.8, 1.3] },
  scraps: { n: 34, geo: scrapGeo, mat: () => new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), colors: ['#e5381f', '#ffd23f', '#fffdf6', '#46c595'], v: 8.5, up: 1.1, drag: 2.5, g: 3.6, spin: 7, life: 3.4, size: [0.55, 1.7] },
  confetti: { n: 170, geo: () => new THREE.PlaneGeometry(0.15, 0.1), mat: () => new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), colors: ['#ffd21a', '#ff2f7e', '#24d6d0', '#ffffff', '#ff9a1a', '#b46cff'], v: 11, up: 1.15, drag: 2.3, g: 3.4, spin: 9, life: 9, size: [0.7, 1.5] },
  debris: { n: 22, geo: () => new RoundedBoxGeometry(0.24, 0.24, 0.24, 2, 0.03), mat: (k) => k.mat('#fff'), colors: ['#8a5f86', '#6b4670', '#cdb4ea'], v: 6.2, up: 0.9, drag: 0.5, g: 15, spin: 8, life: 1.7, floor: true, size: [0.35, 1.1], shadow: true },
  gems: { n: 18, geo: () => gemGeo(0.22), mat: (k) => { const m = k.mat('#fff', { rough: 0.25, emissive: '#6a0fc0', ei: 0.5 }); m.flatShading = true; return m; }, colors: ['#c832ff', '#ff3fd0', '#8a2bff'], v: 6.4, up: 1.4, drag: 1.4, g: 6.2, spin: 4, life: 3.2, floor: true, size: [0.7, 1.4], shadow: true },
  bells: { n: 16, geo: () => new THREE.SphereGeometry(0.2, 18, 14), mat: (k) => k.mat('#fff', { map: bellTex(), rough: 0.35 }), colors: ['#ffffff'], v: 5.2, up: 1.2, drag: 0.5, g: 12, spin: 6, life: 9, floor: true, bounce: 0.5, size: [0.6, 1.15], shadow: true },
  coins: { n: 22, geo: () => new THREE.CylinderGeometry(0.17, 0.17, 0.05, 20), mat: (k) => k.mat('#fff', { rough: 0.3, emissive: '#a06a00', ei: 0.4 }), colors: ['#ffd02a', '#ffbe10'], v: 6.5, up: 1.6, drag: 0.6, g: 13, spin: 10, life: 6, floor: true, bounce: 0.4, size: [0.8, 1.3], shadow: true },
  stars: { n: 16, geo: () => starGeo(0.17), mat: () => new THREE.MeshBasicMaterial(), colors: ['#ffe24a', '#fff6c0', '#ffc01a'], v: 7.5, up: 0.7, drag: 3.2, g: 1.6, spin: 5, life: 1.2, size: [0.6, 1.5], shrink: true },
  hearts: { n: 14, geo: () => heartGeo(0.15), mat: () => new THREE.MeshBasicMaterial(), colors: ['#ff3a6a', '#ff7aa0', '#ff1a4a'], v: 3.4, up: 1.3, drag: 2.2, g: -1.6, spin: 1.2, life: 1.9, size: [0.7, 1.5], shrink: true, face: true },
  sparks: { n: 34, geo: () => new THREE.BoxGeometry(0.045, 0.3, 0.045), mat: () => new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), colors: ['#fff2a0', '#ffc24a', '#ffffff'], v: 12, up: 0.7, drag: 4.6, g: 5, spin: 0, life: 0.5, size: [0.6, 1.4], shrink: true, align: true },
  embers: { n: 40, geo: () => new THREE.IcosahedronGeometry(0.05), mat: () => new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), colors: ['#ff8a2a', '#ffc24a', '#ff4a1a'], v: 2.2, up: 1.7, drag: 0.7, g: -1.4, spin: 0, life: 2.4, size: [0.6, 1.6], shrink: true, spread: 2.6 },
  smoke: { n: 12, puff: ['#efe6ff', '#ffffff', '#b9a4d8'], v: 3.3, up: 0.35, drag: 3, g: -0.5, spin: 0.7, life: 0.75, size: [0.5, 1.15] },
  splash: { n: 30, geo: () => new THREE.SphereGeometry(0.1, 10, 8), mat: (k) => k.mat('#fff', { rough: 0.2, noFreeze: true }), colors: ['#bff4ff', '#ffffff', '#7fdcf5'], v: 6.5, up: 1.1, drag: 0.7, g: 14, spin: 2, life: 1, floor: true, size: [0.5, 1.6], shrink: true },
};

// Where every piece of a burst flies and when it touches the floor (p.tl). burst() draws them, landings() tells the mixer.
function pieces(e, kind, seed) {
  const K = KIND[kind], R = rng(seed), n = Math.max(1, Math.round((e.count ?? K.n) * (e.density ?? 1))), at = e.at || [0, 1, 0], pw = e.power ?? 1, sc = e.scale ?? 1, cols = e.colors || K.colors || ['#ffffff'], P = [];
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, r = Math.sqrt(R()), v = K.v * pw * (0.45 + 0.75 * R()), up = K.up * (0.55 + 0.75 * R()), sp = e.spread ?? K.spread ?? 0.15;
    const p = { x: at[0] + (R() - 0.5) * sp * 2, y: at[1], z: at[2] + (R() - 0.5) * sp, vx: Math.cos(a) * r * v * 0.62, vy: up * v * 0.72, vz: Math.sin(a) * r * v * 0.55, ax: new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), w: (R() - 0.5) * 2 * K.spin, ph: R() * 6.3, s: lerp(K.size[0], K.size[1], R()) * sc, c: cols[Math.floor(R() * cols.length)], life: K.life * (0.75 + 0.5 * R()) };
    const y = (t) => p.y + ((p.vy + K.g / K.drag) / K.drag) * (1 - Math.exp(-K.drag * t)) - (K.g * t) / K.drag; p.fy = y;
    if (K.floor) { const fl = 0.1 * p.s; let lo = 0.02, hi = 8; for (let k = 0; k < 30; k++) { const mid = (lo + hi) / 2; if (y(mid) > fl || mid < (p.vy > 0 ? 0.08 : 0)) lo = mid; else hi = mid; } p.tl = hi; p.fl = fl; }
    P.push(p);
  }
  return P;
}
function burst(kit, e, kind, seed) {
  const K = KIND[kind], P = pieces(e, kind, seed), n = P.length;
  const pos = (p, t) => { let q = t, yy; if (K.floor && t > p.tl) { const d = t - p.tl, b = K.bounce ?? 0.22, per = 0.42 * Math.sqrt(b / 0.3); yy = p.fl + Math.abs(Math.sin((d / per) * Math.PI)) * b * Math.exp(-d * 3.4); q = p.tl + ((1 - Math.exp(-3 * d)) / 3) * 0.5; } else yy = p.fy(t); const k = (1 - Math.exp(-K.drag * q)) / K.drag; return [p.x + p.vx * k, yy, p.z + p.vz * k, q]; };
  const O = new THREE.Object3D(), C = new THREE.Color();
  if (K.puff) {
    const tx = puffTex(...(e.colors || K.puff)), g = new THREE.Group(); P.forEach(() => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false })); m.renderOrder = 5; g.add(m); });
    return { obj: g, update(t) { const tau = t - e.t; g.visible = tau >= 0 && tau < K.life * 1.3; if (!g.visible) return; P.forEach((p, i) => { const m = g.children[i], u = tau / p.life, q = pos(p, tau), z = p.s * lerp(0.5, 1.5, E.out(clamp(u))); m.visible = u < 1; m.position.set(q[0], Math.max(z * 0.46, q[1]), q[2]); m.scale.setScalar(z); m.material.opacity = clamp((1 - u) * 2.2); m.material.rotation = p.ph + p.w * tau; }); } };
  }
  const im = new THREE.InstancedMesh(K.geo(), K.mat(kit), n); im.frustumCulled = false; im.castShadow = !!K.shadow; P.forEach((p, i) => im.setColorAt(i, C.set(p.c)));
  return { obj: im, update(t) {
    const tau = t - e.t; im.visible = tau >= 0 && tau < K.life * 1.3; if (!im.visible) return;
    P.forEach((p, i) => {
      const q = pos(p, tau), u = tau / p.life; let s = u >= 1 ? 0 : p.s * clamp(tau / 0.05); if (K.shrink) s *= 1 - E.in(clamp(u)); else if (u > 0.85) s *= clamp((1 - u) / 0.15); O.position.set(q[0], q[1], q[2]);
      if (K.align) { const h = pos(p, tau + 0.02), d = new THREE.Vector3(h[0] - q[0], h[1] - q[1], h[2] - q[2]).normalize(); O.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); } else if (K.face) O.rotation.set(0, Math.sin(p.ph + tau * 3) * 0.5, Math.sin(p.ph + tau * 2) * 0.25); else O.quaternion.setFromAxisAngle(p.ax, p.ph + p.w * q[3]);
      O.scale.setScalar(Math.max(1e-4, s)); O.updateMatrix(); im.setMatrixAt(i, O.matrix);
    }); im.instanceMatrix.needsUpdate = true;
  } };
}

// Explosions and freezes are several effects at once. Every effect gets its own seed, the same for picture and sound.
function unfold(sc, seed) {
  let events = [...sc.events]; if (sc.theme === 'snow' && !events.some((e) => e.type === 'snow')) events.push({ type: 'snow', t: -5 });
  return events.flatMap((e) => (e.type === 'explosion' ? [{ ...e, type: 'smoke', scale: (e.scale ?? 1) * 1.5, colors: ['#ffb43a', '#fff0a0', '#d8431a'] }, { ...e, type: 'sparks', power: 1.3 }, { ...e, type: 'debris' }, { ...e, type: 'shockwave' }] : e.type === 'freeze' ? [e, { type: 'snow', t: e.t }] : [e])).map((e, i) => [e, (seed + hash(e.type) + i * 977) >>> 0]);
}
// The pieces that can be heard coming down: big and fast ones first, never two at once. again = the bounce after it.
export function landings(sc, seed, most = 6) {
  return unfold(sc, seed).flatMap(([e, s]) => {
    const K = KIND[e.type], got = []; if (!K?.floor || e.mute) return [];
    const L = pieces(e, e.type, s).map((p) => { const u = p.tl / p.life, size = p.s * (K.shrink ? 1 - E.in(clamp(u)) : clamp((1 - u) / 0.15)); return { type: e.type, t: e.t + p.tl, size, v: (p.fy(p.tl - 0.01) - p.fy(p.tl)) / 0.01 }; }).filter((q) => q.size > 0.4 && q.v > 0.5).sort((a, b) => b.size * b.v - a.size * a.v);
    for (const q of L) if (got.length < most && !got.some((x) => Math.abs(x.t - q.t) < 0.055)) got.push(q); const b = K.bounce, per = b && 0.42 * Math.sqrt(b / 0.3);
    return got.concat(b ? got.slice(0, 2).map((q) => ({ ...q, t: q.t + per, v: q.v * 0.45, again: true })) : []);
  });
}

export function buildFx(kit, sc, seed) {
  const g = new THREE.Group(), L = [], add = (x) => { g.add(x.obj); L.push(x); };
  unfold(sc, seed).forEach(([e, s]) => {
    if (KIND[e.type]) return add(burst(kit, e, e.type, s)); if (e.type === 'air') return add(drift(e, s));
    // A comic-book blast: spiked paper stars that jump out behind the smoke.
    if (e.type === 'burst') { const at = e.at || [0, 1, 0], R = rng(s), q = new THREE.Group(); (e.colors || ['#ff4a1a', '#ffb52e', '#fff6c0']).forEach((c, k) => { const n = 15, S = new THREE.Shape(); for (let j = 0; j < n * 2; j++) { const a = (j / (n * 2)) * Math.PI * 2, r = (j % 2 ? 0.62 : 1 + R() * 0.28) * (1 - k * 0.27); S[j ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } S.closePath(); const m = new THREE.Mesh(new THREE.ShapeGeometry(S), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1 + k * 0.12), transparent: true, depthWrite: false })); m.position.z = k * 0.03; m.renderOrder = 4 + k; m.userData.d = k * 0.03; q.add(m); }); q.position.set(...at); add({ obj: q, update(t, cam) { const tau = t - e.t, D = e.dur ?? 0.5; q.visible = tau >= 0 && tau < D; if (!q.visible) return; q.quaternion.copy(cam.quaternion); q.rotateZ(tau * 0.4); for (const m of q.children) { const u = clamp((tau - m.userData.d) / 0.26), v = clamp((tau - D * 0.55) / (D * 0.45)); m.scale.setScalar(Math.max(1e-3, E.back(u) * 1.9 * (e.scale ?? 1) * (1 + v * 0.25))); m.material.opacity = 1 - v; } } }); }
    // A blade stroke: one bright line that sweeps across and thins out.
    if (e.type === 'slash') { const S = new THREE.Shape(); S.moveTo(-3.4, 0); S.quadraticCurveTo(0, 0.34, 3.4, 0); S.quadraticCurveTo(0, 0.06, -3.4, 0); const m = new THREE.Mesh(new THREE.ShapeGeometry(S, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(e.color || '#ffffff').multiplyScalar(1.7), transparent: true, side: THREE.DoubleSide, depthTest: false, depthWrite: false })), at = e.at || [0, 1.5, 1]; m.position.set(...at); m.rotation.z = e.angle ?? 0.6; m.renderOrder = 890; m.scale.x = e.wide ? 1.8 : 1; const sx = m.scale.x; add({ obj: m, update(t) { const u = (t - e.t) / (e.dur ?? 0.3); m.visible = u >= 0 && u < 1; if (m.visible) { m.scale.set(sx * E.soft(clamp(u * 2.2)), (1 - E.in(clamp(u))) * (e.scale ?? 1) * 1.6, 1); m.material.opacity = 1 - E.in(clamp(u)); } } }); }
    if (e.type === 'shockwave') { const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 72), new THREE.MeshBasicMaterial({ color: e.color || '#fff3d0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })), at = e.at || [0, 0, 0]; m.rotation.x = -Math.PI / 2; m.position.set(at[0], 0.05, at[2]); add({ obj: m, update(t) { const u = (t - e.t) / (e.dur ?? 0.55); m.visible = u >= 0 && u < 1; if (m.visible) { m.scale.setScalar(lerp(0.4, 6.5 * (e.scale ?? 1), E.out(u))); m.material.opacity = (1 - u) * 0.9; } } }); }
    if (e.type === 'snow' || e.type === 'rain') {
      const R = rng(s), snow = e.type === 'snow', n = e.count ?? (snow ? 90 : 150), P = Array.from({ length: n }, () => [lerp(-5, 5, R()), R() * 9, lerp(-6, 4, R()), 0.5 + R(), R() * 6.3]), O = new THREE.Object3D();
      const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(snow ? 0.17 : 0.025, snow ? 0.17 : 0.55), new THREE.MeshBasicMaterial({ map: snow ? flake() : null, color: snow ? '#fff' : '#a8d8ff', transparent: true, opacity: snow ? 1 : 0.55, depthWrite: false, side: THREE.DoubleSide }), n); m.frustumCulled = false; m.renderOrder = 5;
      add({ obj: m, update(t) { const tau = t - e.t; m.visible = tau >= 0 && (e.end === undefined || t < e.end); if (!m.visible) return; const sp = snow ? 0.9 : 13; P.forEach((p, k) => { O.position.set(p[0] + (snow ? Math.sin(t * 1.3 + p[4]) * 0.25 : 0), 9 - ((p[1] + tau * sp * p[3]) % 9), p[2]); O.rotation.z = snow ? p[4] + t * 0.8 : 0; O.scale.setScalar(p[3] * clamp(tau * 4)); O.updateMatrix(); m.setMatrixAt(k, O.matrix); }); m.instanceMatrix.needsUpdate = true; } });
    }
    if (e.type === 'freeze') {
      const R = rng(s), at = e.at || [0, 0, -1.1], q = new THREE.Group();
      for (let k = 0; k < 20; k++) { const a = (k / 20) * 6.283 + R() * 0.25, r = 1.35 + R() * 0.75, h = 0.7 + R() * 0.95, c = kit.cone(0.16 + R() * 0.16, h, ['#9fdcf5', '#d8f7ff', '#74c0ea'][k % 3], { seg: 5, outline: false, rough: 0.25, noFreeze: true }); c.geometry.translate(0, h / 2, 0); c.position.set(at[0] + Math.cos(a) * r, 0, at[2] + Math.sin(a) * r * 0.85); if (c.position.z > at[2] + 0.7) c.scale.multiplyScalar(0.55); c.userData = { d: R() * 0.16, s: c.scale.x }; c.rotation.set(Math.sin(a) * 0.4, R() * 3, -Math.cos(a) * 0.4); q.add(c); }
      add({ obj: q, update(t) { const tau = t - e.t; q.visible = tau >= 0; for (const c of q.children) c.scale.setScalar(Math.max(1e-3, E.back(clamp((tau - c.userData.d) / 0.42)) * c.userData.s)); } });
    }
    if (e.type === 'lightning') {
      const R = rng(s), at = e.at || [0, 0, 0], pts = [[at[0] + 0.8, 9]]; while (pts.at(-1)[1] > 0.1) { const p = pts.at(-1), u = p[1] / 9; pts.push([lerp(at[0], p[0], 0.8) + (R() - 0.5) * 1.3 * Math.max(0.2, u), Math.max(0, p[1] - 0.6 - R() * 0.7)]); }
      const V = [], w = 0.13; for (let k = 0; k < pts.length - 1; k++) { const a = pts[k], b = pts[k + 1]; V.push(a[0] - w, a[1], 0, a[0] + w, a[1], 0, b[0] + w, b[1], 0, a[0] - w, a[1], 0, b[0] + w, b[1], 0, b[0] - w, b[1], 0); }
      const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); const m = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: e.color || '#fffbd0', side: THREE.DoubleSide })); m.position.z = at[2] - 0.1; add({ obj: m, update(t) { const tau = t - e.t; m.visible = tau >= 0 && tau < 0.26 && !(tau > 0.08 && tau < 0.12); } });
    }
    // The shadow that announces a fall: small and faint, then wide and dark.
    if (e.type === 'shadow') { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ color: '#0a0214', transparent: true, depthWrite: false })), at = e.at || [0, 0, 0]; m.rotation.x = -Math.PI / 2; m.position.set(at[0], 0.03, at[2]); m.renderOrder = 1; add({ obj: m, update(t) { const u = (t - e.t) / (e.dur ?? 0.9); m.visible = u > 0 && u < 1; if (m.visible) { const k = E.sineIn(u); m.scale.set(lerp(0.25, 1.05, k) * (e.scale ?? 1), lerp(0.12, 0.5, k) * (e.scale ?? 1), 1); m.material.opacity = 0.66 * E.sineOut(clamp(u * 2.4)); } } }); }
    // Smoke winds itself round a point, quicker and tighter, then lets go.
    if (e.type === 'swirl') {
      const R = rng(s), cols = e.colors || ['#d23af0', '#f59bff', '#7a12c8'], tx = [puffTex(...cols), puffTex(cols[1], '#ffffff', cols[2])], n = Math.round((e.count ?? 72) * (e.density ?? 1)), at = e.at || [0, 0, 0], H = e.height ?? 2.9, hold = e.hold ?? 1.1, out = e.dur ?? 0.75, q = new THREE.Group();
      const P = Array.from({ length: n }, (_, k) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx[k % 2], transparent: true, depthWrite: false })); m.renderOrder = 5; q.add(m); const u = (k + R()) / n; return { m, a: k * 2.4 + R(), y: u, s: 0.75 + R() * 0.55, d: R(), ph: R() * 6.3, v: 0.85 + R() * 0.3 }; });
      add({ obj: q, update(t) { const tau = t - e.t; q.visible = tau >= 0 && tau < hold + out + 0.25; if (!q.visible) return; for (const p of P) {
        const k = clamp(tau / hold), g = E.sineInOut(clamp((tau - p.d * 0.3) / 0.45)), o = clamp((tau - hold - p.d * 0.12) / out), f = 1 - (1 - o) ** 3, a = p.a + p.v * (Math.PI * 2 * (0.5 * k + 1.7 * k * k) + 2.2 * f), rr = lerp(2.6, 0.58 + 0.75 * p.y, E.soft(clamp(k * 1.25))) + f * 3.2 * (0.7 + 0.6 * p.d);
        p.m.visible = o < 1 && g > 0.01; p.m.position.set(at[0] + Math.cos(a) * rr, Math.max(0.3 + 0.25 * p.s, at[1] + p.y * H + f * (0.5 + p.d)), at[2] + Math.sin(a) * rr * 0.75); p.m.scale.setScalar(Math.max(1e-3, (0.46 + 0.42 * p.y) * p.s * g * (1 + 0.5 * f) * (1 - E.in(o) * 0.7))); p.m.material.opacity = 0.96 * (1 - E.sineIn(o)); p.m.material.rotation = p.ph - a * 0.6; } } });
    }
    if (['cloud', 'cloudring', 'cloudfloor'].includes(e.type)) {
      const R = rng(s), full = e.type === 'cloud', ring = e.type === 'cloudring', cols = e.colors || ['#d23af0', '#f59bff', '#7a12c8'], dk = (c, k) => new THREE.Color(c).multiplyScalar(k).getStyle();
      const tx = [puffTex(...cols), puffTex(cols[1], '#ffffff', cols[2]), puffTex(dk(cols[0], 0.62), cols[1], dk(cols[2], 0.8))], q = new THREE.Group(), n = e.count ?? (full ? 78 : ring ? 34 : 18), at = e.at || (ring ? [0, 3.4, -1.9] : [0, 0.3, -0.4]);
      const P = Array.from({ length: n }, (_, k) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx[Math.floor(R() * 3)], transparent: true, depthWrite: false, depthTest: !full })); m.renderOrder = full ? 900 + k : ring ? 1 : 4; q.add(m); return { m, a: (k / n) * 6.283 + R() * 0.2, r: R(), x: R() * 2 - 1, y: R() * 2 - 1, s: 0.7 + R() * 0.6, d: R(), ph: R() * 6.3 }; });
      add({ obj: q, update(t, cam) {
        const tau = t - e.t; q.visible = tau >= (full && e.from !== 'cover' ? -0.22 : 0); if (!q.visible) return;
        if (full) { const hold = e.hold ?? 0.45, cl = e.dur ?? 0.55; q.visible = tau < hold + cl + 0.1; const d = 3, hh = Math.tan((cam.fov * Math.PI) / 360) * d, hw = hh * cam.aspect; for (const p of P) { const inn = e.from === 'cover' ? 1 : E.back(clamp((tau + 0.22 - p.d * 0.1) / 0.18)), o = clamp((tau - hold - p.d * 0.2) / Math.max(0.05, cl - 0.2)), k = 1 + E.in(o) * 1.3; p.m.position.set(p.x * hw * 1.12 * k, p.y * hh * 1.1 * k - tau * 0.05, -d).applyMatrix4(cam.matrixWorld); p.m.scale.setScalar(Math.max(1e-3, hw * 1.05 * p.s * inn * (1 + o * 0.35))); p.m.material.opacity = 1 - E.out(o); p.m.material.rotation = p.ph + tau * 0.25; } }
        else if (ring) for (const p of P) { const u = E.back(clamp((tau - p.d * 0.2) / 0.3)), rr = (e.radius ?? 1.35) + (p.r - 0.5) * 0.22, a = p.a + t * 0.25; p.m.position.set(at[0] + Math.cos(a) * rr * u, at[1] + Math.sin(a) * rr * 1.08 * u, at[2] + (p.r - 0.5) * 0.2); p.m.scale.setScalar(Math.max(1e-3, 0.56 * p.s * u)); p.m.material.rotation = p.ph + t * 0.4; }
        else for (const p of P) { const u = E.out(clamp((tau - p.d * 0.15) / 0.4)), sd = p.x < 0 ? -1 : 1; p.m.position.set(at[0] + (p.x * 2.4 + sd * 0.5) * (0.4 + 0.6 * u), Math.max(0.4, at[1] + p.r * 0.35) + Math.sin(t * 1.5 + p.ph) * 0.03, at[2] + p.y * 0.8); p.m.scale.setScalar(Math.max(1e-3, 0.85 * p.s * u)); p.m.material.opacity = 0.92; p.m.material.rotation = p.ph + t * 0.2; }
      } });
    }
  });
  return { group: g, update(t, cam) { for (const x of L) x.update(t, cam); } };
}

// Screen-level values read by the post pass and the camera.
export function screenFx(sc, t) {
  const r = { flash: 0, flashColor: '#ffffff', shake: [0, 0, 0], lines: 0, zoom: 0 };
  for (const e of sc.events) {
    const tau = t - e.t; if (tau < 0) continue;
    if (['flash', 'lightning', 'explosion'].includes(e.type)) { const v = (e.amount ?? (e.type === 'flash' ? 0.6 : 0.45)) * E.sineIn(clamp(1 - tau / (e.dur && e.type === 'flash' ? e.dur : 0.2))); if (v > r.flash) { r.flash = v; r.flashColor = e.color || '#ffffff'; } }
    if (['shake', 'explosion', 'lightning'].includes(e.type)) { const d = e.type === 'shake' ? e.dur ?? 0.55 : 0.6, a = (e.amount ?? 1) * 0.13 * (tau < d ? (1 - tau / d) ** 2 : 0); r.shake[0] += Math.sin(tau * 19) * a * 0.3; r.shake[1] -= Math.sin(tau * 30) * a * 1.25; r.shake[2] += Math.sin(tau * 23) * a * 0.09; } // the camera dips with the blow and springs back
    if (e.type === 'speedlines') { const d = e.dur ?? 0.6; r.lines = Math.max(r.lines, tau < d ? (e.amount ?? 1) * clamp(tau / 0.06) * clamp((d - tau) / 0.15) : 0); }
    if (e.type === 'zoom') r.zoom += (e.amount ?? 0.12) * Math.exp(-tau * 6) * Math.min(1, tau * 14) * 1.3;
  }
  return r;
}
