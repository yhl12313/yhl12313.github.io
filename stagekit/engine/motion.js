// How things move. One transform model for characters, props and lettering, built on the twelve principles of animation.
//  1 squash and stretch    volume is kept: what gets shorter gets wider, and speed stretches a body along its path
//  2 anticipation          a peek, a crouch or a wind-up comes before every big move
//  3 staging               the camera leads the eye before the action, one idea at a time (templates.js)
//  4 pose to pose          each entrance is a few key poses; the curves below fill in between
//  5 follow through        bodies bend behind their own speed (sway) and letters arrive one after another
//  6 slow in, slow out     moves gather speed and brake; nothing travels at a constant speed
//  7 arcs                  throws, hops, swings and tumbles travel on curves
//  8 secondary action      things standing nearby hop when something lands (compile.js)
//  9 timing                weight: heavy bodies sink deeper and rebound less, light ones bounce on
// 10 exaggeration          the amounts below are pushed past life, never past reading
// 11 solid drawing         turns run around the vertical axis, tumbles around the middle of the body
// 12 appeal                a held pose keeps breathing (actors.js)
// Pure functions of time: any frame can be drawn on its own.
import { clamp, E, lerp, lerp3 } from './util.js';

const PI = Math.PI, seg = (u, a, b) => clamp((u - a) / (b - a)), bump = (u) => Math.sin(clamp(u) * PI);
// Step answer of a damped spring: leaves from rest, first reaches 1 at u = 1, overshoots by e^(-pi r), settles.
export function spring(u, r = 0.55) { if (u <= 0) return 0; const w = PI - Math.atan(1 / r), a = r * w; return 1 - Math.exp(-a * u) * (Math.cos(w * u) + r * Math.sin(w * u)); }
// Contact: the body sinks in over two or three frames, then springs back past its shape.
const press = (tau, amp, w = 1) => (tau <= 0 ? 0 : amp * 1.9 * Math.exp((-8 * tau) / w) * Math.sin((17 * tau) / w));
// What is left of a lean once the body has stopped.
const wobble = (tau, amp, f = 13, k = 6.5) => (tau < 0 ? amp : amp * Math.exp(-k * tau) * Math.cos(f * tau));
const squash = (r, q) => { r.sy *= 1 - q; r.sx *= Math.max(0.2, 1 - q) ** -0.62; };
// Small hops after a landing, each lower and shorter than the last.
export function hops(h, w = 1) { const L = []; let t = 0.1 * w, H = h; for (let i = 0; i < 3 && H > 0.018; i++) { const d = 2 * Math.sqrt((2 * H) / 26); L.push({ t, d, h: H }); t += d; H *= 0.24 / w; } return L; }
function land(r, tau, { amp = 0.3, hop = 0.26, w = 1 } = {}) {
  if (tau < 0) return; squash(r, press(tau, amp * (0.8 + 0.2 * w), w));
  if (hop) for (const b of hops(hop / w, w)) { const x = (tau - b.t) / b.d; if (x > 0 && x < 1) { r.p[1] += 4 * x * (1 - x) * b.h; r.sy *= 1 + 0.16 * Math.sqrt(b.h) * Math.abs(1 - 2 * x); } if (x >= 1) squash(r, press(tau - b.t - b.d, amp * 0.42 * Math.sqrt(b.h / (hop / w)), w)); }
}
// Turn about the middle of the body instead of the feet.
const tumble = (r, a, cy) => { r.rz += a; r.p[0] += Math.sin(a) * cy; r.p[1] += cy * (1 - Math.cos(a)); };
// Walking: feet follow the distance covered, so steps get slower as the body slows.
const STEP = 0.62;
const walk = (r, dist, speed) => { const ph = (dist / STEP) * PI; r.p[1] += Math.abs(Math.sin(ph)) * 0.13 * Math.min(1, speed); r.rz += Math.sin(ph) * 0.05 * Math.min(1, speed); };

