// Dresses a stage in a world: ground pattern, skyline, landmark, stars. Used by both looks.
import * as THREE from 'three';
import { rng, lerp } from './util.js';
import { canvasTex } from './stage.js';
import { PROPS } from './props.js';
import { worldOf } from './worlds.js';

const shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString(), mix = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
// One tile is 5 x 5 world units.
const FLOOR = {
  planks: (g, a, b, R, S) => { const n = 8, h = S / n; for (let i = 0; i < n; i++) { g.fillStyle = mix(a, b, R()); g.fillRect(0, i * h, S, h); g.strokeStyle = shade(a, 0.86); g.lineWidth = 2; for (let k = 0; k < 4; k++) { const y = i * h + R() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(S * 0.3, y + 9, S * 0.6, y - 9, S, y); g.stroke(); } g.fillStyle = shade(a, 0.6); g.fillRect(0, i * h, S, 6); const x = R() * S; g.fillRect(x, i * h, 6, h); } },
  sand: (g, a, b, R, S) => { g.strokeStyle = b; for (let i = 0; i < 26; i++) { const y = (i / 26) * S, q = 8 + R() * 10; g.lineWidth = 6 + R() * 8; g.globalAlpha = 0.75; g.beginPath(); for (let x = 0; x <= S; x += 16) g.lineTo(x, y + Math.sin((x / S) * 6.283 * 2 + i) * q); g.stroke(); } g.globalAlpha = 1; for (let i = 0; i < 130; i++) { g.fillStyle = R() < 0.5 ? shade(a, 0.85) : shade(b, 1.12); g.beginPath(); g.arc(R() * S, R() * S, 2 + R() * 4, 0, 7); g.fill(); } },
  cobble: (g, a, b, R, S) => { g.fillStyle = shade(a, 0.66); g.fillRect(0, 0, S, S); const n = 7, w = S / n; for (let j = 0; j < n; j++) for (let i = -1; i <= n; i++) { g.fillStyle = mix(a, b, R() * 1.3); g.beginPath(); g.roundRect((i + (j % 2) * 0.5) * w + 6, j * w + 6, w - 12, w - 12, 26); g.fill(); } },
  tiles: (g, a, b, R, S) => { const n = 4, w = S / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(i * w, j * w, w, w); g.fillStyle = shade((i + j) % 2 ? a : b, 0.86); g.beginPath(); g.moveTo((i + 0.5) * w, (j + 0.24) * w); g.lineTo((i + 0.76) * w, (j + 0.5) * w); g.lineTo((i + 0.5) * w, (j + 0.76) * w); g.lineTo((i + 0.24) * w, (j + 0.5) * w); g.fill(); } },
  snow: (g, a, b, R, S) => { for (let i = 0; i < 46; i++) { g.fillStyle = R() < 0.6 ? '#ffffff' : b; g.globalAlpha = 0.5; g.beginPath(); g.ellipse(R() * S, R() * S, 40 + R() * 90, 14 + R() * 26, 0, 0, 7); g.fill(); } g.globalAlpha = 1; },
  grass: (g, a, b, R, S) => { for (let i = 0; i < 60; i++) { g.fillStyle = b; g.globalAlpha = 0.5; g.beginPath(); g.arc(R() * S, R() * S, 30 + R() * 70, 0, 7); g.fill(); } g.globalAlpha = 1; g.strokeStyle = shade(a, 0.78); g.lineWidth = 5; g.lineCap = 'round'; for (let i = 0; i < 120; i++) { const x = R() * S, y = R() * S; for (const d of [-9, 0, 9]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + d, y - 16); g.stroke(); } } },
  moss: (g, a, b, R, S) => { FLOOR.grass(g, a, b, R, S); for (let i = 0; i < 9; i++) { g.fillStyle = shade(a, 0.62); g.beginPath(); g.ellipse(R() * S, R() * S, 40 + R() * 70, 22 + R() * 34, R(), 0, 7); g.fill(); } },
  neon: (g, a, b, R, S) => { FLOOR.plates(g, a, b, R, S, 4); g.lineWidth = 7; for (const [c, o] of [['#ff3fb0', 0], ['#3ff0ff', S / 2]]) { g.strokeStyle = c; g.beginPath(); g.moveTo(o + 4, 0); g.lineTo(o + 4, S); g.moveTo(0, o + 4); g.lineTo(S, o + 4); g.stroke(); } },
  plates: (g, a, b, R, S, n = 3) => { const w = S / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { g.fillStyle = mix(a, b, R()); g.fillRect(i * w, j * w, w, w); g.strokeStyle = shade(a, 0.7); g.lineWidth = 7; g.strokeRect(i * w, j * w, w, w); g.fillStyle = shade(a, 0.72); for (const [x, y] of [[0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]]) { g.beginPath(); g.arc((i + x) * w, (j + y) * w, 8, 0, 7); g.fill(); } } },
  crater: (g, a, b, R, S) => { for (let i = 0; i < 26; i++) { const x = R() * S, y = R() * S, r = 16 + R() * 60; g.fillStyle = b; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = shade(a, 0.78); g.beginPath(); g.arc(x + r * 0.1, y - r * 0.1, r * 0.76, 0, 7); g.fill(); } },
  waffle: (g, a, b, R, S) => { const n = 8, w = S / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { g.fillStyle = b; g.beginPath(); g.roundRect(i * w + 9, j * w + 9, w - 18, w - 18, 16); g.fill(); } for (let i = 0; i < 70; i++) { g.save(); g.translate(R() * S, R() * S); g.rotate(R() * 6); g.fillStyle = ['#ffffff', '#ff5f9a', '#4ac8e8', '#ffe24a'][i % 4]; g.fillRect(-13, -4, 26, 8); g.restore(); } },
  pitch: (g, a, b, R, S) => { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? a : b; g.fillRect(0, (i * S) / 4, S, S / 4); } g.strokeStyle = '#ffffff'; g.globalAlpha = 0.85; g.lineWidth = 14; g.beginPath(); g.arc(S / 2, S / 2, S * 0.27, 0, 7); g.moveTo(0, S / 2); g.lineTo(S, S / 2); g.stroke(); g.globalAlpha = 1; },
  mat: (g, a, b, R, S) => { g.fillStyle = b; g.fillRect(S * 0.04, S * 0.04, S * 0.92, S * 0.92); g.fillStyle = '#ffd23f'; g.globalAlpha = 0.9; g.beginPath(); for (let i = 0; i < 10; i++) { const q = -Math.PI / 2 + (i * Math.PI) / 5, r = (i % 2 ? 0.13 : 0.3) * S; g.lineTo(S / 2 + Math.cos(q) * r, S / 2 + Math.sin(q) * r); } g.fill(); g.globalAlpha = 1; },
  sandstone: (g, a, b, R, S) => { g.fillStyle = shade(a, 0.74); g.fillRect(0, 0, S, S); const n = 4, w = S / n; for (let j = 0; j < n; j++) for (let i = -1; i <= n; i++) { g.fillStyle = mix(a, b, R() * 1.2); g.fillRect((i + (j % 2) * 0.5) * w + 4, j * w + 4, w - 8, w - 8); } },
  lava: (g, a, b, R, S) => { FLOOR.crater(g, a, b, R, S); g.lineCap = 'round'; for (const [c, w] of [['#ff5a10', 15], ['#ffc04a', 6]]) { const Q = rng(9); g.strokeStyle = c; g.lineWidth = w; for (let i = 0; i < 9; i++) { let x = Q() * S, y = Q() * S; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (Q() - 0.5) * 190; y += (Q() - 0.5) * 190; g.lineTo(x, y); } g.stroke(); } } },
  carpet: (g, a, b, R, S) => { const n = 4, w = S / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { g.strokeStyle = b; g.lineWidth = 12; g.beginPath(); g.arc((i + 0.5) * w, (j + 0.5) * w, w * 0.34, 0, 7); g.stroke(); g.fillStyle = '#c8903a'; g.beginPath(); g.arc((i + 0.5) * w, (j + 0.5) * w, w * 0.09, 0, 7); g.fill(); } },
  asphalt: (g, a, b, R, S) => { for (let i = 0; i < 900; i++) { g.fillStyle = R() < 0.5 ? b : shade(a, 0.82); g.fillRect(R() * S, R() * S, 5, 5); } g.fillStyle = '#ffe08a'; for (let i = 0; i < 2; i++) g.fillRect(S * (0.12 + i * 0.5), S * 0.47, S * 0.26, 26); },
};
export function floorTex(W, colours) { const t = canvasTex(1024, 1024, (g, S) => { const R = rng(41), [a, b] = colours || W.T.ground; g.fillStyle = a; g.fillRect(0, 0, S, S); FLOOR[W.floor]?.(g, a, b, R, S); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(16, 12); return t; }

// Skylines cut from one sheet. f(x) is the height of the edge.
const SKY = {
  hills: (R, h) => { const a = R() * 6; return (x) => h * (0.8 + Math.sin(x * 0.7 + a) * 0.18 + Math.sin(x * 1.7 + a * 2) * 0.06); },
  peaks: (R, h) => { const q = 2.1 + R() * 0.6, a = R() * q; return (x) => { const u = (((x + a) % q) + q) % q / q, i = Math.floor((x + a) / q); return h * (0.45 + (1 - Math.abs(u - 0.5) * 2) * (0.5 + 0.16 * Math.sin(i * 7.3))); }; },
  mesa: (R, h) => { const H = Array.from({ length: 30 }, () => R()), a = R() * 2; return (x) => { const i = Math.abs(Math.floor((x + a) / 1.5)) % 30, u = ((((x + a) / 1.5) % 1) + 1) % 1, e = Math.min(1, Math.min(u, 1 - u) * 9); return h * (0.42 + (H[i] > 0.42 ? 0.58 * H[i] * e : 0)); }; },
  cave: (R, h) => { const a = R() * 5; return (x) => h * (0.62 + 0.34 * Math.abs(Math.sin(x * 1.1 + a)) + 0.12 * Math.sin(x * 4.1 + a) + 0.07 * Math.sin(x * 9 + a)); },
  spires: (R, h) => { const H = Array.from({ length: 30 }, () => R()), a = R(); return (x) => { const i = Math.abs(Math.floor((x + a) / 0.95)) % 30, u = ((((x + a) / 0.95) % 1) + 1) % 1; return h * (0.4 + H[i] * 0.3 + (H[i] > 0.45 && u > 0.2 && u < 0.8 ? 0.32 * (1 - Math.abs(u - 0.5) / 0.3) : 0)); }; },
  town: (R, h) => { const H = Array.from({ length: 30 }, () => R()), a = R(); return (x) => { const i = Math.abs(Math.floor((x + a) / 1.05)) % 30, u = ((((x + a) / 1.05) % 1) + 1) % 1; return h * (0.45 + H[i] * 0.32 + (i % 2 ? 0.2 * (1 - Math.abs(u - 0.5) * 2) : 0)); }; },
  blocks: (R, h) => { const H = Array.from({ length: 40 }, () => R()), a = R(); return (x) => h * (0.42 + H[Math.abs(Math.floor((x + a) / 0.85)) % 40] * 0.58); },
  trees: (R, h) => { const a = R() * 3; return (x) => { const u = (((x + a) % 1.15) + 1.15) % 1.15 / 1.15, i = Math.floor((x + a) / 1.15), s = (Math.abs(u - 0.5) * 2 * 3) % 1; return h * (0.42 + (0.44 + 0.13 * Math.sin(i * 5.1)) * (1 - Math.abs(u - 0.5) * 2) + 0.07 * (1 - s)); }; },
  caps: (R, h) => { const a = R() * 3; return (x) => { const q = 1.9, u = (((x + a) % q) + q) % q / q, i = Math.floor((x + a) / q), k = 0.65 + 0.3 * Math.abs(Math.sin(i * 3.7)); return h * (u > 0.06 && u < 0.94 ? k + 0.3 * Math.sqrt(Math.max(0, 1 - ((u - 0.5) / 0.44) ** 2)) - 0.1 : 0.4); }; },
  tents: (R, h) => { const a = R() * 3; return (x) => { const u = (((x + a) % 2.4) + 2.4) % 2.4 / 2.4, d = Math.abs(u - 0.5) * 2; return h * (0.42 + 0.58 * Math.pow(1 - d, 1.7)); }; },
  pagoda: (R, h) => { const a = R() * 2; return (x) => { const u = (((x + a) % 3.1) + 3.1) % 3.1 / 3.1, d = Math.abs(u - 0.5) * 2, s = Math.floor((1 - d) * 4), f = ((1 - d) * 4) % 1; return h * (0.32 + s * 0.17 + 0.09 * (1 - f)); }; },
  waves: (R, h) => { const a = R() * 2; return (x) => { const u = (((x + a) % 1.3) + 1.3) % 1.3 / 1.3; return h * (0.34 + 0.16 * Math.sqrt(Math.max(0, 1 - (u * 2 - 1) ** 2))); }; },
  reef: (R, h) => { const a = R() * 4; return (x) => h * (0.55 + 0.25 * Math.sin(x * 1.3 + a) + 0.16 * Math.abs(Math.sin(x * 3.7 + a)) + 0.06 * Math.sin(x * 8)); },
  drips: (R, h) => { const a = R() * 2; return (x) => { const u = (((x + a) % 1.7) + 1.7) % 1.7 / 1.7, i = Math.floor((x + a) / 1.7); return h * (0.48 + 0.12 * Math.sin(i * 4.3) + 0.38 * Math.sqrt(Math.max(0, 1 - (u * 2 - 1) ** 2))); }; },
  dunes: (R, h) => { const a = R() * 4; return (x) => { const u = (((x + a) % 3.6) + 3.6) % 3.6 / 3.6; return h * (0.38 + 0.34 * (u < 0.7 ? Math.sin((u / 0.7) * 1.57) : Math.cos(((u - 0.7) / 0.3) * 1.57))); }; },
};
export function skyline(kind, R, h, w) { const f = (SKY[kind] || SKY.hills)(R, h), s = new THREE.Shape(); s.moveTo(-w / 2, -1); for (let x = -w / 2; x <= w / 2; x += 0.045) s.lineTo(x, Math.max(0.05, f(x))); s.lineTo(w / 2, -1); s.closePath(); return s; }

export function dress(kit, sc, stage, seed) {
  const W = worldOf(sc.world, sc.worldFor), g = stage.group, R = rng(seed + 77), ups = [], paper = sc.look === 'paper', wide = sc.wide; if (!W) return ups;
  if (paper) { kit.outlineMat.color.set('#fffdf6'); } else {
    // Two far sheets, darker with distance, tinted towards the sky so the figure stays in front.
    [[-9.4, 5.1, W.far[2]], [-7.1, 3.4, W.far[1]]].forEach(([z, h, c]) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(skyline(W.far[0], R, h * (wide ? 0.9 : 1), wide ? 34 : 20)), new THREE.MeshStandardMaterial({ color: c, roughness: 1 })); m.position.z = z; m.receiveShadow = true; g.add(m); });
    if (W.stars) { const n = Math.round(130 * W.stars), im = new THREE.InstancedMesh(new THREE.CircleGeometry(0.045, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffffff').multiplyScalar(1.3), fog: false }), n), O = new THREE.Object3D(); for (let i = 0; i < n; i++) { O.position.set(lerp(-9, 9, R()) * (wide ? 1.7 : 1), 2.5 + R() * 8, -12.5); O.scale.setScalar(0.4 + R() * 1.5); O.updateMatrix(); im.setMatrixAt(i, O.matrix); } g.add(im); }
    const key = new THREE.PointLight(W.T.rays[1], 22, 9, 1.6); key.position.set(0, 2.2, -2.6); g.add(key);
  }
  const put = (w, x, k) => { const [type, o = {}] = w.mark, G = new THREE.Group(); const u = PROPS[type]?.({ THREE, kit, G, spec: o, sc }); G.position.set(x, 0, paper ? -3.35 : -4.5); G.scale.setScalar(k); g.add(G); if (u) ups.push((t, cam) => { G.visible = true; u(t, o, cam); }); };
  const W2 = sc.world2 && worldOf(sc.world2, sc.world2For); if (W2 && W2.key !== W.key) { const x = wide ? 3 : 1.45, k = wide ? 0.85 : 0.5; put(W, -x, k); put(W2, x, k); } else put(W, wide ? -0.4 : 0, (paper ? 0.86 : 1) * (wide ? 1.12 : 1));
  return ups;
}
