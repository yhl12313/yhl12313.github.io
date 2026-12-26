// Paper theatre and poster sets, and the paper props of the newer templates. All shapes are cut in code.
import * as THREE from 'three';
import { rng, clamp, lerp, E } from './util.js';
const tex = (w, h, draw) => { const c = new OffscreenCanvas(w, h); draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
// Paper fibre: a light grey map multiplied into every sheet.
const fibre = (seed) => { const R = rng(seed), t = tex(512, 512, (g) => { g.fillStyle = '#fafafa'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 2600; i++) { const v = R() < 0.5 ? 0 : 255; g.strokeStyle = `rgba(${v},${v},${v},${0.03 + R() * 0.07})`; g.lineWidth = 0.6 + R() * 1.6; const x = R() * 512, y = R() * 512, a = R() * 6.3, l = 4 + R() * 22; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + R() * 5, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
export function paperKit(seed) {
  const map = fibre(seed), mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, map, roughness: 1, metalness: 0, side: THREE.DoubleSide, ...o });
  // Sheets use world units as UVs, so the fibre keeps its scale on every size.
  const sheet = (shape, c, z = 0) => { const g = new THREE.ShapeGeometry(shape, 24), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.45, uv.getY(i) * 0.45); const m = new THREE.Mesh(g, mat(c)); m.castShadow = m.receiveShadow = true; m.position.z = z; return m; };
  return { map, mat, sheet };
}
const poly = (pts) => { const s = new THREE.Shape(); pts.forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](p[0], p[1])); s.closePath(); return s; };
export const rect = (w, h, x = -w / 2, y = -h / 2) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
// A hand-cut rectangle: edges wander a little and the named sides are torn.
export function torn(w, h, R, k = 0.05, sides = 'lr') { const P = [], n = 14, j = (q) => (R() - 0.5) * q; for (let i = 0; i <= 10; i++) P.push([-w / 2 + (w * i) / 10, -h / 2 + j(k * 0.22)]); if (/r/.test(sides)) for (let i = 1; i < n; i++) P.push([w / 2 + j(k * 1.6), -h / 2 + (h * i) / n]); for (let i = 10; i >= 0; i--) P.push([-w / 2 + (w * i) / 10, h / 2 + j(k * 0.22)]); if (/l/.test(sides)) for (let i = n - 1; i > 0; i--) P.push([-w / 2 + j(k * 1.6), -h / 2 + (h * i) / n]); return poly(P); }

let W = 13; const LOW = -1.2;
// Skylines for the layered set. f(x) gives the height of the cut edge.
const RIDGE = {
  hills: (R, h) => { const a = R() * 6, b = 0.5 + R() * 0.4; return (x) => h + Math.sin(x * b + a) * 0.42 + Math.sin(x * b * 2.3 + a * 2) * 0.13; },
  waves: (R, h) => { const p = 0.85 + R() * 0.35, a = R() * p; return (x) => { const u = ((((x + a) % p) + p) % p) / p; return h - 0.12 + Math.sqrt(Math.max(0, 0.25 - (u - 0.5) ** 2)) * p * 0.85; }; },
  peaks: (R, h) => { const p = 1.7 + R() * 0.7, a = R() * p; return (x) => { const u = ((((x + a) % p) + p) % p) / p, i = Math.floor((x + a) / p); return h - 0.35 + (1 - Math.abs(u - 0.5) * 2) * (0.8 + 0.35 * Math.sin(i * 7.3)); }; },
  town: (R, h) => { const H = Array.from({ length: 40 }, () => R()), a = R(); return (x) => h - 0.4 + Math.round(H[Math.abs(Math.floor((x + a) / 0.72)) % 40] * 4) * 0.24; },
};
export const SETS = { hills: '언덕', waves: '물결', peaks: '산', town: '마을' };
function ridge(kind, R, h) { const f = RIDGE[kind](R, h), P = [[-W / 2, LOW]], step = kind === 'town' ? 0.02 : 0.05; for (let x = -W / 2; x <= W / 2 + 1e-6; x += step) P.push([x, f(x)]); P.push([W / 2, LOW]); return poly(P); }
const cloud = (s = 1) => { const q = new THREE.Shape(); q.moveTo(-0.68 * s, 0.05 * s); q.absarc(-0.42 * s, 0.05 * s, 0.26 * s, Math.PI, Math.PI * 0.35, true); q.absarc(-0.02 * s, 0.2 * s, 0.36 * s, Math.PI * 0.85, Math.PI * 0.15, true); q.absarc(0.42 * s, 0.06 * s, 0.27 * s, Math.PI * 0.65, 0, true); q.lineTo(0.69 * s, -0.14 * s); q.lineTo(-0.68 * s, -0.14 * s); q.closePath(); return q; };
const star = (s = 1) => poly(Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / 5, r = (i % 2 ? 0.17 : 0.36) * s; return [Math.cos(a) * r, Math.sin(a) * r]; }));

