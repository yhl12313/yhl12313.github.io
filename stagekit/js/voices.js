// Official brawler voice lines: which line fits the moment, and when it plays. Audio itself streams from the Fan Kit CDN.
import { BRAWLERS } from './fankit.js';
export const MOODS = { start: '등장', lead: '자신감', kill: '승리', hurt: '피격', die: '패배', ulti: '필살기', atk: '공격', laugh: '웃음', any: '기타' };
export const moodOf = (s) => Object.keys(MOODS).find((k) => k === s || MOODS[k] === s) || null;
const CHAIN = { start: ['start', 'lead', 'any'], lead: ['lead', 'kill', 'start', 'any'], kill: ['kill', 'lead', 'ulti', 'any'], hurt: ['hurt', 'die', 'any'], die: ['die', 'hurt', 'any'], ulti: ['ulti', 'atk', 'kill', 'any'], atk: ['atk', 'ulti', 'kill', 'any'] };
// Korean bubble text -> mood. A first guess; the user can pick any line.
export function guessMood(text) {
  const s = String(text);
  if (/[ㅋㅎ]{2}|하하|푸하|히히/.test(s)) return 'laugh'; if (/으악|아야|아악|악!|윽|아파|헉|어\?|엥|뭐야|뭐\?|잠깐/.test(s)) return 'hurt';
  if (/안\s?돼|졌|망했|싫어|왜|ㅠ|ㅜ|억울|죽|살려|그만/.test(s)) return 'die'; if (/간다|받아라|필살|궁|지금이다|가자!!/.test(s)) return 'ulti';
  if (/안녕|왔|시작|가자|준비|나는|나야|등장/.test(s)) return 'start'; if (/내 거|이겼|끝|쉽|바보|약해|메롱|잡았|좋았/.test(s)) return 'kill'; return 'lead';
}
let DATA = {}, NAMES = []; const CDN = 'https://media.ffycdn.net/eu/supercell/', KIND = ['speech', 'laugh', 'grunt'];
const words = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim(), hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export async function loadVoices() {
  const raw = await (await fetch(new URL('../data/voices.json', import.meta.url))).json(); for (const [k, L] of Object.entries(raw)) DATA[k] = L.map(([id, f, mood, duration, text, kind, vo, skin]) => ({ id, url: CDN + f, mood, duration, text, kind: KIND[kind], vo: !!vo, skin: skin || '' }));
  NAMES = Object.entries(BRAWLERS).flatMap(([k, v]) => [v.fankit, ...(v.voice || [])].map((n) => [words(n), k])).filter(([n]) => n.length > 3);
}
export const voiceSkins = (key) => { const m = {}; for (const x of DATA[key] || []) if (x.skin) m[x.skin] = (m[x.skin] || 0) + 1; return Object.keys(m).filter((k) => m[k] >= 3).sort(); };
const sets = new Map();
export function voiceSet(key, skin = '') {
  const id = key + '/' + skin; if (sets.has(id)) return sets.get(id); const all = DATA[key] || []; let list, note = '';
  if (skin) list = all.filter((x) => x.skin === skin);
  else { list = all.filter((x) => !x.skin); const real = list.filter((x) => x.vo || x.mood !== 'ulti'); if (real.length < 3) { const alt = {}; for (const x of all) if (x.skin) (alt[x.skin] ??= []).push(x); const [k, v] = Object.entries(alt).sort((p, q) => p[0].length - q[0].length || q[1].length - p[1].length)[0] || []; if (v?.length >= 3) { list = v; if (k.length > 2) note = `기본 음성이 없어 ${k} 스킨 음성을 씁니다`; } else if (!real.length) list = []; } }
  const vo = new Set(list.filter((x) => x.vo).map((x) => x.mood)); list = list.filter((x) => x.vo || !vo.has(x.mood)); const r = { key, lines: list, note }; if (all.length) sets.set(id, r); return r;
}
export function normSay(v) { if (typeof v === 'string') { const m = moodOf(v); return m ? { mood: m } : { line: v }; } return { ...v, ...(v.mood ? { mood: moodOf(v.mood) || v.mood } : {}) }; }
const mentions = (l) => NAMES.filter(([n]) => (' ' + words(l.text) + ' ').includes(` ${n} `)).map((x) => x[1]);
// noName: a quiz must not say its own answer.
export function pick(set, { mood = 'lead', max = 99, used = new Set(), seed = '', noName = false }) {
  if (noName) set = { ...set, lines: set.lines.filter((l) => l.text && !mentions(l).length) }; if (!set.lines.length) return null;
  let steps = (CHAIN[mood] || CHAIN.lead).map((m) => set.lines.filter((l) => l.mood === m)); if (mood === 'laugh') steps = [set.lines.filter((l) => l.kind === 'laugh'), ...CHAIN.kill.map((m) => set.lines.filter((l) => l.mood === m))];
  const wordy = !['hurt', 'die', 'atk', 'laugh'].includes(mood), rank = (l) => (l.duration <= max ? 0 : 4) + (used.has(l.id) ? 2 : 0) + (wordy && l.kind !== 'speech' ? 1 : 0) + (mentions(l).some((k) => k !== set.key) ? 1.5 : 0); let best = null, bs = 99;
  steps.forEach((L, i) => { for (const l of L) { const v = rank(l) + i * 0.7 + (hash(seed + l.id) % 1000) / 5000; if (v < bs) { bs = v; best = l; } } }); if (best && best.duration > max) best = steps.flat().sort((a, b) => a.duration - b.duration)[0]; return best;
}
export const lineOf = (key, id) => (DATA[key] || []).find((l) => l.id === id) || null;

