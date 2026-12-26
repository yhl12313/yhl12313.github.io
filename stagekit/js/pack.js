// The Motion Bro sound pack, for people who have it. Its licence does not allow the files to be published, so none of them are in this
// repository or on the site: the owner drops the ZIP in once and it stays in that browser. Which sound goes where is in recipes.js.
// Without the pack the built-in sounds of sfx.js play instead.
import { db } from './store.js';
import { synth, SR } from './sfx.js';
import { RECIPES, TUNED, SCALE, CRANK, keyOf, peakOf, placeOf } from './recipes.js';
export { RECIPES, placeOf };

const NAME = /^(AMZA|DA|KF|SCH|VGT) - .+ - \d+$/, dec = new OfflineAudioContext(2, 1, SR);
let files = null, state = null; const raw = new Map(), made = new Map();
export const packReady = () => (state ??= db.get('kv', 'pack:motionbro').then((v) => { files = v?.files || null; return !!files; }));
export const hasPack = () => !!files;
export const packFiles = () => (files ? Object.keys(files).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })) : []);
export async function installPack(entries) {
  const F = {}; for (const { name, blob } of entries) { const n = name.split('/').pop().replace(/\.\w+$/, ''); if (NAME.test(n)) F[n] = blob; } const n = Object.keys(F).length; if (n < 100) throw new Error('Motion Bro Sound Fx 압축 파일이 아닙니다');
  await db.set('kv', 'pack:motionbro', { at: Date.now(), files: F }); files = F; state = Promise.resolve(true); raw.clear(); made.clear(); return n;
}
export async function removePack() { await db.del('kv', 'pack:motionbro'); files = null; state = Promise.resolve(false); raw.clear(); made.clear(); }
export async function packBytes(n) { await packReady(); if (!files?.[n]) throw new Error('이 브라우저에 효과음 팩이 없습니다'); return files[n].arrayBuffer(); }