const bgPlane = (color) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(color) } }, vertexShader: 'void main(){gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: 'uniform vec3 c;void main(){gl_FragColor=vec4(c,1.);}', depthTest: false, depthWrite: false })); m.frustumCulled = false; m.renderOrder = -1000; return m; };
const SUN = 2.26, HEMI = 1.74;
function lights(g, warm = '#ffffff', wide) { const sun = new THREE.DirectionalLight(warm, SUN); sun.position.set(-3.6, 7.6, 7.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: wide ? -12 : -7, right: wide ? 12 : 7, top: 8, bottom: -5, near: 1, far: 26 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.015; sun.shadow.radius = 5; const hemi = new THREE.HemisphereLight('#ffffff', '#d9cfc4', HEMI); g.add(sun, sun.target, hemi); return { sun, hemi }; }
const darkness = (sc, t) => { let v = 0; for (const e of sc.events) if (e.type === 'dark' && t >= e.t) v = lerp(v, e.level ?? 0.85, clamp((t - e.t) / (e.dur ?? 0.25))); return v; };
const tile = (m, x, y) => { const a = m.geometry.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * x, a.getY(i) * y); return m; };

export function buildPaperStage(kit, sc, seed) {
  W = sc.wide ? 24 : 13; const T = sc.pal, st = sc.st || {}, R = rng(seed + 11), g = new THREE.Group(), K = paperKit(seed), kind = RIDGE[st.scene] ? st.scene : Object.keys(RIDGE)[seed % 4], sway = [], lum = st.light ?? 1, bg = bgPlane(T.base); g.add(bg);
  const wall = tile(new THREE.Mesh(new THREE.PlaneGeometry(26, 18), K.mat(T.base)), 12, 8); wall.position.set(0, 4, -6.4); wall.receiveShadow = true; g.add(wall);
  const floor = tile(new THREE.Mesh(new THREE.PlaneGeometry(26, 14), K.mat(T.l[0])), 12, 6); floor.rotation.x = -Math.PI / 2; floor.position.z = -0.4; floor.receiveShadow = true; floor.visible = st.ground !== false; g.add(floor);
  if (st.set !== false) {
    // A big disc and three cut layers, each with the white edge of the sheet showing.
    const disc = new THREE.Shape(); disc.absarc(0, 0, 1.75, 0, Math.PI * 2); const d = K.sheet(disc, T.l[0]); d.position.set((R() - 0.5) * 1.5 + (sc.wide ? 3 : 0), sc.wide ? 3.6 : 4.2, -5.9); if (sc.wide) d.scale.setScalar(1.35); g.add(d);
    for (const [z, h, c] of [[-5.1, 2.35, T.l[1]], [-3.9, 1.5, T.l[2]], [-2.7, 0.72, T.l[1]]]) { const s = ridge(kind, R, h), q = new THREE.Group(), e = K.sheet(s, T.paper, -0.02); e.position.y = 0.055; q.add(e, K.sheet(s, c)); q.position.set((R() - 0.5) * 1.5, 0, z); g.add(q); }
    const f = ridge(kind === 'town' ? 'hills' : kind, R, 0.16), q = new THREE.Group(), e = K.sheet(f, T.paper, -0.02); e.position.y = 0.04; q.add(e, K.sheet(f, T.l[2])); q.scale.setScalar(0.72); q.position.set(0, -0.08, 2.35); g.add(q);
    const bit = kind === 'town' || T.dark ? star : cloud; for (const [x, y, z, s] of sc.wide ? [[-3.6, 4.3, -3.3, 1.05], [4.3, 4.35, -2.6, 0.9], [2.2, 4.9, -4.3, 1.1], [-6, 4.7, -4.3, 1.1], [6.4, 4.6, -4.3, 1]] : [[-1.75, 4.55, -3.3, 0.95], [1.75, 4.05, -2.6, 0.8], [2.7, 5.1, -4.3, 1.1]]) { const o = new THREE.Group(), line = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 6), new THREE.MeshBasicMaterial({ color: T.dark ? '#8a8a94' : T.l[2] })); line.position.y = 3 + 0.2 * s; o.add(line, K.sheet(bit(s), T.paper)); o.position.set(x + (R() - 0.5) * 0.5, y, z); g.add(o); sway.push([o, R() * 6]); }
  }
  const L = lights(g, '#fffaf0', sc.wide), base = new THREE.Color(T.base);
  return { group: g, fog: new THREE.Fog(T.base, 60, 90), T, bgU: {}, update(t) { for (const [o, p] of sway) o.rotation.z = Math.sin(t * 1.5 + p) * 0.05; const d = darkness(sc, t); L.sun.intensity = SUN * lum * (1 - d * 0.97); L.hemi.intensity = HEMI * lum * (1 - d * 0.9); bg.material.uniforms.c.value.copy(base).multiplyScalar(1 - d * 0.92); } };
}

