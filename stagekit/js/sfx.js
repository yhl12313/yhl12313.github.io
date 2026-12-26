// Built-in sound effects, synthesised in the browser. Royalty-free by construction.
// Every sound belongs to a phase of a movement: gathering strength, travelling, touching down, settling.
// Travelling sounds rise and fall with speed, so they swell and fade the way the picture eases in and out.
export const SR = 48000;
function rnd(seed) { let a = seed; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 2147483648 - 1; }; }
const mk = (d, f) => { const n = Math.round(d * SR), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = f(i / SR, i); return o; };
const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d)), sin = Math.sin, PI = Math.PI, bell = (u) => (u <= 0 || u >= 1 ? 0 : sin(PI * u) ** 2);
// Swept band noise: air, dust, cloth, sand.
function noise(d, cut, e, seed = 1, q = 0.6) { const r = rnd(seed); let lo = 0, bp = 0; return mk(d, (t) => { const f = 2 * sin((PI * Math.min(9000, cut(t))) / SR); const x = r(); lo += f * bp; const hp = x - lo - q * bp; bp += f * hp; return bp * e(t); }); }
const tone = (d, f, e, h = [1]) => { let p = 0; return mk(d, (t) => { p += (2 * PI * f(t)) / SR; let s = 0; h.forEach((a, k) => (s += a * sin(p * (k + 1)))); return s * e(t); }); };
const mix = (...L) => { const n = Math.max(...L.map(([b, , o = 0]) => b.length + Math.round(o * SR))), out = new Float32Array(n); for (const [b, g = 1, o = 0] of L) { const s = Math.round(o * SR); for (let i = 0; i < b.length; i++) out[i + s] += b[i] * g; } return out; };
const drive = (b, k) => b.map((v) => Math.tanh(v * k));
const parts = (f, d, L) => mix(...L.map(([m, g, dl, a = 0.001]) => [tone(d, () => f * m, (t) => env(t, a, dl)), g]));
// Bodies: a block of wood, a drum skin, a felt pad.
const wood = (f, dl = 0.04) => mix([parts(f, dl * 9, [[1, 1, dl], [2.71, 0.45, dl * 0.5], [5.15, 0.22, dl * 0.28]]), 1], [noise(0.02, () => 2600, (t) => env(t, 0.0006, 0.003), 51), 0.5]);
const skin = (f, drop, dl) => tone(dl * 7, (t) => f + drop * Math.exp(-t * 30), (t) => env(t, 0.003, dl), [1, 0.18]);
const felt = (cut, dl, seed = 53) => noise(dl * 7, (t) => cut * (0.4 + 0.6 * Math.exp(-t * 18)), (t) => env(t, 0.002, dl), seed, 0.9);
// n grains spread over d; pow > 1 bunches them early (things coming to rest), below 1 late (things building up).
const grains = (n, d, pow, f, seed = 61) => { const r = rnd(seed); return mix(...Array.from({ length: n }, (_, i) => { const u = (i + 0.5) / n, k = pow > 1 ? u ** pow : 1 - (1 - u) ** (1 / pow); return [f(u, r), 1 - 0.55 * u, k * d + Math.abs(r()) * 0.006]; })); };

