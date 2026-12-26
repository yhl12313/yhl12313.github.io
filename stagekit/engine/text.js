// Chunky layered 3D lettering, speech bubbles, stat cards (world space) and captions (screen space).
// Every layer can carry its own font, size, colours, outline and depth.
import * as THREE from 'three';
import { clamp, E, lerp, xform } from './util.js';
export const fontState = { base: 'BrawlLatin, BrawlKo, sans-serif' };
export const STYLES = {
  number: { at: [0, 3.42, -1.5], size: 1.75, max: 2.9, fill: ['#fff27a', '#ffc400'], depth: '#c4581a', rz: -0.03, layers: 9 },
  name: { at: [0, 0.42, 0.95], size: 0.62, max: 2.15, fill: ['#ffffff', '#ffe9a6'], depth: '#1a0b26', rz: 0.045, layers: 5 },
  title: { at: [0, 3.65, -0.4], size: 0.62, max: 2.75, fill: ['#ffffff', '#ffe26a'], depth: '#5a1f9a', rz: 0, layers: 6 },
  big: { at: [0, 1.9, 0.9], size: 1.1, max: 2.35, fill: ['#ffffff', '#ffd23a'], depth: '#c4281a', rz: 0.03, layers: 7 },
  vs: { at: [0, 1.5, 0.6], size: 1.0, max: 1.2, fill: ['#ffef6a', '#ff8a1a'], depth: '#a3141c', rz: 0.06, layers: 8 },
  bubble: { at: [0, 0, 0], size: 0.36, max: 2.0, fill: ['#1c1030', '#1c1030'], depth: '#1c1030', rz: 0, layers: 0 },
  stat: { at: [0, 3.25, -0.6], size: 0.72, max: 2.7, fill: ['#ffffff', '#ffe26a'], depth: '#1a0b26', rz: 0, layers: 5 },
};
const PX = 220;
export const fontCss = (s, px) => `${s.italic ? 'italic ' : ''}${s.weight || 400} ${px}px ${s.font ? `"${s.font}", ` : ''}${fontState.base}`;
const prep = (g, s, px) => { g.font = fontCss(s, px); if ('letterSpacing' in g) g.letterSpacing = `${((s.spacing ?? 0) * px).toFixed(2)}px`; };
const probe = new OffscreenCanvas(8, 8).getContext('2d');
const linesOf = (s, text) => (s.upper ? String(text).toUpperCase() : String(text)).split('\n');
function layout(s, text) { prep(probe, s, PX); const lines = linesOf(s, text), lh = PX * 1.08 * (s.leading ?? 1); return { lines, lh, w: Math.max(1, ...lines.map((l) => probe.measureText(l).width)), h: PX * 1.08 + lh * (lines.length - 1) }; }
// The size a layer really gets once automatic fitting has been applied.
export function effectiveSize(s, text = s.text) { const st = STYLES[s.style || 'title'], size = s.size ?? st.size; if (s.fit === false) return size; const w = layout(s, text ?? '').w * (size / PX), max = s.max ?? st.max; return w > max ? (size * max) / w : size; }
function face(s, text, mode, fill, stroke, sw) {
  const L = layout(s, text), pad = PX * 0.3 + (sw * PX) / 2, W = Math.ceil(L.w + pad * 2), H = Math.ceil(L.h + pad * 2), c = new OffscreenCanvas(W, H), g = c.getContext('2d');
  prep(g, s, PX); g.textAlign = s.align || 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.miterLimit = 2; const x = s.align === 'left' ? pad : s.align === 'right' ? W - pad : W / 2;
  L.lines.forEach((l, i) => {
    const y = pad + PX * 0.56 + i * L.lh;
    if (mode !== 'fill') { g.strokeStyle = stroke; g.lineWidth = PX * sw; if (sw > 0) g.strokeText(l, x, y); g.fillStyle = stroke; g.fillText(l, x, y); }
    if (mode !== 'back') { const gr = g.createLinearGradient(0, y - PX * 0.42, 0, y + PX * 0.42); gr.addColorStop(0.1, fill[0]); gr.addColorStop(0.95, fill[1]); g.fillStyle = gr; g.fillText(l, x, y); }
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return { t, W, H, pad };
}
function bubbleTex(s, text, tail) {
  const L = layout(s, text), px = PX * 0.36, k = px / PX, w = L.w * k, h = L.h * k, pad = 40, W = Math.ceil(w + pad * 2 + 24), H = Math.ceil(h + pad * 2 + 70), c = new OffscreenCanvas(W, H), g = c.getContext('2d');
  const x0 = 12, y0 = 12, bw = W - 24, bh = h + pad * 1.5, tx = W / 2 + tail * bw * 0.22; g.beginPath(); g.roundRect(x0, y0, bw, bh, s.round ?? 38); g.moveTo(tx - 26, y0 + bh - 4); g.lineTo(tx + tail * 34 * -1, y0 + bh + 46); g.lineTo(tx + 26, y0 + bh - 4);
  g.lineJoin = 'round'; g.lineWidth = 16 * ((s.stroke ?? 0.27) / 0.27); g.strokeStyle = s.strokeColor || '#150a24'; if (g.lineWidth > 0 && s.stroke !== 0) g.stroke(); g.fillStyle = s.bubbleColor || '#fff'; g.fill(); g.fillStyle = s.color || '#1c1030'; prep(g, s, px); g.textAlign = 'center'; g.textBaseline = 'middle';
  L.lines.forEach((l, i) => g.fillText(l, W / 2, y0 + pad * 0.75 + px * 0.56 + i * L.lh * k)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { t, W, H, k: 1 / px };
}
export function buildText(s) {
  const st = STYLES[s.style || 'title'], root = new THREE.Group(), inner = new THREE.Group(); root.add(inner); let hh = 0, ww = 0, made = null;
  const spec = { ...s, at: s.at || st.at };
  const mk = (tx, w, h, z, op = 1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, depthTest: s.style === 'number' && !s.front, opacity: op, side: THREE.DoubleSide })); m.position.z = z; m.renderOrder = !s.front && (s.style === 'number' || s.style === 'stat' || s.style === 'title') ? 2 : 8; inner.add(m); return m; };
  function make(text) {
    if (made === text) return; made = text; const seen = new Set(); for (const c of [...inner.children]) { if (!seen.has(c.material.map)) { seen.add(c.material.map); c.material.map.dispose(); } c.material.dispose(); c.geometry.dispose(); inner.remove(c); }
    const size = s.size ?? st.size, max = s.fit === false ? 99 : s.max ?? st.max;
    if (s.style === 'bubble') { const b = bubbleTex(s, text, s.side === 'left' ? 1 : -1); let u = size * b.k; if (b.W * u > max) u = max / b.W; ww = b.W * u; hh = b.H * u; mk(b.t, ww, hh, 0).position.y = hh / 2; return; }
    const fill = [s.color2 || (s.color ? '#ffffff' : st.fill[0]), s.color || st.fill[1]], d = s.depth || st.depth, sw = s.stroke ?? 0.27, A = face(s, text, 'back', fill, d, sw), B = face(s, text, 'both', fill, s.strokeColor || '#150a24', sw); let u = size / PX; const tw = (A.W - A.pad * 2) * u; if (tw > max) u *= max / tw; ww = (A.W - A.pad) * u; hh = (A.H - A.pad) * u; const n = Math.round(s.layers ?? st.layers), dz = size * 0.026;
    for (let i = 0; i < n; i++) { const m = mk(A.t, A.W * u, A.H * u, -dz * (n - i)); m.position.x = -(n - i) * u * 1.6; m.position.y = -(n - i) * u * 2.6; } mk(B.t, B.W * u, B.H * u, 0);
  }
  const value = (t) => { if (!s.count) return s.text; const c = s.count, u = E.out(clamp((t - (s.enter?.t ?? 0) - (c.delay ?? 0.1)) / (c.dur ?? 0.8))), v = lerp(c.from ?? 0, c.to, u); return `${c.prefix || ''}${v.toFixed(c.decimals ?? 0)}${c.suffix || ''}${s.text ? '\n' + s.text : ''}`; };
  make(value(1e6));
  return { root, spec,
    update(t, camera, actors) {
      const x = xform(spec, t); root.visible = x.vis; if (!x.vis) return; make(value(t)); let p = x.p;
      if (s.on) { const a = actors[s.on]; const b = a?.box(t); if (!b) { root.visible = false; return; } const sd = s.side === 'left' ? -1 : 1; p = [b.x + sd * (s.dx ?? 0.35) + x.p[0], b.y + b.h * 0.98 + (s.dy ?? 0) + x.p[1], b.z + 0.25]; const hw = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect * Math.abs(camera.position.z - p[2]) * 0.94 - ww / 2; if (hw > 0) p[0] = clamp(p[0], camera.position.x - hw, camera.position.x + hw); }
      root.position.set(...p); root.rotation.y = Math.atan2(camera.position.x - p[0], camera.position.z - p[2]) * 0.6 + x.ry; const fl = s.float === false ? 0 : Math.sin(t * 2.2) * 0.012; inner.rotation.z = (s.rz ?? st.rz ?? 0) + x.rz + fl; inner.scale.set(x.sx, x.sy, 1); for (const c of inner.children) c.material.opacity = x.op * (s.opacity ?? 1);
    },
    corners() { root.updateWorldMatrix(true, true); const o = []; const y0 = s.style === 'bubble' ? 0 : -hh / 2, y1 = s.style === 'bubble' ? hh : hh / 2; for (const [X, Y] of [[-ww / 2, y0], [ww / 2, y0], [ww / 2, y1], [-ww / 2, y1]]) o.push(inner.localToWorld(new THREE.Vector3(X, Y, 0))); return o; },
  };
}