// Seconds from the first visible frame to the moment of contact. What follows is settling.
const DUR = { none: 0, pop: 0.4, drop: 0.42, jump: 0.6, rise: 0.62, slideL: 1, slideR: 1, zoom: 0.46, stamp: 0.34, fade: 0.35, fly: 0.6, flip: 0.5, slap: 0.26, push: 0.52, hop: 0.46, swing: 0.62, turn: 0.7, skate: 0.9, roll: 0.85, float: 1, blitz: 1.35, clash: 1.05 };
export const enterDur = (e) => (e ? e.dur ?? DUR[e.type] ?? 0.4 : 0);
export const byLetter = (e) => !!e && (e.by ?? (e.type === 'hop' ? 'letter' : 'all')) === 'letter';
export const letterGap = (e, n) => e.gap ?? Math.min(0.075, 0.42 / Math.max(1, n));
// Bounces that follow an entrance, in seconds after contact, for the sound.
export function bounces(e, w = 1) { const h = { drop: e.hop ?? Math.min(0.3, (e.height ?? 7.5) * 0.06), jump: e.hop ?? 0.16, clash: 0.1 }[e.type]; return h ? hops(h / w, w).map((b) => ({ t: b.t + b.d, h: b.h })) : []; }
// Footfalls of a walk-in, in seconds after its start.
export function steps(e) { const D = e.dist ?? 4, d = enterDur(e), L = []; let last = 0; for (let i = 1; i <= 90; i++) { const u = i / 90, n = Math.floor((D * glide(u)) / STEP); if (n > last) { last = n; L.push(u * d); } } return L; }
// Moments inside 0..1 where the body meets something before the end.
export const CLASH = 0.46, BLITZ = [0.13, 0.45, 0.68];
// A push gets everything going first: speed builds over the first part k, whatever curve carries on from there.
const off = (u, k = 0.2) => { u = clamp(u); return (u < k ? (u * u) / (2 * k) : u - k / 2) / (1 - k / 2); };
const friction = (u) => 1 - (1 - off(u)) ** 2.5, glide = (u) => E.sineOut(off(u)) * 0.55 + E.sineInOut(u) * 0.45;