// ---- instruments for lettering ------------------------------------------------------------------------------
const string = (f, d, damp, seed) => { const n = Math.round(SR / f), r = rnd(seed), b = Array.from({ length: n }, () => r()); for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) b[i] = (b[i] + b[(i + 1) % n]) / 2; let j = 0; return mk(d, () => { const v = b[j], w = b[(j + 1) % n]; b[j] = (v + w) * 0.5 * damp; j = (j + 1) % n; return v; }); };
const INST = {
  marimba: (f) => mix([parts(f, 0.7, [[1, 1, 0.13, 0.002], [3.93, 0.22, 0.035], [9.2, 0.07, 0.012]]), 1], [felt(1400, 0.006), 0.5]),
  kalimba: (f) => mix([parts(f, 0.9, [[1, 1, 0.2, 0.001], [2.0, 0.16, 0.09], [5.6, 0.14, 0.03]]), 1], [wood(620, 0.012), 0.25]),
  steel: (f) => tone(0.8, (t) => f * (1 + 0.012 * Math.exp(-t * 30)), (t) => env(t, 0.005, 0.2) * (1 + 0.12 * sin(t * 38)), [1, 0.55, 0.3, 0.08]),
  glass: (f) => parts(f * 2, 1, [[1, 1, 0.24, 0.002], [2.32, 0.3, 0.12], [4.25, 0.14, 0.05]]),
  chip: (f) => mk(0.2, (t) => (((t * f) % 1) < 0.3 ? 1 : -1) * env(t, 0.002, 0.06)),
  pluck: (f) => mix([string(f, 0.7, 0.991, 71), 1], [felt(1800, 0.004), 0.35]),
  vibes: (f) => tone(0.9, () => f, (t) => env(t, 0.003, 0.26) * (1 + 0.25 * sin(t * 34)), [1, 0.08, 0, 0.16]),
};
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16];
export const INST_OF = { desert: 'kalimba', forest: 'kalimba', garden: 'kalimba', shroom: 'kalimba', egypt: 'kalimba', harbor: 'steel', beach: 'steel', deepsea: 'steel', fiesta: 'steel', snow: 'glass', magic: 'glass', diamond: 'glass', castle: 'glass', arcade: 'chip', space: 'chip', city: 'chip', west: 'pluck', shrine: 'pluck', masters: 'pluck', graveyard: 'vibes', concert: 'vibes', cinema: 'vibes', arena: 'vibes', mythic: 'vibes', swamp: 'vibes' };
// The tune a word plays as its letters land: up the scale, home on the octave.
export const noteName = (world, i, n) => `note:${INST_OF[world] || 'marimba'}:${n < 2 ? 3 : Math.round((i / (n - 1)) * 5)}`;