// Captions: *word* is highlighted. Drawn on a 2D canvas in output pixels.
export function drawCaptions(g, W, H, caps, t) {
  g.clearRect(0, 0, W, H); const rects = []; const S = Math.min(W, H * 0.8) / 1080;
  for (const c of caps) {
    if (t < c.t || t >= c.end) continue; const px = (c.size ?? 86) * S, sw = c.stroke ?? 0.3; prep(g, c, px); g.textBaseline = 'middle'; g.lineJoin = 'round'; const max = W * (c.width ?? 0.86), lines = [];
    for (const raw of linesOf(c, c.text)) { let line = [], lw = 0, hl = false; const words = raw.split(/(\s+)/); for (const w of words) { const parts = w.split(/(\*)/).filter(Boolean); let ww = 0; const segs = []; for (const p of parts) { if (p === '*') { hl = !hl; continue; } const m = g.measureText(p).width; segs.push({ p, m, hl }); ww += m; } if (lw + ww > max && line.length) { lines.push(line); line = []; lw = 0; if (/^\s+$/.test(w)) continue; } line.push(...segs); lw += ww; } lines.push(line); }
    const pos = c.y ?? { top: 0.115, mid: 0.5, bottom: 0.79 }[c.pos || 'bottom'] ?? 0.79, lh = px * 1.24 * (c.leading ?? 1), u = E.back(clamp((t - c.t) / 0.16)), cy = H * pos, cx = W * (c.x ?? 0.5); let mw = 0; g.save(); g.translate(cx, cy); g.scale(0.7 + 0.3 * u, 0.7 + 0.3 * u); g.globalAlpha = clamp((t - c.t) / 0.05);
    lines.forEach((L, i) => { const tw = L.reduce((a, s) => a + s.m, 0); mw = Math.max(mw, tw); const y = (i - (lines.length - 1) / 2) * lh; for (const pass of [0, 1]) { let x = -tw / 2; for (const s of L) { g.textAlign = 'left'; if (!pass) { if (sw > 0) { g.strokeStyle = c.strokeColor || '#150a24'; g.lineWidth = px * sw; g.strokeText(s.p, x, y + px * 0.04); } } else { g.fillStyle = s.hl ? c.hl || '#ffdf3a' : c.color || '#fff'; g.fillText(s.p, x, y); } x += s.m; } } });
    g.restore(); rects.push({ cap: c, x0: cx - mw / 2, x1: cx + mw / 2, y0: cy - (lines.length * lh) / 2, y1: cy + (lines.length * lh) / 2 });
  }
  return rects;
}