function enter(r, en, t, o) {
  const d = Math.max(1e-3, enterDur(en)), tau = t - en.t, x = tau / d, u = clamp(x), a = tau - d, w = o.weight ?? 1, sx = Math.sign(en.from?.[0] ?? en.dir ?? 1) || 1;
  switch (en.type) {
    // Width leads, height follows a frame or two later, so the shape is never just scaled.
    case 'pop': r.sx *= Math.max(0, spring(x, 0.5)); r.sy *= Math.max(0, spring((tau - 0.03) / d, 0.42)); break;
    case 'drop': { const h = en.height ?? 7.5; r.p[1] += h * (1 - u * u); const s = 0.26 * (a < 0 ? u * u : Math.exp(-55 * a)); r.sy *= 1 + s; r.sx *= (1 + s) ** -0.62; land(r, a, { amp: en.squash ?? 0.32, hop: en.hop ?? Math.min(0.3, h * 0.06), w }); break; }
    case 'jump': {
      const f = en.from || [r.p[0], 0.3, r.p[2] - 1.2], to = r.p, dir = Math.sign(to[0] - f[0]), h = en.height ?? 2.2; r.p = lerp3(f, to, lerp(u, E.sineInOut(u), 0.55)); r.p[1] += 4 * u * (1 - u) * h;
      if (en.grow !== false) { const g = clamp(spring(u / 0.34, 0.7), 0, 1.2); r.sx *= lerp(0.3, 1, g); r.sy *= lerp(0.42, 1, g); } const v = Math.abs(1 - 2 * u) * (a < 0 ? 1 : Math.exp(-50 * a)) * 0.13 * Math.sqrt(h); r.sy *= 1 + v; r.sx *= (1 + v) ** -0.62;
      if (en.flips) tumble(r, -(dir || 1) * 2 * PI * en.flips * E.sineInOut(u), (o.height ?? 1.4) * 0.5); else if (dir) r.rz += a < 0 ? -dir * 0.2 * (1 - 2 * u) : wobble(a, dir * 0.2);
      land(r, a, { amp: en.squash ?? 0.3, hop: en.hop ?? 0.16, w }); break;
    }
    // A peek, back down, then up in one go.
    case 'rise': { const h = en.height ?? 3, P = x < 0.3 ? 0.4 * E.sineInOut(x / 0.3) : x < 0.5 ? lerp(0.4, 0.26, E.sineInOut((x - 0.3) / 0.2)) : 0.26 + 0.74 * spring((x - 0.5) / 0.5, 0.5); r.p[1] -= h * (1 - P); squash(r, -0.2 * bump((x - 0.5) / 0.55) + press(tau - d * 1.32, 0.1)); break; }
    // Walks in. The stride slows with the body, which leans into the walk and rocks upright.
    case 'slideL': case 'slideR': { const s = en.type === 'slideL' ? -1 : 1, D = en.dist ?? 4, K = glide(u); r.p[0] += s * D * (1 - K); walk(r, D * K, (1 - u) * 5); r.rz += a < 0 ? s * 0.09 * bump(u) : -s * 0.045 * Math.exp(-6 * a) * Math.sin(12 * a); break; }
    case 'zoom': { const s0 = en.scale ?? 0.15; r.sx *= lerp(s0, 1, spring(x, 0.42)); r.sy *= lerp(s0, 1, spring((tau - 0.025) / d, 0.36)); r.op = E.sineInOut(clamp(u * 3)); break; }
    // Lifted, held for a blink, brought down hard.
    case 'stamp': { const up = en.scale ?? 1.45, k = u < 0.55 ? lerp(up * 0.72, up, E.sineInOut(u / 0.55)) : lerp(up, 1, ((u - 0.55) / 0.45) ** 2.6); r.sx *= k; r.sy *= k; r.op = E.sineInOut(clamp(u / 0.35)); r.rz += a < 0 ? 0.13 * E.sineInOut(clamp(u / 0.55)) * (1 - seg(u, 0.55, 1) ** 2.6) : 0; if (a >= 0) { const q = press(a, 0.13); r.sx *= 1 + q; r.sy *= 1 - q; } break; }
    case 'fade': r.op = E.sineInOut(u); break;
    case 'flip': r.rx = (en.dir ?? -1) * (1 - spring(x, 0.42)) * PI * 0.49; break; // stands up like a pop-up figure and rocks upright
    case 'slap': { const k = lerp(1.5, 1, u ** 2.4); r.sx *= k; r.sy *= k; r.rz += a < 0 ? 0.13 * (1 - u ** 2.4) : 0.05 * Math.exp(-7 * a) * Math.sin(20 * a); r.op = E.sineInOut(clamp(u * 3)); if (a >= 0) squash(r, press(a, 0.07)); break; }
    case 'push': { const f = en.from || [0, -5, 0], k = 1 - spring(x, 0.95); r.p = r.p.map((v, i) => v + f[i] * k); break; }
    // Thrown on a curve. ease 'in' for things that hit, the default for things that are put down.
    case 'fly': { const f = en.from || [r.p[0] - 6, r.p[1] + 2, r.p[2]], K = (E[en.ease] || E.soft)(u); r.p = lerp3(f, r.p, K); r.p[1] += bump(K) * (en.arc ?? 0.45); r.rz += (1 - K) * (en.spin ?? 0); break; }
    // Crouch, leap, land. The default for lettering.
    case 'hop': { const h = en.height ?? 0.62, k = seg(u, 0.24, 1), g = E.sineInOut(clamp(u / 0.24)); r.sx *= lerp(0.2, 1, g); r.sy *= lerp(0.1, 0.72, g) + 0.28 * E.sineOut(clamp(k * 4)); r.p[1] += 4 * k * (1 - k) * h; if (k > 0) { const v = 0.2 * Math.abs(1 - 2 * k) * E.sineInOut(clamp(k * 5)) * (a < 0 ? 1 : Math.exp(-60 * a)); r.sy *= 1 + v; r.sx *= 1 - v * 0.5; } r.rz += a < 0 ? 0.16 * bump(k) * (en.lean ?? 1) : 0; land(r, a, { amp: 0.26, hop: h * 0.16, w }); break; }
    // Let down on a line from above: it swings, and each swing is smaller.
    case 'swing': { const L = en.len ?? 2.4, A = (en.angle ?? 0.5) * sx, k = spring(x, 0.7), th = A * Math.exp(-2.1 * tau) * Math.cos((2 * PI * tau) / (en.period ?? 1.05)); r.p[1] += (en.height ?? 4.5) * (1 - k) + L * (1 - Math.cos(th)); r.p[0] += Math.sin(th) * L; r.rz += th; break; }
    // A turntable: spins into view and slows to face us.
    case 'turn': { const K = E.soft(u), over = a > 0 ? 0.32 * Math.exp(-6 * a) * Math.sin(10 * a) : 0, g = Math.max(0, spring(x * 1.7, 0.6)); r.ry += -(1 - K) * 2 * PI * (en.turns ?? 1.25) + over; r.sx *= g; r.sy *= g * (1 + (o.height ? 0.14 * bump(u) : 0)); break; }
    // Slides in and lets friction stop it, tips over its front edge, falls back.
    case 'skate': { const D = en.dist ?? 5, K = friction(u), tip = a < 0 ? 0.13 * E.sineInOut(seg(u, 0.35, 1)) : 0.13 * Math.exp(-5.5 * a) * Math.cos(11 * a); r.p[0] += sx * D * (1 - K); r.rz += sx * tip; r.p[1] += Math.abs(tip) * 0.25; break; }
    // Rolls in like a wheel, overruns a little and rocks back.
    case 'roll': { const D = en.dist ?? 4.2, R = en.radius ?? 0.72, K = E.soft(u) * 0.5 + friction(u) * 0.5; r.rz += a < 0 ? -(sx * D * (1 - K)) / R : 0.16 * sx * Math.exp(-5 * a) * Math.sin(11 * a); r.p[0] += sx * D * (1 - K); break; }
    // Comes down like a leaf.
    case 'float': { const K = E.sineInOut(u) * 0.35 + E.sineOut(off(u)) * 0.65, b = (1 - u) ** 1.2, q = off(u) * PI * 2.6, s = Math.sin(q) * b; r.p[1] += (en.height ?? 4) * (1 - K); r.p[0] += s * 0.62; r.rz += Math.cos(q) * b * 0.32; break; }
    // Two passes across the screen, then a braking stop.
    case 'blitz': { const D = en.dist ?? 5.5, dash = (k, s) => { r.p[0] += lerp(-D * s, D * s, k); r.rz -= 0.3 * s * bump(k); r.sx *= 1 + 0.5 * bump(k); r.sy *= 1 - 0.16 * bump(k); }; if (u < 0.26) dash(E.sineInOut(u / 0.26), 1); else if (u < 0.6) dash(E.sineInOut(seg(u, 0.32, 0.58)), -1); else { const k = seg(u, 0.6, 1), K = friction(k); r.p[0] += -D * (1 - K); r.rz += a < 0 ? 0.2 * E.sineInOut(seg(k, 0.1, 0.75)) : wobble(a, 0.2, 10, 6); r.sx *= 1 + 0.3 * (1 - K) * bump(k * 2); } if (a >= 0) squash(r, press(a, 0.12)); break; }
    // Runs at the other one, meets in the middle, is thrown back to its place.
    case 'clash': { const f = en.from || [-5, 0, 0], s = Math.sign(f[0]) || -1, m = [en.meet ?? s * 0.4, 0, r.p[2]], to = r.p, c = CLASH; if (u < c) { const k = u / c, K = k ** 1.9; r.p = lerp3([to[0] + f[0], to[1] + f[1], to[2] + f[2]], m, K); r.rz += s * 0.24 * E.sineInOut(k); walk(r, Math.abs(f[0]) * K, 1 - k ** 6); } else { const k = seg(u, c, 1), q = tau - c * d, h = 0.34 * Math.exp(-16 * q) * Math.min(1, q * 60); r.p = lerp3(m, to, E.sineOut(k)); r.p[1] += 4 * k * (1 - k) * 0.75; r.rz += a < 0 ? lerp(s * 0.24, -s * 0.3, E.sineInOut(clamp(k * 2.2))) * (1 - seg(k, 0.55, 1) * 0.6) : wobble(a, -s * 0.12); r.sx *= 1 - h; r.sy *= 1 + h * 0.7; } land(r, a, { amp: 0.26, hop: 0.1, w }); break; }
  }
}

