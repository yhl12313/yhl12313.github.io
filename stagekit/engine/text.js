// Chunky layered 3D lettering, speech bubbles, stat cards (world space) and captions (screen space).
// Every layer can carry its own font, size, colours, outline and depth.
import * as THREE from 'three';
import { clamp, E, lerp } from './util.js';
import { xform, byLetter, letterGap } from './motion.js';
export const fontState = { user: '', base: 'BrawlLatin, BrawlKo, "Pretendard Variable", sans-serif' };
export const STYLES = {
  number: { at: [0, 3.42, -1.5], size: 1.75, max: 2.9, fill: ['#fff27a', '#ffc400'], depth: '#c4581a', rz: -0.03, layers: 9 },
  name: { at: [0, 0.42, 0.95], size: 0.62, max: 2.15, fill: ['#ffffff', '#ffe9a6'], depth: '#1a0b26', rz: 0.045, layers: 5 },
  title: { at: [0, 3.65, -0.4], size: 0.62, max: 2.75, fill: ['#ffffff', '#ffe26a'], depth: '#5a1f9a', rz: 0, layers: 6 },
  big: { at: [0, 1.9, 0.9], size: 1.1, max: 2.35, fill: ['#ffffff', '#ffd23a'], depth: '#c4281a', rz: 0.03, layers: 7 },
  vs: { at: [0, 1.5, 0.6], size: 1.0, max: 1.2, fill: ['#ffef6a', '#ff8a1a'], depth: '#a3141c', rz: 0.06, layers: 8 },
  bubble: { at: [0, 0, 0], size: 0.36, max: 2.0, fill: ['#1c1030', '#1c1030'], depth: '#1c1030', rz: 0, layers: 0 },
  stat: { at: [0, 3.25, -0.6], size: 0.72, max: 2.7, fill: ['#ffffff', '#ffe26a'], depth: '#1a0b26', rz: 0, layers: 5 },
};
// A layer's defaults: the look's own lettering when there is one, otherwise the game-map lettering.
export const styleOf = (s) => (s?.base ? { ...STYLES[s.style || 'title'], ...s.base } : STYLES[s?.style || 'title']);
const PX = 220;
export const fontCss = (s, px) => `${s.italic ? 'italic ' : ''}${s.weight || 400} ${px}px ${s.font ? `"${s.font}", ` : ''}${fontState.user}${s.base?.font ? `"${s.base.font}", ` : ''}${fontState.base}`;
const prep = (g, s, px) => { g.font = fontCss(s, px); if ('letterSpacing' in g) g.letterSpacing = `${((s.spacing ?? s.base?.spacing ?? 0) * px).toFixed(2)}px`; };
const probe = new OffscreenCanvas(8, 8).getContext('2d');
const linesOf = (s, text) => (s.upper ? String(text).toUpperCase() : String(text)).split('\n');
function layout(s, text) { prep(probe, s, PX); const lines = linesOf(s, text), lh = PX * 1.08 * (s.leading ?? 1); return { lines, lh, w: Math.max(1, ...lines.map((l) => probe.measureText(l).width)), h: PX * 1.08 + lh * (lines.length - 1) }; }
// The size a layer really gets once automatic fitting has been applied.
export function effectiveSize(s, text = s.text) { const st = styleOf(s), size = s.size ?? st.size; if (s.fit === false) return size; const w = layout(s, text ?? '').w * (size / PX), max = s.max ?? st.max; return w > max ? (size * max) / w : size; }
// Torn paper strip behind the words.
function strip(g, x, y, w, h, n) { const j = (i, k) => Math.sin(i * 12.9898 + n * 3.1) * k, m = 9; g.beginPath(); g.moveTo(x, y + j(1, 3)); g.lineTo(x + w * 0.5, y + j(2, 4)); g.lineTo(x + w, y + j(3, 3)); for (let i = 1; i < m; i++) g.lineTo(x + w + j(i * 1.7 + 4, 9), y + (h * i) / m); g.lineTo(x + w, y + h + j(5, 3)); g.lineTo(x + w * 0.5, y + h + j(6, 4)); g.lineTo(x, y + h + j(7, 3)); for (let i = m - 1; i > 0; i--) g.lineTo(x + j(i * 2.3 + 9, 9), y + (h * i) / m); g.closePath(); g.fill(); }
function face(s, text, mode, fill, stroke, sw, plate, blur = 0) {
  const L = layout(s, text), pad = PX * (plate ? 0.42 : 0.3) + (sw * PX) / 2 + blur * 2, W = Math.ceil(L.w + pad * 2), H = Math.ceil(L.h + pad * 2), c = new OffscreenCanvas(W, H), g = c.getContext('2d');
  prep(g, s, PX); g.textAlign = s.align || 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.miterLimit = 2; if (blur) g.filter = `blur(${blur}px)`; if (plate) { g.fillStyle = blur ? '#000' : plate; strip(g, pad - PX * 0.24, pad - PX * 0.02, L.w + PX * 0.48, L.h + PX * 0.06, text.length); } const x = s.align === 'left' ? pad : s.align === 'right' ? W - pad : W / 2;
  L.lines.forEach((l, i) => {
    const y = pad + PX * 0.56 + i * L.lh;
    if (mode !== 'fill') { g.strokeStyle = stroke; g.lineWidth = PX * sw; if (sw > 0) g.strokeText(l, x, y); g.fillStyle = stroke; g.fillText(l, x, y); }
    if (mode !== 'back') { const gr = g.createLinearGradient(0, y - PX * 0.42, 0, y + PX * 0.42); gr.addColorStop(0.1, fill[0]); gr.addColorStop(0.95, fill[1]); g.fillStyle = gr; g.fillText(l, x, y); }
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return { t, W, H, pad };
}
function bubbleTex(s, text, tail, st) {
  const L = layout(s, text), px = PX * 0.36, k = px / PX, w = L.w * k, h = L.h * k, pad = 40, W = Math.ceil(w + pad * 2 + 24), H = Math.ceil(h + pad * 2 + 70), c = new OffscreenCanvas(W, H), g = c.getContext('2d');
  const x0 = 12, y0 = 12, bw = W - 24, bh = h + pad * 1.5, tx = W / 2 + tail * bw * 0.22; g.beginPath(); g.roundRect(x0, y0, bw, bh, s.round ?? 38); g.moveTo(tx - 26, y0 + bh - 4); g.lineTo(tx + tail * 34 * -1, y0 + bh + 46); g.lineTo(tx + 26, y0 + bh - 4);
  g.lineJoin = 'round'; const sw = s.stroke ?? st.stroke ?? 0.27; g.lineWidth = 16 * (sw / 0.27) || 1; g.strokeStyle = s.strokeColor || '#150a24'; if (sw > 0) g.stroke(); if (st.shadow) { g.shadowColor = 'rgba(0,0,0,.34)'; g.shadowBlur = 11; g.shadowOffsetX = 5; g.shadowOffsetY = 8; } g.fillStyle = s.bubbleColor || st.plate || '#fff'; g.fill(); g.shadowColor = 'transparent'; g.fillStyle = s.color || st.fill[1]; prep(g, s, px); g.textAlign = 'center'; g.textBaseline = 'middle';
  L.lines.forEach((l, i) => g.fillText(l, W / 2, y0 + pad * 0.75 + px * 0.56 + i * L.lh * k)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { t, W, H, k: 1 / px };
}
export function buildText(s) {
  const st = styleOf(s), behind = s.base ? (s.at || st.at)[2] < 0 && !s.front : !s.front && (s.style === 'number' || s.style === 'stat' || s.style === 'title'), plate = s.plate === false ? null : s.plate || st.plate, root = new THREE.Group(), inner = new THREE.Group(); root.add(inner); let hh = 0, ww = 0, made = null, letters = null;
  // Lettering arrives letter by letter when its entrance asks for it. Strips, bubbles, counters and stacked lines move as one piece.
  const split = byLetter(s.enter) && !plate && !s.count && s.style !== 'bubble' && !String(s.text).includes('\n') && [...String(s.text).trim()].length > 1, grounded = ['hop', 'drop', 'jump'].includes(s.enter?.type);
  const spec = { ...s, at: s.at || st.at };
  const mk = (tx, w, h, z, op = 1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, depthTest: s.base ? behind : s.style === 'number' && !s.front, opacity: op, side: THREE.DoubleSide })); m.position.z = z; m.renderOrder = behind ? 2 : 8; inner.add(m); return m; };
  const wipe = (g) => { const seen = new Set(); for (const c of [...g.children]) { if (c.isGroup) wipe(c); else { if (!seen.has(c.material.map)) { seen.add(c.material.map); c.material.map.dispose(); } c.material.dispose(); c.geometry.dispose(); } g.remove(c); } };
  function make(text) {
    if (made === text) return; made = text; wipe(inner); letters = null;
    const size = s.size ?? st.size, max = s.fit === false ? 99 : s.max ?? st.max;
    if (s.style === 'bubble') { const b = bubbleTex(s, text, s.side === 'left' ? 1 : -1, st); let u = size * b.k; if (b.W * u > max) u = max / b.W; ww = b.W * u; hh = b.H * u; mk(b.t, ww, hh, 0).position.y = hh / 2; return; }
    const fill = [s.color2 || (s.color ? (s.base ? s.color : '#ffffff') : st.fill[0]), s.color || st.fill[1]], d = s.depth || st.depth, sw = s.stroke ?? st.stroke ?? 0.27, n = Math.round(s.layers ?? st.layers); if (split) return pieces(text, size, max, fill, d, sw, n); const B = face(s, text, 'both', fill, s.strokeColor || st.strokeColor || '#150a24', sw, plate), A = n > 0 ? face(s, text, 'back', fill, d, sw, plate && d) : B; let u = size / PX; const tw = (A.W - A.pad * 2) * u; if (tw > max) u *= max / tw; ww = (A.W - A.pad) * u; hh = (A.H - A.pad) * u; const dz = size * 0.026; if (st.shadow && s.shadow !== false) { const q = face(s, text, 'back', fill, '#000', sw, plate && '#000', 13), m = mk(q.t, q.W * u, q.H * u, -dz * n - 0.03, st.shadow); m.userData.k = st.shadow; m.position.x = size * 0.05; m.position.y = -size * 0.075; }
    for (let i = 0; i < n; i++) { const m = mk(A.t, A.W * u, A.H * u, -dz * (n - i)); m.position.x = -(n - i) * u * 1.6; m.position.y = -(n - i) * u * 2.6; } mk(B.t, B.W * u, B.H * u, 0);
  }
  // One group per letter: every outline is drawn before any face, so neighbours never cover each other.
  function pieces(text, size, max, fill, d, sw, n) {
    const T = s.upper ? text.toUpperCase() : String(text), C = [...T], L = layout(s, T), k0 = size / PX, u = L.w * k0 > max ? max / L.w : k0, dz = size * 0.026, line = s.strokeColor || st.strokeColor || '#150a24', gap = PX * 0.3; ww = (L.w + gap + sw * PX * 0.5) * u; hh = (L.h + gap + sw * PX * 0.5) * u; const total = C.filter((c) => c.trim()).length; letters = []; let acc = '';
    for (const c of C) { prep(probe, s, PX); const a = probe.measureText(acc).width; acc += c; const b = probe.measureText(acc).width; if (!c.trim()) continue; const G = new THREE.Group(), x = ((a + b) / 2 - L.w / 2) * u, put = (f, z, ox, oy, o, op) => { const m = mk(f.t, f.W * u, f.H * u, z, op); inner.remove(m); G.add(m); m.position.set(ox, hh / 2 + oy, z); m.renderOrder += o; return m; };
      if (st.shadow && s.shadow !== false) { const m = put(face(s, c, 'back', fill, '#000', sw, null, 13), -dz * n - 0.03, size * 0.05, -size * 0.075, 0, st.shadow); m.userData.k = st.shadow; } if (n > 0) { const A = face(s, c, 'back', fill, d, sw, null); for (let i = 0; i < n; i++) put(A, -dz * (n - i), -(n - i) * u * 1.6, -(n - i) * u * 2.6, 0.1); } put(face(s, c, 'back', fill, line, sw, null), 0, 0, 0, 0.2); put(face(s, c, 'fill', fill, line, sw, null), 0.002, 0, 0, 0.3);
      inner.add(G); const e = { ...s.enter, t: (s.enter.t ?? 0) + letters.length * letterGap(s.enter, total), lean: letters.length % 2 ? -1 : 1 }; letters.push({ G, x, spec: { at: [0, 0, 0], enter: e } }); }
  }
  const whole = split ? { ...spec, enter: undefined } : spec, value = (t) => { if (!s.count) return s.text; const c = s.count, u = E.soft(clamp((t - (s.enter?.t ?? 0) - (c.delay ?? 0.1)) / (c.dur ?? 0.8))), v = lerp(c.from ?? 0, c.to, u); return `${c.prefix || ''}${v.toFixed(c.decimals ?? 0)}${c.suffix || ''}${s.text ? '\n' + s.text : ''}`; };
  make(value(1e6));
  return { root, spec,
    update(t, camera, actors) {
      const x = xform(whole, t); root.visible = x.vis && !(split && t < s.enter.t); if (!root.visible) return; make(value(t)); let p = x.p;
      if (s.on) { const a = actors[s.on]; const b = a?.box(t); if (!b) { root.visible = false; return; } const sd = s.side === 'left' ? -1 : 1; p = [b.x + sd * (s.dx ?? 0.35) + x.p[0], b.y + b.h * 0.98 + (s.dy ?? 0) + x.p[1], b.z + 0.25]; const hw = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect * Math.abs(camera.position.z - p[2]) * 0.94 - ww / 2; if (hw > 0) p[0] = clamp(p[0], camera.position.x - hw, camera.position.x + hw); }
      root.position.set(...p); root.rotation.y = Math.atan2(camera.position.x - p[0], camera.position.z - p[2]) * (st.still ? 0 : 0.6) + x.ry; inner.rotation.x = x.rx; const y0 = s.style === 'bubble' ? 0 : hh / 2; inner.position.set(0, x.rx ? y0 * (Math.cos(x.rx) - 1) : grounded ? y0 * (x.sy - 1) : 0, x.rx ? y0 * Math.sin(x.rx) : 0); const fl = s.float === false || st.still ? 0 : Math.sin(t * 2.2) * 0.012; inner.rotation.z = (s.rz ?? st.rz ?? 0) + x.rz + fl; inner.scale.set(x.sx, x.sy, 1); const op = x.op * (s.opacity ?? 1), fade = (c, k) => { c.material.opacity = k * (c.userData.k ?? 1); };
      if (letters) for (const l of letters) { const q = xform(l.spec, t); l.G.visible = q.vis; if (!q.vis) continue; l.G.position.set(l.x + q.p[0], q.p[1] - hh / 2, 0); l.G.rotation.set(0, q.ry, q.rz); l.G.scale.set(q.sx, q.sy, 1); for (const c of l.G.children) fade(c, op * q.op); } else for (const c of inner.children) fade(c, op);
    },
    corners() { root.updateWorldMatrix(true, true); const o = []; const y0 = s.style === 'bubble' ? 0 : -hh / 2, y1 = s.style === 'bubble' ? hh : hh / 2; for (const [X, Y] of [[-ww / 2, y0], [ww / 2, y0], [ww / 2, y1], [-ww / 2, y1]]) o.push(inner.localToWorld(new THREE.Vector3(X, Y, 0))); return o; },
  };
}