export function buildPosterStage(kit, sc, seed) {
  const T = sc.pal, st = sc.st || {}, g = new THREE.Group(), kind = { disc: 0, stripe: 1, slope: 2 }[st.scene] ?? seed % 3, bg = bgPlane(T.base), base = new THREE.Color(T.base), basic = (c) => new THREE.MeshBasicMaterial({ color: c }), parts = []; g.add(bg);
  if (st.set !== false) {
    if (kind === 0) { const m = new THREE.Mesh(new THREE.CircleGeometry(sc.wide ? 2.5 : 1.62, 90), basic(T.l[1])); m.position.set(sc.wide ? 2.2 : 0.32, 1.72, -2.4); parts.push([m, 'grow', 0]); }
    else if (kind === 1) for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(sc.wide ? 13 : 6, 0.27), basic(i % 2 ? T.l[1] : T.l[0])); m.position.set(0, -0.72 + i * 0.4, -2.4); parts.push([m, 'bar', i]); }
    else { const m = new THREE.Mesh(new THREE.ShapeGeometry(poly(sc.wide ? [[-6.4, -1.8], [6.4, -1.8], [6.4, 3.4], [-6.4, 0.1]] : [[-2.6, -1.8], [2.6, -1.8], [2.6, 2.6], [-2.6, 0.5]])), basic(T.l[1])); m.position.z = -2.4; parts.push([m, 'up', 0]); }
    // Halftone fade at the foot of the sheet, as printed.
    const dots = []; for (let y = 0; y < 16; y++) for (let x = 0; x < (sc.wide ? 100 : 40); x++) dots.push([(x + (y % 2) / 2) * 0.13 - (sc.wide ? 6.5 : 2.6), y * 0.115 - 1.45, 0.062 * (1 - y / 16)]); const im = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 16), basic(T.l[2]), dots.length), M = new THREE.Matrix4(); dots.forEach(([x, y, r], i) => im.setMatrixAt(i, M.makeScale(r, r, 1).setPosition(x, y, -2.2))); im.frustumCulled = false; parts.push([im, 'dot', 0]);
    for (const [m] of parts) { m.material.userData.c = m.material.color.clone(); g.add(m); }
  }
  const L = lights(g);
  return { group: g, fog: new THREE.Fog(T.base, 60, 90), T, bgU: {}, update(t) { const dim = 1 - darkness(sc, t) * 0.94; bg.material.uniforms.c.value.copy(base).multiplyScalar(dim); for (const [m, k, i] of parts) { const u = E.expo(clamp((t - i * 0.03) / 0.5)); if (k === 'grow') m.scale.setScalar(Math.max(1e-3, u)); else if (k === 'bar') m.position.x = (1 - u) * (i % 2 ? 13 : -13); else if (k === 'up') m.position.y = -(1 - u) * 4; m.material.color.copy(m.material.userData.c).multiplyScalar(dim); } L.sun.intensity = SUN * dim; L.hemi.intensity = HEMI * dim; } };
}
export const POSTER_SETS = { disc: '원', stripe: '줄무늬', slope: '사선' };