function move(r, m, t, w) {
  const md = m.dur ?? 0.5, tau = t - m.t, u = clamp(tau / md), a = tau - md, st = m.style || 'slide', from = r.p, to = m.to || from, dir = Math.sign(to[0] - from[0]) || 0, dist = Math.hypot(to[0] - from[0], to[2] - from[2]);
  if (st === 'jump') { // crouch, leap, land
    const c = 0.24, k = seg(u, c, 1), g = E.sineOut(clamp(k * 5)); r.p = lerp3(from, to, lerp(k, E.sineInOut(k), 0.5)); r.p[1] += 4 * k * (1 - k) * (m.height ?? 1.6); squash(r, u < c ? 0.24 * E.sineInOut(u / c) : 0.24 * (1 - g) - (a < 0 ? 0.12 * Math.abs(1 - 2 * k) * g : 0.12 * Math.exp(-50 * a))); r.rz += a < 0 ? -dir * 0.16 * (1 - 2 * k) * E.sineOut(clamp(k * 4)) : wobble(a, dir * 0.16); land(r, a, { amp: 0.28, hop: m.hop ?? 0.12, w }); return;
  }
  if (st === 'hop') { const n = Math.max(1, Math.round(md / 0.38)), v = u * n, i = Math.min(n - 1, Math.floor(v)), f = v - i, c = 0.22, k = seg(f, c, 1); r.p = lerp3(from, to, (i + E.sineInOut(k)) / n); r.p[1] += 4 * k * (1 - k) * 0.44; if (u < 1) squash(r, f < c ? 0.2 * bump(f / c) : -0.1 * Math.abs(1 - 2 * k) * E.sineOut(clamp(k * 5))); land(r, a, { amp: 0.2, hop: 0, w }); return; }
  const k = (E[m.ease] || (st === 'dash' ? E.antic : st === 'walk' ? E.sineInOut : E.inOut))(u); r.p = lerp3(from, to, k);
  if (st === 'walk') { walk(r, dist * k, bump(u) * 2.5); r.rz -= dir * 0.06 * bump(u); }
  if (st === 'dash') { const s = 0.3 * bump(seg(u, 0.2, 0.85)); r.rz += u < 0.22 ? dir * 0.14 * E.sineInOut(u / 0.22) : lerp(dir * 0.14, -dir * 0.26, E.sineInOut(seg(u, 0.22, 0.5))) * (1 - E.sineInOut(seg(u, 0.6, 1))); r.sx *= 1 + s; r.sy *= 1 - s * 0.35; }
}

