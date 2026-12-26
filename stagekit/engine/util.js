// Pure functions of time. Nothing here reads a clock or Math.random, so every render is identical.
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, u) => a + (b - a) * u;
export const lerp3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
export const E = {
  linear: (u) => u, in: (u) => u * u * u, out: (u) => 1 - (1 - u) ** 3, inOut: (u) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2),
  expo: (u) => (u >= 1 ? 1 : 1 - 2 ** (-10 * u)), expoIn: (u) => (u <= 0 ? 0 : 2 ** (10 * u - 10)),
  back: (u) => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2,
  elastic: (u) => (u <= 0 ? 0 : u >= 1 ? 1 : 2 ** (-9 * u) * Math.sin((u * 8 - 0.75) * ((2 * Math.PI) / 3)) + 1),
};
export const ease = (n) => E[n] || E.inOut;
export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
// Loudness of a character's voice at time t, 0..1, from 30 Hz envelopes.
export const talkLevel = (L, t) => { let v = 0; for (const s of L || []) { const i = (t - s.t) * 30; if (i < 0 || i >= s.env.length) continue; const a = Math.floor(i); v = Math.max(v, lerp(s.env[a], s.env[a + 1] ?? 0, i - a) * (s.k ?? 1)); } return v; };
const settle = (tau, amp = 0.3) => (tau < 0 ? 0 : amp * Math.exp(-8 * tau) * Math.cos(24 * tau));

const ENTER = { none: 0, pop: 0.34, drop: 0.34, jump: 0.55, rise: 0.42, slideL: 0.8, slideR: 0.8, zoom: 0.26, stamp: 0.16, fade: 0.3, fly: 0.5, flip: 0.42, slap: 0.14, push: 0.4 };
export const enterDur = (e) => (e ? e.dur ?? ENTER[e.type] ?? 0.3 : 0);