// Captions: *word* is highlighted. Drawn on a 2D canvas in output pixels.
export function drawCaptions(g, W, H, caps, t) {
  g.clearRect(0, 0, W, H); const rects = []; const S = Math.min(W, H * 0.8) / 1080;
  for (const c of caps) {
    if (t < c.t || t >= c.end) continue; const cb = c.base || {}, px = (c.size ?? 86) * S, sw = c.stroke ?? cb.stroke ?? 0.3, plate = c.plate === false ? null : cb.plate; prep(g, c, px); g.textBaseline = 'middle'; g.lineJoin = 'round'; const max = W * (c.width ?? 0.86), lines = [];
    for (const raw of linesOf(c, c.text)) { let line = [], lw = 0, hl = false; const words = raw.split(/(\s+)/); for (const w of words) { const parts = w.split(/(\*)/).filter(Boolean); let ww = 0; const segs = []; for (const p of parts) { if (p === '*') { hl = !hl; continue; } const m = g.measureText(p).width; segs.push({ p, m, hl }); ww += m; } if (lw + ww > max && line.length) { lines.push(line); line = []; lw = 0; if (/^\s+$/.test(w)) continue; } line.push(...segs); lw += ww; } lines.push(line); }
    const pos = c.y ?? { top: 0.115, mid: 0.5, bottom: 0.79 }[c.pos || 'bottom'] ?? 0.79, lh = px * 1.24 * (c.leading ?? 1), u = E.back(clamp((t - c.t) / 0.26)), cy = H * pos, cx = W * (c.x ?? 0.5); let mw = 0; g.save(); g.translate(cx, cy); g.translate(0, (1 - u) * px * 0.35); g.scale(0.82 + 0.18 * u, 0.82 + 0.18 * u); g.globalAlpha = E.sineInOut(clamp((t - c.t) / 0.09));
    lines.forEach((L, i) => { const tw = L.reduce((a, s) => a + s.m, 0); mw = Math.max(mw, tw); const y = (i - (lines.length - 1) / 2) * lh; if (plate) { g.fillStyle = plate; g.fillRect(-tw / 2 - px * 0.24, y - lh * 0.53, tw + px * 0.48, lh * 1.06); } for (const pass of [0, 1]) { let x = -tw / 2; for (const s of L) { g.textAlign = 'left'; if (!pass) { if (sw > 0) { g.strokeStyle = c.strokeColor || '#150a24'; g.lineWidth = px * sw; g.strokeText(s.p, x, y + px * 0.04); } } else { g.fillStyle = s.hl ? c.hl || cb.hl || '#ffdf3a' : c.color || cb.color || '#fff'; g.fillText(s.p, x, y); } x += s.m; } } });
    g.restore(); rects.push({ cap: c, x0: cx - mw / 2, x1: cx + mw / 2, y0: cy - (lines.length * lh) / 2, y1: cy + (lines.length * lh) / 2 });
  }
  return rects;
}