function act(r, a, t, o) {
  const tau = t - a.t; if (tau < 0) return; const ad = a.dur ?? 0.45, u = clamp(tau / ad), on = u < 1, amt = a.amount ?? 1, w = o.weight ?? 1;
  switch (a.type) {
    case 'squash': squash(r, press(tau, 0.3 * amt, w)); break;
    case 'stretch': if (on) squash(r, u < 0.28 ? 0.2 * amt * bump(u / 0.28) : -0.42 * amt * bump(seg(u, 0.28, 1))); break;
    case 'shake': if (on) r.p[0] += Math.sin(tau * 62) * 0.06 * amt * bump(u) ** 0.6; break;
    // Tension: it starts almost still and grows until it is let go.
    case 'tremble': if (on) { const g = amt * (0.15 + 1.1 * u * u); r.p[0] += Math.sin(tau * 88) * 0.022 * g; r.rz += Math.sin(tau * 67) * 0.013 * g; } break;
    case 'shiver': if (on) { const g = amt * bump(u ** 0.6); r.rz += Math.sin(tau * 44) * 0.035 * g; r.sx *= 1 + Math.sin(tau * 44 + 1) * 0.03 * g; } break;
    case 'hit': { r.white = Math.max(r.white, E.sineIn(clamp(1 - tau / 0.14))); const k = Math.exp(-7 * tau) * Math.sin(18 * tau); r.rz += 0.3 * k * amt; r.p[0] += 0.2 * k * amt; squash(r, press(tau, 0.12 * amt)); break; }
    case 'spin': if (on) { r.ry += E.antic(u) * PI * 2 * (a.turns ?? 1); squash(r, -0.08 * bump(u)); } break;
    case 'jump': { const c = 0.34, k = seg(u, c, 1), g = E.sineOut(clamp(k * 5)); if (u < c) squash(r, 0.26 * amt * E.sineInOut(u / c)); else { r.p[1] += 4 * k * (1 - k) * 0.95 * amt; squash(r, 0.26 * amt * (1 - g) - (on ? 0.12 * Math.abs(1 - 2 * k) * g : 0.12 * Math.exp(-50 * (tau - ad)))); } land(r, tau - ad, { amp: 0.26 * amt, hop: 0.08 * amt, w }); break; }
    // Double take: down, up on the toes, settle.
    case 'take': squash(r, u < 0.3 ? 0.24 * amt * E.sineInOut(u / 0.3) : lerp(0.24, 0, spring((tau - 0.3 * ad) / (ad * 0.32), 0.32)) * amt); r.p[1] += 0.16 * amt * bump(seg(u, 0.34, 0.8)); break;
    // Sinks and stays down until dur, then lets go.
    case 'brace': squash(r, on ? 0.26 * amt * E.sineInOut(clamp(u / 0.6)) : 0.26 * amt * (1 - spring((tau - ad) / 0.09, 0.3))); break;
    // Swells in quicker and quicker breaths.
    case 'swell': if (on) { const k = 1 + amt * (0.1 * u + 0.13 * u * (0.5 - 0.5 * Math.cos(2 * PI * (4.2 * u ** 3 + 1.6 * u)))); r.sx *= k; r.sy *= k; } break;
    case 'lean': if (on) { const k = u < 0.16 ? -0.5 * bump(u / 0.16) : bump(seg(u, 0.16, 1)); r.rz -= (a.dir ?? 1) * 0.085 * amt * k; squash(r, -0.05 * amt * k); } break;
    // Floats up and is dropped when dur is over.
    case 'levitate': { const h = 0.75 * amt, f = 0.2; if (on) { r.p[1] += h * E.sineInOut(u); squash(r, -0.07 * u); r.rz += Math.sin(tau * 5) * 0.03 * bump(u); } else { const k = clamp((tau - ad) / f); r.p[1] += h * (1 - k * k); squash(r, -0.07 * (1 - k)); land(r, tau - ad - f, { amp: 0.3 * amt, hop: 0.14, w }); } break; }
    // What the ground gives back to things standing near a landing.
    case 'jolt': { const H = 0.16 * amt, d = 2 * Math.sqrt((2 * H) / 22), k = tau / d; if (k < 1) { r.p[1] += 4 * k * (1 - k) * H; r.rz += (a.dir ?? 1) * 0.09 * amt * bump(k); } else { squash(r, press(tau - d, 0.12 * amt)); r.rz -= (a.dir ?? 1) * 0.04 * amt * Math.exp(-7 * (tau - d)) * Math.sin(15 * (tau - d)); } break; }
    // Teeters the other way first, then gives in to gravity and bounces once.
    case 'fall': { const D = a.dir ?? -1, q = tau / Math.max(ad, 0.3), k = q < 0.3 ? -0.07 * bump(q / 0.3) : q < 1 ? ((q - 0.3) / 0.7) ** 2.4 : 1 - 0.1 * Math.abs(Math.sin((q - 1) * 7)) * Math.exp(-4 * (q - 1)); r.rz += k * (PI / 2) * D * 0.96; r.p[1] += 0.12 * clamp(k); break; }
    case 'wiggle': if (on) r.rz += Math.sin(tau * 16) * 0.13 * amt * bump(u); break;
    case 'nod': if (on) squash(r, 0.11 * amt * Math.sin(u * PI * 2) ** 2); break;
    case 'grow': { const g = a.to ?? 1.4; r.sx *= lerp(1, g, spring(tau / ad, 0.45)); r.sy *= lerp(1, g, spring((tau - 0.03) / ad, 0.4)); break; }
    case 'flash': r.white = Math.max(r.white, E.sineIn(clamp(1 - tau / 0.2))); break;
  }
}