const G = {
  // travelling
  whoosh: () => mix([noise(0.52, (t) => 200 + 2300 * bell(t / 0.52) ** 1.4, (t) => bell(t / 0.52) ** 1.3 * 1.4, 3, 0.4)], [tone(0.52, (t) => 120 + 170 * bell(t / 0.52), (t) => 0.14 * bell(t / 0.52))]),
  swoosh: () => noise(0.3, (t) => 420 + 3600 * bell((t / 0.3) ** 1.4), (t) => bell((t / 0.3) ** 1.4) * 1.5, 5, 0.45),
  fall: () => mix([noise(0.42, (t) => 260 + 2300 * (t / 0.42), (t) => (t / 0.42) ** 2 * 1.3, 7, 0.42)], [tone(0.42, (t) => 540 - 260 * (t / 0.42) ** 2, (t) => 0.13 * (t / 0.42) ** 1.5)]),
  dash: () => mix([noise(0.3, (t) => 700 + 5200 * bell(t / 0.3), (t) => bell(t / 0.3) ** 2 * 1.5, 9, 0.28)], [tone(0.3, (t) => 420 - 700 * (t - 0.1), (t) => 0.16 * bell(t / 0.3), [1, 0.4])]),
  slide: () => noise(0.5, (t) => 380 + 900 * (1 - t / 0.5) ** 2, (t) => Math.min(1, t * 26) * (1 - t / 0.5) ** 1.6 * (0.8 + 0.2 * sin(t * 190)), 11, 0.8),
  skid: () => mix([noise(0.95, (t) => 700 + 2100 * (1 - t / 0.95) ** 1.5, (t) => Math.min(1, t * 14) * (1 - t / 0.95) ** 1.3 * 0.9, 13, 0.5)], [tone(0.95, (t) => 260 + 420 * (1 - t / 0.95), (t) => 0.13 * Math.min(1, t * 8) * (1 - t / 0.95) * (0.6 + 0.4 * sin(t * 260)), [1, 0.5, 0.3])]),
  roll: () => mix([noise(0.9, (t) => 160 + 260 * (1 - t / 0.9), (t) => Math.min(1, t * 10) * (1 - t / 0.9) ** 0.8, 15, 0.7), 1.4], [grains(12, 0.88, 1.5, (u) => wood(190 - 50 * u, 0.018), 17), 0.5]),
  spin: () => noise(0.72, (t) => { const u = t / 0.72; return 520 + 1500 * (1 - u) * (0.55 + 0.45 * sin(2 * PI * (6.5 * u - 3 * u * u))); }, (t) => { const u = t / 0.72; return Math.min(1, u * 8) * (1 - u) ** 0.9 * (0.55 + 0.45 * sin(2 * PI * (6.5 * u - 3 * u * u))); }, 19, 0.4),
  step: () => mix([felt(620, 0.014), 1], [skin(105, 60, 0.02), 0.8]),
  // gathering strength
  creak: () => { const r = rnd(23); let g = 0; return mix([mk(0.34, (t) => { const u = t / 0.34, f = 58 + 70 * bell(u); g += f / SR; const c = g % 1; return Math.exp(-c * 9) * sin(2 * PI * c * 6.4) * bell(u) ** 0.8 + r() * 0.02 * bell(u); }), 1]); },
  tension: () => mix([tone(0.7, (t) => 120 + 190 * (t / 0.7) ** 2, (t) => (t / 0.7) ** 1.4 * (0.6 + 0.4 * sin(2 * PI * (9 * t + 14 * t * t))) * 0.9, [1, 0.5, 0.35, 0.2])], [noise(0.7, (t) => 500 + 1800 * (t / 0.7) ** 2, (t) => (t / 0.7) ** 2 * 0.4, 25, 0.3)]),
  inhale: () => noise(0.8, (t) => 320 + 2100 * (t / 0.8) ** 1.8, (t) => (t / 0.8) ** 1.7 * Math.min(1, (0.8 - t) * 26), 27, 0.38),
  crank: () => mix(...Array.from({ length: 12 }, (_, i) => { const u = i / 11; return [mix([wood(520 + 520 * u, 0.012), 1], [tone(0.05, () => 1500 + 900 * u, (t) => env(t, 0.001, 0.008)), 0.25]), 0.55 + 0.45 * u, 0.98 * (1 - (1 - u) ** 0.62)]; })),
  riser: () => mix([tone(1, (t) => 95 * 2 ** (1.7 * t * t), (t) => (0.15 + 0.85 * t * t) * (0.5 + 0.5 * sin(2 * PI * (4.2 * t ** 3 + 1.6 * t) - PI / 2)) * 0.8, [1, 0.6, 0.4, 0.25])], [noise(1, (t) => 240 + 3000 * t * t, (t) => t ** 3 * 0.8, 29, 0.35)]),
  charge: () => mix([grains(9, 0.5, 0.62, (u) => skin(82 + 20 * u, 50, 0.022), 31), 1], [noise(0.52, (t) => 250 + 1700 * (t / 0.52) ** 2, (t) => (t / 0.52) ** 2 * 0.7, 33, 0.5), 1]),
  heartbeat: () => mix([skin(46, 26, 0.07), 1.2], [skin(41, 20, 0.08), 0.9, 0.22]),
  // touching down
  land: () => mix([skin(70, 95, 0.075), 1.2], [wood(205, 0.022), 0.4], [felt(900, 0.03), 0.8]),
  thud: () => drive(mix([skin(47, 70, 0.17), 1.4], [wood(128, 0.04), 0.5], [felt(620, 0.07), 0.9], [grains(7, 0.4, 1.9, (u, r) => wood(300 + 160 * r(), 0.01), 35), 0.16, 0.06]), 1.25),
  tap: () => mix([wood(360, 0.014), 0.8], [felt(1100, 0.008), 0.5]),
  clunk: () => mix([parts(286, 0.5, [[1, 1, 0.07], [1.58, 0.7, 0.05], [3.3, 0.35, 0.03]]), 0.8], [skin(88, 60, 0.05), 0.9], [felt(2200, 0.012), 0.5]),
  boom: () => drive(mix([skin(41, 52, 0.3), 1.6], [skin(63, 40, 0.16), 0.7, 0.012], [felt(480, 0.16), 1.2], [grains(16, 0.95, 1.8, (u, r) => wood(240 + 190 * r(), 0.012), 37), 0.2, 0.08]), 1.35),
  stamp: () => mix([wood(300, 0.05), 1], [wood(172, 0.055), 0.8], [felt(1500, 0.012), 0.6]),
  hit: () => drive(mix([skin(118, 210, 0.05), 1.2], [felt(3000, 0.016), 1.2], [wood(420, 0.02), 0.45]), 1.5),
  slap: () => drive(mix([noise(0.07, () => 2300, (t) => env(t, 0.001, 0.014), 39), 1.4], [skin(150, 90, 0.022), 0.9]), 1.2),
  // springs, corks, bubbles
  pop: () => mix([tone(0.24, (t) => 190 + 400 * (1 - Math.exp(-t * 30)), (t) => env(t, 0.012, 0.045), [1, 0.1])], [felt(1500, 0.004), 0.25]),
  boing: () => mix([tone(0.95, (t) => 148 * (1 + 0.55 * Math.exp(-t * 6)) * (1 + 0.17 * Math.exp(-t * 3.6) * sin(2 * PI * (21 * t - 7.5 * t * t))), (t) => env(t, 0.006, 0.24), [1, 0.5, 0.42, 0.2, 0.12])], [wood(240, 0.02), 0.4]),
  talk: () => mix([tone(0.14, (t) => 205 + 150 * bell(t / 0.2), (t) => env(t, 0.014, 0.04), [1, 0.7, 0.25])], [felt(900, 0.005), 0.2]),
  // showing something
  number: () => mix([INST.marimba(392), 0.62], [INST.marimba(523.3), 0.7, 0.07], [INST.marimba(784), 0.95, 0.155], [G.stamp(), 0.42, 0.16]),
  party: () => mix([noise(0.34, (t) => 1500 - 2600 * t, (t) => env(t, 0.01, 0.08), 41, 0.5), 0.8], [noise(0.9, () => 2600, (t) => 0.4 * Math.exp(-t * 3) * (0.5 + 0.5 * sin(2 * PI * (26 * t - 9 * t * t))) * Math.min(1, t * 9), 43, 0.6), 1], ...[0, 0.06, 0.13, 0.22, 0.34].map((o, i) => [INST.kalimba(523.3 * 2 ** (SCALE[i + 1] / 12)), 0.34, o + 0.04])),
  bells: () => mix(...[0, 0.05, 0.11, 0.19, 0.3, 0.45].map((o, i) => [parts([1720, 2060, 1540, 2310, 1880, 1650][i], 0.5, [[1, 1, 0.09], [2.4, 0.4, 0.05], [4.1, 0.2, 0.02]]), 0.32 * (1 - i * 0.09), o])),
  sparkle: () => mix(...[0, 2, 3, 4, 5, 7].map((k, i) => [INST.glass(784 * 2 ** (SCALE[k] / 12)), 0.26, 0.62 * (i / 6) ** 1.5])),
  coin: () => mix([INST.glass(1046), 0.5], [INST.glass(784), 0.42, 0.08]),
  tick: () => wood(820, 0.011),
  correct: () => mix([INST.marimba(523.3), 0.55], [INST.marimba(659.3), 0.6, 0.09], [INST.marimba(1046.5), 0.75, 0.2], [INST.glass(1046.5), 0.22, 0.2]),
  wrong: () => mix([INST.marimba(311), 0.8], [INST.marimba(233), 0.9, 0.17], [skin(66, 20, 0.08), 0.4, 0.17]),
  // the elements
  crack: () => mix([grains(15, 0.5, 0.55, (u, r) => mix([felt(3600 + 900 * r(), 0.004), 1], [parts(1900 + 700 * r(), 0.05, [[1, 0.5, 0.008]]), 1]), 45), 1]),
  ice: () => mix([grains(20, 0.55, 2, (u, r) => felt(4200 + 1200 * r(), 0.007), 47), 0.8], [G.clunk(), 0.55], ...[5, 7, 3, 4, 2, 0].map((k, i) => [INST.glass(659 * 2 ** (SCALE[k] / 12)), 0.26, 0.02 + 0.6 * (i / 6) ** 1.6])),
  spray: () => noise(0.9, (t) => 700 + 1900 * bell((t / 0.9) ** 0.6) + 260 * sin(t * 24), (t) => bell((t / 0.9) ** 0.55) ** 0.9, 49, 0.7),
  swirl: () => mix([noise(1.9, (t) => { const k = Math.min(1, t / 1.1); return t < 1.1 ? 380 + 1500 * k * k * (0.65 + 0.35 * sin(2 * PI * (1.2 * k + 5.2 * k * k * k))) : 1900 * Math.exp(-(t - 1.1) * 3.2) + 260; }, (t) => { const k = Math.min(1, t / 1.1); return t < 1.1 ? (0.12 + 0.88 * k * k) * (0.7 + 0.3 * sin(2 * PI * (1.2 * k + 5.2 * k * k * k))) : Math.exp(-(t - 1.1) * 4); }, 55, 0.42), 1]),
  thunder: () => { const r = rnd(57); let g = 0, q = 0; const roll = mk(1.9, (t, i) => { if (i % 2400 === 0) q = 0.45 + 0.55 * Math.abs(r()); g += (q - g) * 0.0012; return g; }), n = noise(1.9, (t) => 110 + 1700 * Math.exp(-t * 7), (t) => env(t, 0.014, 0.5), 59, 0.7); for (let i = 0; i < n.length; i++) n[i] *= roll[i]; return drive(mix([n, 2.4], [skin(38, 34, 0.34), 1.1], [grains(9, 0.16, 1.4, (u, r2) => felt(3000 + 1500 * r2(), 0.006), 63), 0.55]), 1.5); },
  // four seconds, faded at both ends so that one can follow another
  rain: () => { const f = (t) => Math.min(1, t * 2, (4 - t) * 2); return mix([noise(4, (t) => 3400 + 300 * sin(t * 2.1), (t) => 0.5 * f(t), 77, 0.9), 1], [grains(130, 3.9, 1.001, (u, r) => felt(2300 + 1900 * r(), 0.003 + 0.002 * Math.abs(r())), 79), 0.6]); },
  zap: () => noise(0.32, (t) => 5200 - 9000 * t, (t) => env(t, 0.002, 0.07) * (sin(t * 700) > 0 ? 1 : 0.25), 65, 0.3),
  // paper
  paper: () => mix([noise(0.2, (t) => 2200 + 5200 * sin((PI * t) / 0.2), (t) => sin((PI * t) / 0.2) * (0.5 + 0.5 * Math.abs(sin(t * 210))) * 1.3, 31, 0.9), 1], [noise(0.06, () => 1500, (t) => env(t, 0.001, 0.012), 33), 1.1, 0.17]),
  tear: () => { const r = rnd(41), n = noise(0.62, (t) => 2600 + 4800 * t, (t) => Math.min(1, t * 30) * (1 - (t / 0.62) ** 4), 37, 0.7); let g = 1; for (let i = 0; i < n.length; i++) { if (i % 130 === 0) g = r() > -0.15 ? 1.3 : 0.25; n[i] *= g; } return n; },
  // light and dark
  flash: () => mix([noise(0.34, (t) => 7600 - 12000 * t, (t) => env(t, 0.003, 0.07), 67, 0.35), 1.2], [skin(90, 60, 0.03), 0.6]),
  dark: () => mix([tone(0.9, (t) => 38 + 210 * Math.exp(-t * 2.4), (t) => env(t, 0.02, 0.3), [1, 0.4, 0.2]), 1], [noise(0.7, (t) => 130 + 1800 * Math.exp(-t * 4), (t) => env(t, 0.02, 0.22), 69, 0.6), 0.7], [wood(150, 0.03), 0.4]),
  rumble: () => mix([noise(0.9, (t) => 130 + 120 * Math.exp(-t * 4), (t) => env(t, 0.03, 0.28) * (0.7 + 0.3 * sin(107 * t)), 71, 0.5), 1.4], [skin(44, 30, 0.2), 0.8]),
  crackle: () => mix([grains(18, 0.85, 1, (u, r) => felt(3200 + 1800 * r(), 0.003 + 0.003 * Math.abs(r())), 73), 1], [noise(0.8, () => 900, (t) => 0.12 * bell(t / 0.8), 75, 0.8), 1]),
};
export const SFX = Object.keys(G);
const made = new Map();
export function synth(name) {
  if (made.has(name)) return made.get(name); const [k0, inst, deg] = name.split(':'), b = k0 === 'note' ? INST[inst](329.6 * 2 ** (SCALE[+deg] / 12)) : G[name](); let p = 0; for (const v of b) p = Math.max(p, Math.abs(v)); const k = 0.8 / (p || 1), n = b.length; for (let i = 0; i < n; i++) b[i] *= k * Math.min(1, (n - i) / 240); made.set(name, b); return b;
}
export const SFX_KO = { whoosh: '바람(길게)', swoosh: '바람(짧게)', fall: '떨어지는 바람', dash: '질주', slide: '미끄러짐', skid: '급정거', roll: '굴러옴', spin: '회전', step: '발소리', creak: '삐걱', tension: '힘 모으기', inhale: '빨아들임', crank: '태엽 감기', riser: '고조', charge: '돌진', heartbeat: '심장 박동', land: '착지', thud: '무거운 착지', tap: '톡', clunk: '얼음 멈춤', boom: '큰북 폭발', stamp: '나무 도장', hit: '타격', slap: '붙이기', pop: '코르크', boing: '용수철', talk: '말풍선', number: '숫자 등장', party: '색종이', bells: '방울', sparkle: '유리 반짝', coin: '동전', tick: '틱', correct: '정답', wrong: '오답', crack: '금 가는 소리', ice: '얼음 깨짐', spray: '연기', swirl: '회오리', thunder: '천둥', rain: '빗소리', zap: '전기', paper: '종이', tear: '찢기', flash: '번쩍', dark: '어두워짐', rumble: '땅 울림', crackle: '타닥타닥' };
// Which sound an effect makes as it flies apart, relative to its own time. gain in dB. Movements get theirs from their own beats (compile.js).
export const EVENT_SFX = { rocks: ['thud', -12], sticks: ['tap', -12], petals: ['paper', -15], leaves: ['paper', -14], notes: ['sparkle', -12], bats: ['swoosh', -12], pixels: ['coin', -13], bolts: ['coin', -13], bubbles: ['pop', -12], crystals: ['sparkle', -12], snowballs: ['land', -13], spikes: ['swoosh', -13], candies: ['bells', -13], popcorns: ['pop', -11], cards: ['paper', -11], burst: ['boom', -5], slash: ['dash', -6], confetti: ['party', -9], debris: ['thud', -13], gems: ['sparkle', -13], bells: ['bells', -13], coins: ['coin', -10], stars: ['sparkle', -14], hearts: ['pop', -13], sparks: ['zap', -17], embers: ['crackle', -18], smoke: ['spray', -22], splash: ['spray', -14], freeze: ['spray', -13], cloud: ['spray', -10], cloudring: ['spray', -18], cloudfloor: ['spray', -20], shockwave: ['spray', -17], swirl: ['swirl', -6], lightning: ['thunder', -7], explosion: ['boom', -6], speedlines: ['swoosh', -10], spotlight: ['tick', -6], scraps: ['paper', -8] };
// What its pieces do when they touch the floor.
export const FALL_SFX = { rocks: ['tap', -17], debris: ['tap', -19], sticks: ['tap', -18], bolts: ['coin', -20], coins: ['coin', -17], bells: ['coin', -18], gems: ['coin', -20], crystals: ['coin', -20], snowballs: ['step', -18], candies: ['tap', -18], popcorns: ['tick', -19], pixels: ['tick', -20], splash: ['tick', -23] };
// Heard only when nothing heavier falls on the same moment.
export const ALONE_SFX = { flash: ['flash', -12], zoom: ['swoosh', -13], shake: ['rumble', -13] };
