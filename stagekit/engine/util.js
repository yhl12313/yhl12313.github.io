// Pure functions of time. Nothing here reads a clock or Math.random, so every render is identical.
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, u) => a + (b - a) * u;
export const lerp3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
export const E = {
  linear: (u) => u, in: (u) => u * u * u, out: (u) => 1 - (1 - u) ** 3, inOut: (u) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2),
  expo: (u) => (u >= 1 ? 1 : 1 - 2 ** (-10 * u)), expoIn: (u) => (u <= 0 ? 0 : 2 ** (10 * u - 10)),
  // Slow in and slow out. soft: gathers speed quickly, brakes for long. antic: steps back first and ends a little past the mark. back: leaves from rest, overshoots once.
  sineIn: (u) => 1 - Math.cos((u * Math.PI) / 2), sineOut: (u) => Math.sin((u * Math.PI) / 2), sineInOut: (u) => 0.5 - 0.5 * Math.cos(u * Math.PI), soft: (u) => 1 - (1 - u ** 1.6) ** 3,
  antic: (u) => (u < 0.5 ? ((2 * u) ** 2 * (4.6 * u - 1.3)) / 2 : 1 + ((2 * u - 2) ** 2 * (2.3 * (2 * u - 2) + 1.3)) / 2),
  back: (u) => (u <= 0 ? 0 : u >= 1 ? 1 : 1 - Math.exp(-4.65 * u) * (Math.cos(5.4 * u) + 0.86 * Math.sin(5.4 * u)) * (1 - u ** 5)),
  elastic: (u) => (u <= 0 ? 0 : u >= 1 ? 1 : 2 ** (-9 * u) * Math.sin((u * 8 - 0.75) * ((2 * Math.PI) / 3)) + 1),
};
export const ease = (n) => E[n] || E.inOut;
export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
// Loudness of a character's voice at time t, 0..1, from 30 Hz envelopes.
export const talkLevel = (L, t) => { let v = 0; for (const s of L || []) { const i = (t - s.t) * 30; if (i < 0 || i >= s.env.length) continue; const a = Math.floor(i); v = Math.max(v, lerp(s.env[a], s.env[a + 1] ?? 0, i - a) * (s.k ?? 1)); } return v; };