function exit(r, ex, t) {
  const u = clamp((t - ex.t) / (ex.dur ?? 0.32)), back = u * u * (3.4 * u - 2.4); if (u >= 1) { r.vis = false; return; } // a small move the other way, then off
  if (ex.type === 'fly') { r.p[1] += 10 * back; squash(r, u < 0.4 ? 0.2 * bump(u / 0.4) : -0.35 * seg(u, 0.4, 1)); } else if (ex.type === 'sink') r.p[1] -= 3.4 * back; else if (ex.type === 'fade') r.op *= 1 - E.sineInOut(u); else if (ex.type === 'flip') r.rx = -back * PI * 0.49;
  else if (ex.type === 'slideL' || ex.type === 'slideR') { const s = ex.type === 'slideL' ? -1 : 1; r.p[0] += s * 5 * back; r.rz -= s * 0.16 * bump(u); } else { const k = Math.max(0, 1 - back); r.sx *= k; r.sy *= k; }
}

export function xform(o, t) {
  const r = { p: [...(o.at || [0, 0, 0])], sx: 1, sy: 1, rx: 0, rz: 0, ry: 0, op: 1, white: 0, vis: true }, en = o.enter; if (en && t < en.t) { r.vis = false; return r; }
  for (const m of o.moves || []) { if (t < m.t) break; move(r, m, t, o.weight ?? 1); }
  if (en && en.type !== 'none') enter(r, en, t, o); for (const a of o.actions || []) act(r, a, t, o);
  if (o.exit && t >= o.exit.t) exit(r, o.exit, t); return r;
}
// Follow through: how far the top of a body trails behind its feet, from where it has been over the last third of a second.
export function sway(o, t) {
  if (!o.enter && !o.moves?.length) return 0; const D = 0.025, t0 = o.enter?.t ?? 0, n = Math.min(14, Math.ceil((t - t0) / D)); let a = xform(o, t).p[0], s = 0;
  for (let i = 1; i <= n; i++) { const b = xform(o, Math.max(t0, t - i * D)).p[0], q = (i - 0.5) * D; s += (a - b) * Math.exp(-6.5 * q) * Math.cos(14 * q); a = b; } return clamp(-s * 1.5 * Math.min(1.25, o.weight ?? 1), -0.5, 0.5);
}