// ---- props of the paper templates ------------------------------------------------------------
const pal = (sc) => sc.pal || { base: '#ffd23f', l: ['#ffe58a', '#f9b410', '#ee8a00'], ink: '#1c1810', pop: '#e5381f', paper: '#fffdf4' };
const FONT = (px) => `${px}px "BlackHanSans", BrawlLatin, BrawlKo, sans-serif`;
const write = (g, txt, x, y, px, color, align = 'center') => { g.font = FONT(px); g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(txt, x, y); };
const light = (c) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return r * 0.3 + g * 0.59 + b * 0.11 > 165; };
export const PAPER_PROPS = {
  // A greeting card on the floor. The far page swings up and pulls its scenery with it.
  popbook({ G, spec, sc }) {
    const T = pal(sc), K = paperKit(7), w = spec.w ?? 3.1, d = 2.5, h = 3.75, z0 = -1.25, open = spec.open ?? 0.5, R = rng(5), slab = (W1, D1, c, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(W1, 0.05, D1), K.mat(c)); m.position.set(0, y, z0 + d / 2); m.castShadow = m.receiveShadow = true; G.add(m); }; slab(w + 0.12, d + 0.08, T.pop, 0.026); slab(w, d, T.paper, 0.05);
    const page = new THREE.Group(); page.position.set(0, 0.08, z0); page.add(K.sheet(rect(w + 0.12, h + 0.06, -(w + 0.12) / 2, 0), T.pop, -0.03), K.sheet(rect(w, h, -w / 2, 0), T.base)); const sun = new THREE.Shape(); sun.absarc(0.45, 2.35, 0.98, 0, Math.PI * 2); page.add(K.sheet(sun, T.l[0], 0.02)); G.add(page);
    if (spec.title) { const t = tex(1024, 320, (g) => { let px = 230; g.font = FONT(px); px *= Math.min(1, 920 / g.measureText(spec.title).width); write(g, spec.title, 512, 165, px, light(T.pop) ? '#1c1810' : '#fffdf6'); }), m = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.875), new THREE.MeshBasicMaterial({ map: t, transparent: true })); m.position.set(0, 2.1, -0.045); m.rotation.set(0, Math.PI, Math.PI); page.add(m); }
    const rows = [[-1.0, 1.45, T.l[1], 0.1], [-0.55, 0.78, T.l[2], 0.18]].map(([z, hh, c, dl]) => { const q = new THREE.Group(), f = RIDGE.hills(R, hh), P = [[-w / 2 + 0.06, 0]]; for (let x = -w / 2 + 0.06; x <= w / 2 - 0.06; x += 0.05) P.push([x, Math.max(0.1, f(x) * 0.8)]); P.push([w / 2 - 0.06, 0]); const s = poly(P), e = K.sheet(s, T.paper, -0.012); e.position.y = 0.04; q.add(e, K.sheet(s, c)); q.position.set(0, 0.08, z); G.add(q); return [q, dl]; });
    return (t) => { const v = t < open ? 0 : E.back(clamp((t - open) / 0.62)); page.rotation.x = (1 - v) * (Math.PI / 2 - 0.02); for (const [q, dl] of rows) { q.visible = t > open + dl; q.rotation.x = -(1 - E.back(clamp((t - open - dl) / 0.5))) * (Math.PI / 2 - 0.05); } };
  },
  // Covers the whole picture until it is ripped open from top to bottom.
  tearsheet({ G, spec, sc }) {
    const T = pal(sc), open = spec.open ?? 1.3, R = rng(spec.seed ?? 3), PW = sc.wide ? 1920 : 1080, PH = sc.wide ? 1080 : 1920, N = sc.wide ? 28 : 46, line = Array.from({ length: N + 1 }, (_, i) => PW / 2 + Math.sin(i * 0.5) * 34 + (R() - 0.5) * 74), L = String(spec.text ?? '?').split('\n'), fc = spec.color || T.pop, short = L.length === 1 && L[0].length < 3;
    const art = (g) => { g.fillStyle = fc; g.fillRect(0, 0, PW, PH); g.globalAlpha = 0.09; g.fillStyle = '#000'; for (let y = 0; y * 34 < PH + 34; y++) for (let x = 0; x * 34 < PW + 34; x++) { g.beginPath(); g.arc(x * 34 + (y % 2) * 17, y * 34, 5, 0, 7); g.fill(); } g.globalAlpha = 1; let px = short ? (sc.wide ? 860 : 1150) : sc.wide ? 380 : 300; g.font = FONT(px); px *= Math.min(1, (PW * 0.83) / Math.max(...L.map((l) => g.measureText(l).width))); L.forEach((l, i) => write(g, l, PW / 2, PH * 0.47 + (i - (L.length - 1) / 2) * px * 1.12, px, light(fc) ? '#1c1810' : '#fffdf6')); };
    const half = (s) => {
      const t = tex(PW, PH, (g) => { const edge = (off) => { g.beginPath(); g.moveTo(s < 0 ? 0 : PW, 0); line.forEach((x, i) => g.lineTo(x + off * s * (0.6 + 0.4 * Math.sin(i * 2.7)), (i / N) * PH)); g.lineTo(s < 0 ? 0 : PW, PH); g.closePath(); }; g.save(); edge(-15); g.clip(); g.fillStyle = '#fffdf6'; g.fillRect(0, 0, PW, PH); g.restore(); g.save(); edge(13); g.clip(); art(g); g.restore(); });
      const mk = (o, r) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, ...o })); m.renderOrder = r; m.frustumCulled = false; G.add(m); return m; }; return [mk({ color: '#000', opacity: 0.26 }, 958), mk({}, 960), s];
    };
    // Until the rip starts the sheet is whole, so no seam gives the trick away.
    const whole = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex(PW, PH, art), depthTest: false, depthWrite: false, transparent: true })); whole.renderOrder = 961; whole.frustumCulled = false; G.add(whole);
    const H = [half(-1), half(1)], V = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion();
    return (t, p, cam) => {
      const d = 1.2, hh = Math.tan((cam.fov * Math.PI) / 360) * d * 2, w = hh * cam.aspect, W1 = Math.max(w, (hh * PW) / PH) * 1.03, H1 = Math.max(hh, (w * PH) / PW) * 1.03, tau = t - open, u = clamp(tau / 0.6), pre = clamp((tau + 0.3) / 0.3); G.visible = u < 1; whole.visible = tau < -0.3;
      const set = (o, x, y, a) => { o.position.copy(V.set(x, y, -d).applyMatrix4(cam.matrixWorld)); o.quaternion.copy(cam.quaternion).multiply(q.setFromAxisAngle(Z, a)); o.scale.set(W1, H1, 1); }; set(whole, 0, 0, 0);
      for (const [sh, m, s] of H) { sh.visible = m.visible = !whole.visible; const k = E.in(u) * 1.1 + pre * 0.018, a = -s * (0.014 * pre + 0.4 * E.in(u)), x = s * k * w * 0.95, y = -E.in(u) * hh * 0.24; set(sh, x - 0.012, y - 0.016, a); set(m, x, y, a); }
    };
  },
  // Height chart behind a line-up.
  chart({ G, sc, spec }) {
    const T = pal(sc), w = spec.w ?? 4.4, h = 4.6, ink = T.dark ? '#17171b' : T.ink, side = spec.w ? 330 : 215, t = tex(Math.round(w * 243.2), 1120, (g, W1, H1) => { g.fillStyle = T.paper; g.fillRect(0, 0, W1, H1); for (let i = 0; i <= 9; i++) { const y = H1 - (i / 9.2) * H1 - 6; g.fillStyle = ink; g.globalAlpha = i % 2 ? 0.22 : 0.9; g.fillRect(0, y, W1, i % 2 ? 3 : 6); g.globalAlpha = 1; if (i && !(i % 2)) { write(g, String(60 + i * 20), side, y - 34, 46, ink, 'left'); write(g, String(60 + i * 20), W1 - side, y - 34, 46, ink, 'right'); } } });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), sc.look === 'poster' ? new THREE.MeshBasicMaterial({ map: t }) : new THREE.MeshStandardMaterial({ map: t, roughness: 1 })); m.position.y = h / 2; m.receiveShadow = true; G.add(m);
  },
  // Flat sheet: colour halves, ranking rows, bands.
  panel({ G, spec, sc }) { const T = pal(sc), c = { base: T.base, l0: T.l[0], l1: T.l[1], l2: T.l[2], paper: T.paper, pop: T.pop, ink: T.ink }[spec.tone] || T.paper, s = spec.torn ? torn(spec.w, spec.h, rng(spec.seed ?? 4), 0.12, spec.torn) : rect(spec.w, spec.h), m = sc.look === 'poster' ? new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: spec.color || c, side: THREE.DoubleSide })) : paperKit(9).sheet(s, spec.color || c); m.position.y = spec.h / 2; G.add(m); },
  // A ring that hops from suspect to suspect and stops on one.
  ring({ G, spec, sc }) { const m = new THREE.Mesh(new THREE.TorusGeometry(spec.r ?? 0.62, 0.045, 12, 60), new THREE.MeshBasicMaterial({ color: spec.color || pal(sc).pop })), s = spec.stops || [[0, 0, 0]]; G.add(m); return (t) => { let i = 0; while (i < s.length - 1 && t >= s[i + 1][0]) i++; const a = s[i], b = s[i - 1] || a, u = E.expo(clamp((t - a[0]) / 0.2)); m.position.set(lerp(b[1], a[1], u), lerp(b[2], a[2], u), 0); m.scale.setScalar(i === s.length - 1 ? 1 + 0.06 * Math.sin((t - a[0]) * 14) : 1); }; },
};