// ---- making them ----------------------------------------------------------------------------------------
const fileOf = (s) => { const m = s.match(/^(\w+) (.+) (\d+)$/); return `${m[1]} - ${m[2]} - ${m[3]}`; };
function parse(line) { return line.split(' + ').map((q) => { const w = q.trim().split(' '), o = { g: 0, r: 1, at: 0, p: 0.05, l: 0.5 }; let n = w.length; while (n && /^(g-?[\d.]+|r[\d.]+|p[\d.]+|l[\d.]+|@[\d.]+)$/.test(w[n - 1])) { const t = w[--n]; o[t[0] === '@' ? 'at' : t[0]] = +t.slice(1); } return { f: fileOf(w.slice(0, n).join(' ')), ...o }; }); }
export const filesIn = () => [...new Set([...Object.values(RECIPES).flat().filter((x) => x !== 'seq').flatMap((x) => parse(x).map((q) => q.f)), ...Object.values(TUNED).map((t) => fileOf(t[0])), ...CRANK.map(fileOf)])];
function take(f) {
  if (!raw.has(f)) raw.set(f, packBytes(f).then((b) => dec.decodeAudioData(b)).then((a) => { const L = a.getChannelData(0), R2 = a.numberOfChannels > 1 ? a.getChannelData(1) : L, w = 240, e = []; for (let i = 0; i + w <= L.length; i += w) { let q = 0; for (let j = i; j < i + w; j++) q += L[j] * L[j] + R2[j] * R2[j]; e.push(Math.sqrt(q / w / 2)); } const top = Math.max(...e), pk = e.indexOf(top); let on = e.findIndex((v) => v > top * 0.03); return { L, R: R2, pk: pk * w, on: Math.max(0, on - 1) * w, top }; }).catch((e) => { raw.delete(f); throw e; }));
  return raw.get(f);
}
const loud = (l, r) => { const w = 1920; let m = 0; for (let i = 0; i + 480 <= l.length; i += 480) { let q = 0; const n = Math.min(w, l.length - i); for (let j = i; j < i + n; j++) q += (l[j] * l[j] + r[j] * r[j]) / 2; m = Math.max(m, q / w); } return Math.sqrt(m); };
// What a phone speaker still plays: above 250 Hz.
const thin = (x) => { const c = Math.exp((-2 * Math.PI * 250) / SR), y = Float32Array.from(x); for (let k = 0; k < 2; k++) { let a = 0, b = 0; for (let i = 0; i < y.length; i++) { const v = y[i]; b = c * (b + v - a); a = v; y[i] = b; } } return y; };
const levels = (l, r) => [loud(l, r), loud(thin(l), l === r ? thin(l) : thin(r))];
// Lay the parts so that every peak falls on its moment, then bring the whole to the level the built-in sound of that name has. A deep one that would be lost on a phone gets up to 3 dB more.
async function build(parts, want, level) {
  const P = await Promise.all(parts.map(async (q) => ({ ...q, s: await take(q.f) }))), J = P.map(({ s, r, p, l, at, g }) => { const pre = Math.min(p * SR, (s.pk - s.on) / r), len = Math.min(l * SR, (s.L.length - s.pk) / r - 1); return { s, r, pre: Math.round(pre), len: Math.round(len), at: Math.round((want + at) * SR), k: 10 ** (g / 20) / s.top }; });
  const lead = Math.max(0, ...J.map((j) => j.pre - j.at)), n = Math.max(...J.map((j) => j.at + j.len)) + lead, l = new Float32Array(n), r = new Float32Array(n);
  for (const j of J) { const a = lead + j.at - j.pre, N = j.pre + j.len, fi = Math.max(72, j.pre * 0.45), fo = Math.max(240, j.len * 0.5); for (let i = 0; i < N; i++) { const x = j.s.pk + (i - j.pre) * j.r, m = Math.floor(x), f = x - m, u = Math.min(1, i / fi), v = Math.min(1, (N - i) / fo), k = j.k * u * u * (3 - 2 * u) * v * v * (3 - 2 * v); if (m < 0 || m + 1 >= j.s.L.length) continue; l[a + i] += (j.s.L[m] * (1 - f) + j.s.L[m + 1] * f) * k; r[a + i] += (j.s.R[m] * (1 - f) + j.s.R[m + 1] * f) * k; } }
  const [f, h] = levels(l, r), up = Math.min(1.41, Math.max(1, Math.sqrt((level[1] * f) / (level[0] * h || 1)))), want2 = level[0] * up;
  // For the same loudness a recording has sharper spikes than a built-in sound. They are a millisecond long and rounding them off is not heard, but left in they make the limiter at the end of the mix push the whole hit down.
  const roof = Math.min(1.3, level[2] * 1.2 * up), knee = roof * 0.7, round = (v) => { const a = Math.abs(v); return a <= knee ? v : Math.sign(v) * (knee + (roof - knee) * Math.tanh((a - knee) / (roof - knee))); };
  for (let pass = 0, k = want2 / (f || 1); pass < 2; pass++, k = Math.min(1.2, want2 / (loud(l, r) || 1))) for (let i = 0; i < n; i++) { l[i] = round(l[i] * k); r[i] = round(r[i] * k); } return { l, r, lead };
}
// The sound for a cue: { l, r, lead }, lead = samples it starts before the cue. null = not in the pack, use the built-in one.
export async function packSound(name, place = '', turn = 0) {
  if (!(await packReady())) return null; let key, parts, want = 0;
  if (name.startsWith('note:')) { const [, inst, deg] = name.split(':'), [f, hz] = TUNED[inst] || TUNED.marimba; key = name; parts = [{ f: fileOf(f), g: 0, r: (659.3 * 2 ** (SCALE[+deg] / 12)) / hz, at: 0, p: 0.03, l: 0.3 }]; }
  else { const k = keyOf(name, place), L = RECIPES[k]; if (!L) return null; const i = turn % L.length; want = peakOf(k, name); key = `${name}/${k}/${i}`; parts = L[i] === 'seq' ? Array.from({ length: 12 }, (_, k) => ({ f: fileOf(CRANK[k % 3]), g: -6 + k * 0.5, r: 0.85 + k * 0.045, at: 0.98 * (1 - (1 - k / 11) ** 0.62), p: 0.02, l: 0.09 })) : parse(L[i]); }
  if (!made.has(key)) made.set(key, build(parts, want, (() => { const b = synth(name); return [...levels(b, b), b.reduce((m, v) => Math.max(m, Math.abs(v)), 0)]; })()).catch((e) => { made.delete(key); console.warn('pack', name, e.message); return null; })); return made.get(key);
}
