// Channel stage: a game map built in 3D and seen from above. Walls, crates, bushes and ponds are solid,
// lit by one sun with real shadows, and the ground walks past as if someone were playing on it.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng, clamp, lerp, E } from './util.js';
export const ARENA_SETS = { map: '맵', glow: '맵과 빛' };
const mix = (a, b, k) => { const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
const DK = '#120a24', LT = '#ffffff', PITCH = 1.03;

// Ground paint: large diamonds, cracks, specks. Repeats every eight tiles.
const paint = new Map();
function groundTex(base) {
  if (paint.has(base)) return paint.get(base); const S = 1024, u = S / 8, c = new OffscreenCanvas(S, S), g = c.getContext('2d'), R = rng(41); g.fillStyle = base; g.fillRect(0, 0, S, S);
  for (let y = -1; y < 6; y++) for (let x = -1; x < 6; x++) { const cx = (x * 2 + (y & 1)) * u, cy = y * 2 * u; g.fillStyle = mix(base, (x + y) & 1 ? LT : DK, 0.06); g.beginPath(); g.moveTo(cx, cy - u * 1.4); g.lineTo(cx + u * 0.95, cy); g.lineTo(cx, cy + u * 1.4); g.lineTo(cx - u * 0.95, cy); g.fill(); }
  g.strokeStyle = mix(base, DK, 0.3); g.lineWidth = u * 0.04; g.lineJoin = 'round'; for (let i = 0; i < 7; i++) { let x = u + R() * (S - u * 2), y = u + R() * (S - u * 2), a = R() * 6.3; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { a += (R() - 0.5) * 1.5; x += Math.cos(a) * u * 0.3; y += Math.sin(a) * u * 0.22; g.lineTo(x, y); } g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.userData.shared = true; paint.set(base, t); if (paint.size > 10) { const [k, v] = paint.entries().next().value; v.dispose(); paint.delete(k); } return t;
}
// Walls in short runs, bushes in patches, crates in pairs, now and then a pond.
function layout(seed, cols, rows) {
  const R = rng(seed), M = Array.from({ length: rows }, () => Array(cols).fill(0)), fill = (x, y, w, h, v) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (M[j] && i >= 0 && i < cols && !M[j][i]) M[j][i] = v; }, ponds = [];
  for (let y = 0; y < rows; y += 3) for (let x = Math.floor(R() * 2); x < cols; x += 4) { const q = R(), jx = x + Math.floor(R() * 2), jy = y + Math.floor(R() * 2); if (q < 0.34) { fill(jx, jy, 2 + Math.floor(R() * 2), 1, 1); if (R() < 0.6) fill(jx, jy + 1, 1, 1, 1); } else if (q < 0.7) fill(jx, jy, 2 + Math.floor(R() * 2), 1 + Math.floor(R() * 2), 2); else if (q < 0.85) fill(jx, jy, 2, 1, 3); else if (q < 0.93) { let ok = jx + 3 <= cols && jy + 2 <= rows; for (let j = jy; j < jy + 2; j++) for (let i = jx; i < jx + 3; i++) if (M[j]?.[i]) ok = false; if (ok) { fill(jx, jy, 3, 2, 4); ponds.push([jx, jy]); } } }
  return { M, R, ponds };
}
const HALO = 'varying vec2 v;uniform vec3 c;uniform float k,tm;void main(){vec2 d=v-.5;float r=length(d)*2.,s=smoothstep(.1,.9,sin(atan(d.y,d.x)*9.+tm*.5));gl_FragColor=vec4(c,(exp(-r*r*5.)*.62+s*.2*smoothstep(.1,.35,r)*smoothstep(1.,.35,r))*k);}';

export function buildArenaStage(kit, sc, seed) {
  const T = sc.pal, st = sc.st || {}, g = new THREE.Group(), wide = !!sc.wide, cuts = sc.cuts || [], S = wide ? 0.98 : 0.76, cols = wide ? 32 : 22, rows = wide ? 22 : 26, { M, R, ponds } = layout((seed >>> 3) % 97, cols, rows), mats = [];
  // The board leans towards the camera, so a level camera looks down on it. Everything on it stands up from the board.
  const board = new THREE.Group(), move = new THREE.Group(); board.rotation.x = PITCH; board.position.set(0, 1.72, -6); board.scale.setScalar(S); board.add(move); g.add(board);
  const mat = (o = {}) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0, ...o }); mats.push(m); return m; }, X = (i) => i - cols / 2 + 0.5, Z = (j) => j - rows / 2 + 0.5, O = new THREE.Object3D(), C = new THREE.Color();
  const many = (geo, L, o, cast = true) => { if (!L.length) return null; const m = new THREE.InstancedMesh(geo, mat(o), L.length); L.forEach((q, i) => { O.position.set(...q.p); O.rotation.set(...(q.r || [0, 0, 0])); O.scale.set(...(q.s || [1, 1, 1])); O.updateMatrix(); m.setMatrixAt(i, O.matrix); m.setColorAt(i, C.set(q.c)); }); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; move.add(m); return m; };
  const tx = groundTex(T.base), gm = new THREE.Mesh(new THREE.PlaneGeometry(96, 96), mat({ map: tx, roughness: 0.95 })), uv = gm.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 12, uv.getY(i) * 12); gm.rotation.x = -Math.PI / 2; gm.receiveShadow = true; move.add(gm);
  const [block, bush, crate] = T.l, walls = [], crates = [], leaves = [], bits = [];
  M.forEach((row, j) => row.forEach((v, i) => {
    const x = X(i), z = Z(j); if (v === 1) walls.push([x, z]); if (v === 3) crates.push([x, z]);
    if (v === 2) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { const h = 0.78 + R() * 0.34, k = R(); leaves.push({ p: [x - 0.33 + a * 0.33 + (b % 2 ? 0.1 : -0.04) + (R() - 0.5) * 0.08, 0, z - 0.33 + b * 0.33 + (R() - 0.5) * 0.08], r: [(R() - 0.5) * 0.3, R() * 6.3, (R() - 0.5) * 0.34], s: [1, h, 1], c: k < 0.3 ? mix(bush, DK, 0.16) : k > 0.72 ? mix(bush, LT, 0.16) : bush }); }
    if (!v && R() < 0.3) { const s = 0.05 + R() * 0.07; bits.push({ p: [x + (R() - 0.5) * 0.8, s * 0.4, z + (R() - 0.5) * 0.8], r: [R() * 3, R() * 3, 0], s: [s, s * 0.8, s], c: mix(T.base, R() < 0.5 ? LT : DK, 0.24) }); }
  }));
  const box = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 3, r), at = (L, y, c, r) => L.map(([x, z]) => ({ p: [x, y, z], c, r }));
  many(box(0.99, 0.86, 0.99, 0.12), at(walls, 0.43, block), { roughness: 0.62 }); many(box(0.66, 0.08, 0.66, 0.04), at(walls, 0.87, mix(block, DK, 0.17)), { roughness: 0.7 }, false); many(box(0.52, 0.08, 0.52, 0.04), at(walls, 0.885, mix(block, LT, 0.12)), { roughness: 0.6 }, false); many(box(0.25, 0.06, 0.25, 0.03), at(walls, 0.93, mix(block, LT, 0.42), [0, Math.PI / 4, 0]), { roughness: 0.5 }, false);
  many(box(0.96, 0.8, 0.96, 0.07), at(crates, 0.4, crate), { roughness: 0.85 }); many(box(0.7, 0.04, 0.7, 0.02), at(crates, 0.8, mix(crate, DK, 0.38)), {}, false); many(box(0.86, 0.07, 0.15, 0.03), at(crates, 0.82, mix(crate, LT, 0.14), [0, Math.PI / 4, 0]), {}, false); many(box(0.7, 0.52, 0.04, 0.02), crates.map(([x, z]) => ({ p: [x, 0.4, z + 0.475], c: mix(crate, DK, 0.3) })), {}, false);
  const leaf = new THREE.LatheGeometry([[0.001, 0], [0.15, 0.06], [0.2, 0.3], [0.17, 0.62], [0.09, 0.88], [0.001, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 9), bushes = many(leaf, leaves, { roughness: 0.7 }); many(new THREE.DodecahedronGeometry(1, 0), bits, { flatShading: true });
  // Ponds: a stone lip, water sunk inside it, and glints that drift.
  const glints = []; for (const [i, j] of ponds) {
    const cx = X(i) + 1, cz = Z(j) + 0.5, lip = mix(T.base, LT, 0.2); for (const [x, z, w, d] of [[0, -0.98, 3, 0.2], [0, 0.98, 3, 0.2], [-1.45, 0, 0.2, 1.9], [1.45, 0, 0.2, 1.9]]) { const b = new THREE.Mesh(box(w, 0.26, d, 0.07), mat({ color: lip })); b.userData.c = lip; b.position.set(cx + x, 0.08, cz + z); b.castShadow = b.receiveShadow = true; move.add(b); }
    const w = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.85), mat({ color: '#1f8fd0', roughness: 0.65 })); w.userData.c = '#1f8fd0'; w.rotation.x = -Math.PI / 2; w.position.set(cx, 0.025, cz); w.receiveShadow = true; move.add(w);
    for (let k = 0; k < 5; k++) { const q = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.3, 3, 6), mat({ color: '#a8e4ff' })); q.userData.c = '#a8e4ff'; q.rotation.z = Math.PI / 2; q.position.set(cx + (R() - 0.5) * 2, 0.03, cz + (k - 2) * 0.32); q.userData.x = q.position.x; q.userData.f = R() * 6; glints.push(q); move.add(q); }
  }
  const halo = st.scene === 'glow' && new THREE.Mesh(new THREE.PlaneGeometry(wide ? 13 : 9, wide ? 13 : 9), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(mix(T.base, LT, 0.62)) }, k: { value: 1 }, tm: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: HALO })); if (halo) { halo.position.set(0, 2, -1.8); g.add(halo); }
  const sun = new THREE.DirectionalLight('#fff6e6', 3), b = wide ? 12 : 8; sun.position.set(-7, 11, 3.5); sun.target.position.set(0, 1.7, -6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -b, right: b, top: b, bottom: -b, near: 1, far: 34 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3; const hemi = new THREE.HemisphereLight('#ffffff', '#b9a8cf', 1.9); g.add(sun, sun.target, hemi);
  // Each cut jumps to another part of the map; in between the view keeps walking.
  const Q = rng(seed + 5), legs = [0, ...cuts].map(() => { const a = Q() * 6.28; return [(Q() - 0.5) * 6, (Q() - 0.5) * 5, Math.cos(a), Math.sin(a)]; }), mx = wide ? 5 : 5.5, mz = wide ? 4 : 5; let sway = -1;
  return { group: g, fog: new THREE.Fog(T.base, 60, 90), T, bgU: {}, update(t) {
    let i = 0; while (i < cuts.length && t >= cuts[i]) i++; const [x, z, dx, dz] = legs[i], k = (t - (i ? cuts[i - 1] : 0)) * 0.42; move.position.set(-clamp(x + dx * k, -mx, mx), 0, -clamp(z + dz * k, -mz, mz));
    let d = 0; for (const e of sc.events) if (e.type === 'dark' && t >= e.t) d = lerp(d, e.level ?? 0.85, clamp((t - e.t) / (e.dur ?? 0.25)));
    const f = st.dimAt === undefined ? 1 : lerp(1, 0.42, E.out(clamp((t - st.dimAt) / 0.25))), q = (st.light ?? 1) * (1 - d * 0.95) * f; for (const m of mats) m.color.set('#ffffff').multiplyScalar(q); for (const o of move.children) if (o.userData.c) o.material.color.set(o.userData.c).multiplyScalar(q);
    if (bushes && t !== sway) { sway = t; leaves.forEach((l, n) => { O.position.set(...l.p); O.rotation.set(l.r[0], l.r[1], l.r[2] + Math.sin(t * 2.2 + l.p[0] * 0.8 + l.p[2]) * 0.06); O.scale.set(...l.s); O.updateMatrix(); bushes.setMatrixAt(n, O.matrix); }); bushes.instanceMatrix.needsUpdate = true; }
    for (const o of glints) o.position.x = o.userData.x + Math.sin(t * 1.1 + o.userData.f) * 0.14; if (halo) { halo.material.uniforms.k.value = 1 - d; halo.material.uniforms.tm.value = t; }
    sun.intensity = 3 * (1 - d); hemi.intensity = 1.9 * (1 - d);
  } };
}