// One transform model for characters, props and text: enter -> moves -> actions -> exit.
export function xform(o, t) {
  const r = { p: [...(o.at || [0, 0, 0])], sx: 1, sy: 1, rx: 0, rz: 0, ry: 0, op: 1, white: 0, vis: true };
  const en = o.enter, d = enterDur(en);
  if (en && t < en.t) { r.vis = false; return r; }
  for (const m of o.moves || []) {
    if (t < m.t) break;
    const md = m.dur ?? 0.5, u = clamp((t - m.t) / md), st = m.style || 'slide', k = (E[m.ease] || (st === 'dash' ? E.expo : st === 'walk' ? E.linear : E.inOut))(u), from = r.p, to = m.to || from;
    r.p = lerp3(from, to, k); const dir = Math.sign(to[0] - from[0]) || 0;
    if (u < 1) {
      if (st === 'walk') { const ph = (t - m.t) * Math.PI * 3.4; r.p[1] += Math.abs(Math.sin(ph)) * 0.13; r.rz += Math.sin(ph) * 0.05; }
      if (st === 'hop') { const n = Math.max(1, Math.round(md / 0.34)), f = (u * n) % 1; r.p[1] += 4 * f * (1 - f) * 0.42; const q = f < 0.12 ? (1 - f / 0.12) * 0.12 : 0; r.sy -= q; r.sx += q * 0.7; }
      if (st === 'jump') { r.p[1] += 4 * u * (1 - u) * (m.height ?? 1.6); r.sy += 0.1 * (1 - 2 * Math.abs(u - 0.5)); }
      if (st === 'dash') r.rz -= dir * 0.28 * (1 - k);
    } else if (st === 'jump' || st === 'hop') { const q = settle(t - m.t - md, 0.22); r.sy -= q; r.sx += q * 0.7; }
  }
  if (en) {
    const tau = t - en.t, u = clamp(d ? tau / d : 1), h = en.height ?? 7.5;
    switch (en.type) {
      case 'pop': { const k = E.back(u); r.sx *= k; r.sy *= k; break; }
      case 'drop': r.p[1] += h * (1 - u * u); if (u < 1) { r.sy *= 1.12; r.sx *= 0.93; } else { const q = settle(tau - d, en.squash ?? 0.32); r.sy *= 1 - q; r.sx *= 1 + q * 0.7; } break;
      case 'jump': { const f = en.from || [r.p[0], 0.3, r.p[2] - 1.2]; r.p = lerp3(f, r.p, E.linear(u)); r.p[1] += 4 * u * (1 - u) * (en.height ?? 2.2); const g = clamp(u / 0.25); r.sx *= lerp(0.35, 1, E.out(g)); r.sy *= lerp(0.5, 1, E.back(g)); if (u >= 1) { const q = settle(tau - d, 0.26); r.sy *= 1 - q; r.sx *= 1 + q * 0.7; } break; }
      case 'rise': r.p[1] -= (en.height ?? 3) * (1 - E.back(u)); break;
      case 'slideL': case 'slideR': { const s = en.type === 'slideL' ? -1 : 1; r.p[0] += s * (en.dist ?? 4) * (1 - u); if (u < 1) { const ph = tau * Math.PI * 3.4; r.p[1] += Math.abs(Math.sin(ph)) * 0.13; r.rz += Math.sin(ph) * 0.05; } break; }
      case 'zoom': { const k = lerp(en.scale ?? 3.6, 1, E.expo(u)); r.sx *= k; r.sy *= k; r.op = clamp(u * 5); if (u >= 1) { const q = settle(tau - d, 0.08); r.sx *= 1 + q; r.sy *= 1 - q; } break; }
      case 'stamp': { const k = lerp(en.scale ?? 2.6, 1, E.in(u)); r.sx *= k; r.sy *= k; r.op = clamp(u * 4); r.rz += (1 - u) * 0.16; if (u >= 1) { const q = settle(tau - d, 0.16); r.sx *= 1 + q; r.sy *= 1 - q; } break; }
      case 'fade': r.op = u; break;
      case 'flip': r.rx = (en.dir ?? -1) * (1 - E.back(u)) * Math.PI * 0.49; break; // stands up like a pop-up figure
      case 'slap': { const k = lerp(1.45, 1, E.out(u)); r.sx *= k; r.sy *= k; r.rz += (1 - u) * 0.14; r.op = clamp(u * 6); if (u >= 1) r.rz += settle(tau - d, 0.05); break; }
      case 'push': { const f = en.from || [0, -5, 0], k = 1 - E.expo(u); r.p = r.p.map((v, i) => v + f[i] * k); break; }
      case 'fly': r.p = lerp3(en.from || [r.p[0] - 6, r.p[1] + 2, r.p[2]], r.p, E.out(u)); r.rz += (1 - u) * (en.spin ?? 0); break;
    }
  }
  for (const a of o.actions || []) {
    const tau = t - a.t; if (tau < 0) continue; const ad = a.dur ?? 0.4, u = clamp(tau / ad), on = u < 1, amt = a.amount ?? 1;
    switch (a.type) {
      case 'squash': { const q = settle(tau, 0.3 * amt); r.sy *= 1 - q; r.sx *= 1 + q * 0.7; break; }
      case 'stretch': if (on) { const k = Math.sin(u * Math.PI); r.sy *= 1 + 0.45 * amt * k; r.sx *= 1 - 0.2 * amt * k; } break;
      case 'shake': if (on) r.p[0] += Math.sin(tau * 78) * 0.055 * amt * (1 - u); break;
      case 'tremble': if (on) { r.p[0] += Math.sin(tau * 95) * 0.022 * amt; r.rz += Math.sin(tau * 71) * 0.012 * amt; } break;
      case 'hit': { r.white = Math.max(r.white, clamp(1 - tau / 0.12)); const k = Math.exp(-7 * tau) * Math.sin(18 * tau + 1.2); r.rz += 0.24 * k * amt; r.p[0] += 0.16 * k * amt; break; }
      case 'spin': if (on) r.ry += E.inOut(u) * Math.PI * 2 * (a.turns ?? 1); break;
      case 'jump': if (on) { r.p[1] += 4 * u * (1 - u) * 0.9 * amt; r.sy *= 1 + 0.08 * Math.sin(u * Math.PI); } else { const q = settle(tau - ad, 0.2); r.sy *= 1 - q; r.sx *= 1 + q * 0.7; } break;
      case 'fall': { const k = E.in(clamp(tau / ad)); r.rz += k * (Math.PI / 2) * (a.dir ?? -1) * 0.96; r.p[1] += 0.12 * k; break; }
      case 'wiggle': if (on) r.rz += Math.sin(tau * 16) * 0.12 * amt * (1 - u); break;
      case 'nod': if (on) { const q = Math.abs(Math.sin(u * Math.PI * 2)) * 0.1 * amt; r.sy *= 1 - q; r.sx *= 1 + q * 0.5; } break;
      case 'grow': { const k = lerp(1, a.to ?? 1.4, E.back(u)); r.sx *= k; r.sy *= k; break; }
      case 'flash': r.white = Math.max(r.white, clamp(1 - tau / 0.18)); break;
    }
  }
  const ex = o.exit;
  if (ex && t >= ex.t) {
    const ed = ex.dur ?? 0.3, u = clamp((t - ex.t) / ed);
    if (u >= 1) { r.vis = false; return r; }
    if (ex.type === 'fly') { r.p[1] += 10 * E.in(u); r.sy *= 1 + 0.4 * u; r.sx *= 1 - 0.2 * u; } else if (ex.type === 'sink') r.p[1] -= 3.4 * E.in(u); else if (ex.type === 'fade') r.op *= 1 - u; else if (ex.type === 'flip') r.rx = -E.in(u) * Math.PI * 0.49;
    else if (ex.type === 'slideL' || ex.type === 'slideR') r.p[0] += (ex.type === 'slideL' ? -5 : 5) * E.in(u);
    else { const k = 1 - E.in(u); r.sx *= k; r.sy *= k; }
  }
  return r;
}