// Templates whose timing follows the voice.
export function prepareTemplate(name, p, seed, i) {
  const L = name === 'talk' ? p.lines : name === 'voicequiz' ? [p] : null; if (!L) return; const used = new Set();
  L.forEach((l, k) => { const key = name === 'talk' ? p[l.who] : p.brawler, set = voiceSet(key, name === 'talk' ? p[l.who + 'Opts']?.voiceSkin : p.voiceSkin); if (l.say === false || !set.lines.length) return; const q = normSay(l.say ?? guessMood(name === 'talk' ? l.text : '')), c = q.line ? lineOf(key, q.line) : pick(set, { mood: q.mood, max: 2.2, used, seed: `${seed}/${i}/${k}`, noName: name === 'voicequiz' }); if (!c) return; used.add(c.id); l.say = { ...q, line: c.id }; if (name === 'talk') l.hold ??= +Math.max(1.05, c.duration + 0.1).toFixed(2); else p.voiceDur = c.duration; });
}

// Who says what, when. envOf(url) returns the loudness curve once the audio has been loaded.
const LAND = { drop: 0.34, stamp: 0.16, jump: 0.55, slideL: 0.4, slideR: 0.4, fly: 0.4 };
export function voicePlan(story, audio, durOf, envOf) {
  const warn = [], req = [], out = []; if (audio.voice === false) return { cues: out, warn };
  story.scenes.forEach((s, si) => { for (const a of s.actors) {
    if (a.say === false || !a.brawler) continue; const add = (t, q, pr) => req.push({ ...q, si, s, a, t: s.start + t, pr }), bub = s.texts.filter((x) => x.on === a.id && x.say !== false);
    for (const x of bub) { const q = normSay(x.say ?? guessMood(x.text)); add((q.t ?? x.enter?.t ?? 0) + 0.04, { ...q, bubble: x }, x.say ? 5 : 4); }
    if (a.say !== undefined) { for (const v of [].concat(a.say)) { const q = normSay(v); add(q.t ?? (a.enter ? a.enter.t + (a.enter.dur ?? LAND[a.enter.type] ?? 0) + 0.05 : 0.1), q, a.sayAuto ? 3 : 6); } continue; }
    if (a.silhouette === true || bub.length) continue; if (a.enter && a.enter.type !== 'none') add(a.enter.t + (a.enter.dur ?? LAND[a.enter.type] ?? 0) + 0.08, { mood: /\/lose$/.test(a.play[0].clip) ? 'die' : 'start', max: 2 }, 1);
  } });
  req.sort((x, y) => x.t - y.t || y.pr - x.pr); const used = {}, missing = new Set();
  for (const [i, r] of req.entries()) {
    const end = r.s.start + r.s.duration, key = r.a.brawler, name = BRAWLERS[key]?.ko || key, nx = req.slice(i + 1).find((q) => q.pr >= r.pr && q.t > r.t + 0.3), room = Math.min(r.max ?? 9, (nx ? nx.t : 1e9) - r.t - 0.03, end + (r.si === story.scenes.length - 1 ? 0 : 0.4) - r.t, story.duration - r.t - 0.02), set = voiceSet(key, r.a.voiceSkin); if (!set.lines.length) { missing.add(name); continue; }
    const u = (used[key] ??= new Set()), c = (r.line && lineOf(key, r.line)) || pick(set, { mood: r.mood, max: room, used: u, seed: `${story.seed}/${r.si}/${r.a.id}/${i}` }); if (!c) continue; u.add(c.id); const dur = durOf(c.url) ?? c.duration;
    const prev = out.at(-1), busy = prev ? prev.T + Math.min(prev.dur, prev.max ?? 1e9) - r.t : -1; let at = r.t; if (busy > -0.03) { if (r.pr <= 3 && busy < 0.45 && dur <= room - busy) at = r.t + busy + 0.05; else if (r.pr > prev.pr || r.pr >= 4) prev.max = Math.max(0.12, r.t - prev.T + 0.05); else continue; } if (dur > room + 0.35 && r.pr <= 3) continue;
    (r.a.talk ??= []).push({ t: +(at - r.s.start).toFixed(3), env: envOf(c.url) || [], k: audio.bounce ?? 1 }); if (r.bubble) r.bubble.voiced = true;
    out.push({ T: at, url: c.url, char: true, gain: (r.gain ?? 0) + (audio.voiceGain ?? 0), pan: Math.max(-0.3, Math.min(0.3, (r.a.at?.[0] ?? 0) * 0.25)), dur, max: at + dur > story.duration ? story.duration - at : undefined, id: c.id, text: c.text, mood: r.mood || c.mood, who: name, pr: r.pr, scene: r.si, actor: r.a._k, bubble: r.bubble?._k });
  }
  for (const m of missing) warn.push(`${m}: 팬 키트에 공식 음성이 없어 무음입니다`); return { cues: out, warn };
}
