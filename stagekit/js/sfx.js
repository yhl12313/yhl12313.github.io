// Built-in sound effects, synthesised in the browser. Royalty-free by construction.
export const SR = 48000;
function rnd(seed) { let a = seed; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 2147483648 - 1; }; }
const mk = (d, f) => { const n = Math.round(d * SR), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = f(i / SR, i); return o; };
const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d));
// One-pole swept band noise: cheap and good for whooshes, spray, dust.
function noise(d, cut, e, seed = 1, q = 0.6) { const r = rnd(seed); let lo = 0, bp = 0; return mk(d, (t) => { const f = 2 * Math.sin((Math.PI * Math.min(9000, cut(t))) / SR); const x = r(); lo += f * bp; const hp = x - lo - q * bp; bp += f * hp; return bp * e(t); }); }
const tone = (d, f, e, h = [1]) => { let p = 0; return mk(d, (t) => { p += (2 * Math.PI * f(t)) / SR; let s = 0; h.forEach((a, k) => (s += a * Math.sin(p * (k + 1)))); return s * e(t); }); };
const mix = (...L) => { const n = Math.max(...L.map(([b, , o = 0]) => b.length + Math.round(o * SR))), out = new Float32Array(n); for (const [b, g = 1, o = 0] of L) { const s = Math.round(o * SR); for (let i = 0; i < b.length; i++) out[i + s] += b[i] * g; } return out; };
const drive = (b, k) => b.map((v) => Math.tanh(v * k));
const chime = (f, d, dl) => tone(d, () => f, (t) => env(t, 0.002, dl), [1, 0.35, 0.22, 0, 0.12]);
const inharm = (f, d, dl) => mix(...[1, 2.76, 5.4, 8.9].map((m, i) => [tone(d, () => f * m, (t) => env(t, 0.001, dl / (1 + i * 0.8))), 0.6 / (i + 1)]));
const G = {
  whoosh: () => noise(0.42, (t) => 300 + 3800 * Math.sin((Math.PI * t) / 0.42) ** 2, (t) => Math.sin((Math.PI * t) / 0.42) ** 2 * 1.6, 3),
  swoosh: () => noise(0.24, (t) => 900 + 6000 * (t / 0.24), (t) => Math.sin((Math.PI * t) / 0.24) ** 1.6 * 1.5, 5),
  fall: () => tone(0.34, (t) => 1500 - 3300 * t, (t) => 0.35 * Math.min(1, t * 12) * (1 - (t / 0.34) ** 6), [1, 0.2]),
  boom: () => drive(mix([tone(0.9, (t) => 42 + 130 * Math.exp(-t * 22), (t) => env(t, 0.002, 0.22), [1, 0.3]), 1.5], [noise(0.5, (t) => 200 + 4200 * Math.exp(-t * 16), (t) => env(t, 0.001, 0.09), 7), 1.3]), 1.5),
  land: () => drive(mix([tone(0.4, (t) => 55 + 150 * Math.exp(-t * 34), (t) => env(t, 0.001, 0.1)), 1.4], [noise(0.28, (t) => 300 + 2600 * Math.exp(-t * 22), (t) => env(t, 0.001, 0.06), 9), 1.0]), 1.4),
  stamp: () => drive(mix([tone(0.3, (t) => 95 + 260 * Math.exp(-t * 60), (t) => env(t, 0.001, 0.07)), 1.4], [noise(0.12, () => 3200, (t) => env(t, 0.001, 0.02), 11), 1.2], [inharm(420, 0.35, 0.09), 0.22]), 1.5),
  pop: () => tone(0.13, (t) => 380 + 5200 * t, (t) => env(t, 0.004, 0.035) * 0.9, [1, 0.2]),
  boing: () => tone(0.55, (t) => 210 + 170 * Math.exp(-t * 3) * (1 + 0.42 * Math.sin(2 * Math.PI * 17 * t)), (t) => env(t, 0.004, 0.16) * 0.8, [1, 0.35, 0.15]),
  number: () => mix([noise(0.24, (t) => 700 + 5000 * (t / 0.24), (t) => (t / 0.24) ** 2 * 1.2, 13), 0.8], [G.stamp(), 1, 0.2], [chime(880, 0.7, 0.18), 0.28, 0.22], [chime(1318, 0.7, 0.2), 0.24, 0.26]),
  party: () => mix([noise(0.4, () => 5200, (t) => env(t, 0.001, 0.05), 15), 1.3], [tone(0.2, (t) => 240 + 1600 * Math.exp(-t * 40), (t) => env(t, 0.001, 0.05)), 1.2], [chime(1047, 0.6, 0.15), 0.26, 0.05], [chime(1319, 0.6, 0.15), 0.26, 0.11], [chime(1568, 0.8, 0.22), 0.28, 0.17]),
  bells: () => mix(...[0, 0.07, 0.13, 0.22, 0.31, 0.43].map((o, i) => [inharm([2300, 2750, 2050, 3100, 2500, 2900][i], 0.4, 0.09), 0.3, o])),
  ice: () => mix([noise(0.5, (t) => 6500 - 4000 * t, (t) => env(t, 0.001, 0.05), 17), 1.1], ...[0, 0.03, 0.07, 0.12, 0.18, 0.26, 0.35].map((o, i) => [inharm([3100, 2400, 3900, 2800, 4300, 3400, 5000][i], 0.6, 0.12), 0.26, o]), [tone(0.6, (t) => 70 + 120 * Math.exp(-t * 30), (t) => env(t, 0.001, 0.12)), 1.0]),
  spray: () => noise(0.75, (t) => 5200 + 900 * Math.sin(t * 40), (t) => Math.min(1, t * 30) * (1 - t / 0.75) ** 0.8 * 0.9, 19, 1.1),
  crank: () => mix(...Array.from({ length: 9 }, (_, i) => [mix([inharm(900 + (i % 2) * 180, 0.07, 0.015), 0.5], [noise(0.03, () => 3000, (t) => env(t, 0.001, 0.006), 21 + i), 0.9]), 0.75, i * 0.085])),
  thunder: () => drive(mix([noise(1.4, (t) => 180 + 5200 * Math.exp(-t * 9), (t) => env(t, 0.001, 0.28) * (1 + 0.5 * Math.sin(t * 57)), 23), 1.7], [tone(1.2, (t) => 38 + 60 * Math.exp(-t * 6), (t) => env(t, 0.005, 0.35)), 1.1]), 1.6),
  sparkle: () => mix(...[1568, 2093, 2637, 3136, 4186].map((f, i) => [chime(f, 0.45, 0.1), 0.24, i * 0.045])),
  coin: () => mix([chime(988, 0.1, 0.06), 0.5], [chime(1319, 0.55, 0.16), 0.5, 0.07]),
  riser: () => mix([noise(1.0, (t) => 300 + 6500 * t * t, (t) => t * t * 1.1, 25), 0.9], [tone(1.0, (t) => 180 * 2 ** (t * 2), (t) => t * t * 0.4, [1, 0.5, 0.3]), 0.7]),
  heartbeat: () => mix([tone(0.2, (t) => 48 + 30 * Math.exp(-t * 30), (t) => env(t, 0.004, 0.06)), 1.4], [tone(0.2, (t) => 44 + 24 * Math.exp(-t * 30), (t) => env(t, 0.004, 0.06)), 1.0, 0.2]),
  hit: () => drive(mix([tone(0.18, (t) => 120 + 420 * Math.exp(-t * 50), (t) => env(t, 0.001, 0.045)), 1.3], [noise(0.1, () => 2400, (t) => env(t, 0.001, 0.02), 27), 1.4]), 1.8),
  paper: () => mix([noise(0.2, (t) => 2200 + 5200 * Math.sin((Math.PI * t) / 0.2), (t) => Math.sin((Math.PI * t) / 0.2) * (0.5 + 0.5 * Math.abs(Math.sin(t * 210))) * 1.3, 31, 0.9), 1], [noise(0.06, () => 1500, (t) => env(t, 0.001, 0.012), 33), 1.1, 0.17]),
  tear: () => { const r = rnd(41), n = noise(0.62, (t) => 2600 + 4800 * t, (t) => Math.min(1, t * 30) * (1 - (t / 0.62) ** 4), 37, 0.7); let g = 1; for (let i = 0; i < n.length; i++) { if (i % 130 === 0) g = r() > -0.15 ? 1.3 : 0.25; n[i] *= g; } return n; },
  slap: () => drive(mix([noise(0.07, () => 2600, (t) => env(t, 0.001, 0.013), 39), 1.5], [tone(0.12, (t) => 130 + 190 * Math.exp(-t * 60), (t) => env(t, 0.001, 0.03)), 0.9]), 1.3),
  wrong: () => tone(0.45, (t) => (t < 0.18 ? 196 : 147), (t) => 0.45 * Math.min(1, t * 90) * (1 - (t / 0.45) ** 5), [1, 0.6, 0.45, 0.35, 0.25]),
  correct: () => mix([chime(784, 0.2, 0.09), 0.45], [chime(1047, 0.2, 0.09), 0.45, 0.09], [chime(1568, 0.7, 0.2), 0.45, 0.18]),
  tick: () => mix([inharm(1700, 0.06, 0.012), 0.7]),
  talk: () => tone(0.09, (t) => 520 + 1500 * t, (t) => env(t, 0.004, 0.025) * 0.6, [1, 0.3]),
  zap: () => tone(0.25, (t) => 1900 * Math.exp(-t * 9) + 120, (t) => env(t, 0.001, 0.07) * 0.7, [1, 0.5, 0.33, 0.25]),
};
export const SFX = Object.keys(G);
const made = new Map();
export function synth(name) {
  if (made.has(name)) return made.get(name); const b = G[name](); let p = 0; for (const v of b) p = Math.max(p, Math.abs(v)); const k = 0.8 / (p || 1), n = b.length; for (let i = 0; i < n; i++) b[i] *= k * Math.min(1, (n - i) / 240); made.set(name, b); return b;
}
export const SFX_KO = { whoosh: '휙(길게)', swoosh: '휙(짧게)', fall: '떨어짐', boom: '폭발', land: '착지', stamp: '도장', pop: '뿅', boing: '보잉', number: '숫자 등장', party: '폭죽', bells: '방울', ice: '얼음', spray: '스프레이', crank: '태엽', thunder: '천둥', sparkle: '반짝', coin: '동전', riser: '고조', heartbeat: '심장 박동', hit: '타격', wrong: '오답', correct: '정답', tick: '틱', talk: '말풍선', zap: '전기', paper: '종이', tear: '찢기', slap: '붙이기' };
// Which sound an on-screen action makes, relative to its own time. gain in dB.
export const EVENT_SFX = { rocks: ['boom', -10], sticks: ['hit', -16], petals: ['paper', -14], leaves: ['paper', -14], notes: ['sparkle', -10], bats: ['swoosh', -12], pixels: ['coin', -11], bolts: ['coin', -13], bubbles: ['pop', -11], crystals: ['sparkle', -10], snowballs: ['land', -14], spikes: ['swoosh', -11], candies: ['pop', -10], popcorns: ['pop', -9], cards: ['paper', -10], burst: ['boom', -3], slash: ['swoosh', -3], confetti: ['party', -7], debris: ['boom', -9], gems: ['sparkle', -11], bells: ['bells', -12], coins: ['coin', -9], stars: ['sparkle', -13], hearts: ['pop', -12], sparks: ['zap', -14], splash: ['whoosh', -14], shockwave: ['boom', -13], freeze: ['ice', -5], cloud: ['spray', -9], cloudring: ['spray', -18], lightning: ['thunder', -6], explosion: ['boom', -5], speedlines: ['swoosh', -9], spotlight: ['tick', -5], scraps: ['paper', -7] };
export const ENTER_SFX = { pop: ['pop', -9, 0], drop: ['land', -6, 1], jump: ['boing', -9, 0], rise: ['whoosh', -13, 0], slideL: ['whoosh', -14, 0], slideR: ['whoosh', -14, 0], fly: ['swoosh', -11, 0], zoom: ['number', -6, -0.05], stamp: ['stamp', -6, 1], flip: ['paper', -7, 0], slap: ['slap', -5, 0], push: ['swoosh', -13, 0] };
export const ACTION_SFX = { hit: ['hit', -5], jump: ['boing', -13], fall: ['fall', -10], spin: ['swoosh', -12], stretch: ['boing', -13] };
