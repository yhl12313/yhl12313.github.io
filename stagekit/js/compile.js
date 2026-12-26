// Project (template + the user's changes) -> what the renderer and the mixer play.
// Changes are stored per element, so switching brawler or rank never throws away styling.
import { TEMPLATES } from './templates.js';
import { BRAWLERS } from './fankit.js';
import { prepareTemplate, voicePlan } from './voices.js';
import { EVENT_SFX, ENTER_SFX, ACTION_SFX } from './sfx.js';
import { envOf, durOf } from './audio.js';
import { THEMES } from '../engine/stage.js';
import { LOOK } from '../engine/engine.js';

export const FIELDS = {
  drop: ['brawler', 'rank'], jackbox: ['brawler', 'rank', 'symbol'], freeze: ['brawler', 'rank', 'symbol'], cloud: ['brawler', 'rank', 'colors'], lightning: ['brawler', 'rank'], tease: ['brawlers', 'symbol'],
  versus: ['left', 'right'], talk: ['left', 'right', 'lines'], voicequiz: ['brawler'], stat: ['brawler', 'value', 'suffix', 'label', 'decimals'], ending: ['brawlers', 'title'],
};
export const TEMPLATE_INFO = {
  drop: ['낙하 등장', '하늘에서 떨어져 착지'], jackbox: ['깜짝 상자', '상자에서 튀어나옴'], freeze: ['얼음', '맵이 얼고 걸어 들어옴'], cloud: ['구름', '연기가 걷히며 등장'], lightning: ['번개', '암전 뒤 번개로 공개'], tease: ['실루엣 예고', '그림자 여럿과 물음표'],
  versus: ['대결', '두 브롤러 맞대결'], talk: ['대화', '말풍선으로 주고받기'], voicequiz: ['목소리 퀴즈', '음성 듣고 맞히기'], stat: ['수치 카드', '승률, 픽률 카운트'], ending: ['엔딩', '여럿이 모여 마무리'],
};
export const DEFAULTS = { drop: { brawler: 'shelly', rank: 1 }, jackbox: { brawler: 'chester', rank: 3, symbol: '?' }, freeze: { brawler: 'lou', rank: 2 }, cloud: { brawler: 'emz', rank: 1 }, lightning: { brawler: 'leon', rank: 1 }, tease: { brawlers: ['shelly', 'colt', 'leon'], symbol: '?' }, versus: { left: 'elprimo', right: 'shelly' }, talk: { left: 'elprimo', right: 'shelly', lines: [{ who: 'left', text: '보석은 내 거야!' }, { who: 'right', text: '과연 그럴까?' }] }, voicequiz: { brawler: 'emz' }, stat: { brawler: 'leon', value: 62, suffix: '%', label: '승률', decimals: 0 }, ending: { brawlers: ['shelly', 'elprimo', 'leon'], title: '당신의 1위는?' } };
export const uid = () => Math.random().toString(36).slice(2, 8);
export const newScene = (t, p) => ({ id: uid(), t, p: structuredClone({ ...DEFAULTS[t], ...p }), o: {}, a: {} });
export const newProject = () => ({ v: 1, id: uid(), title: '새 영상', size: [1080, 1920], fps: 60, seed: 7, look: {}, font: '', audio: { voice: true, sfx: true, voiceGain: 0, sfxGain: 0, bounce: 1, music: null }, scenes: [newScene('drop', { rank: 2 }), newScene('lightning')] });
export { THEMES, LOOK };

export const getPath = (o, p) => p.split('.').reduce((a, k) => a?.[k], o);
export function setPath(o, p, v) { const K = p.split('.'), l = K.pop(); let a = o; for (const k of K) { if (a[k] === undefined || a[k] === null || typeof a[k] !== 'object') a[k] = {}; else a[k] = Array.isArray(a[k]) ? [...a[k]] : { ...a[k] }; a = a[k]; } if (v === undefined) delete a[l]; else a[l] = v; return o; }
const patch = (x, o) => { const y = { ...x }; for (const [p, v] of Object.entries(o || {})) setPath(y, p, v); return y; };
const SECT = ['actors', 'props', 'events', 'texts', 'captions', 'sfx'];
const nameKey = (sect, x) => (sect === 'actors' ? x.id : sect === 'texts' ? x.style : x.type || 'x');

function scene(s, i, P) {
  const p = structuredClone(s.p); prepareTemplate(s.t, p, P.seed, i); const base = TEMPLATES[s.t].make(p), so = s.o.scene || {}, out = { ...base, id: s.id, _t: s.t };
  for (const k of SECT) { const n = {}; out[k] = (base[k] || []).map((x) => { const b = nameKey(k, x), key = k === 'actors' ? b : b + (n[b] = (n[b] ?? -1) + 1); return { ...x, _k: key, _base: x }; }).concat((s.a[k] || []).map((x) => ({ ...x, _k: x.id, _own: true }))); }
  const nm = (k) => BRAWLERS[p[k]]?.ko || ''; out.texts = out.texts.map((t) => ({ ...t, text: t.text === '@name' ? nm('brawler') : t.text === '@left' ? nm('left') : t.text === '@right' ? nm('right') : t.text }));
  for (const k of SECT) out[k] = out[k].map((x) => (x._own ? x : patch(x, s.o[`${k}:${x._k}`]))); out.gone = SECT.reduce((n, k) => n + out[k].filter((x) => x.del).length, 0); for (const k of SECT) out[k] = out[k].filter((x) => !x.del); out.all = Object.fromEntries(SECT.map((k) => [k, out[k]])); for (const k of SECT) out[k] = out[k].filter((x) => !x.off); // del = removed from the scene, off = only hidden
  const D = (out.duration = Math.max(0.3, so.duration ?? base.duration)); out.theme = so.theme || P.theme || base.theme || 'purple'; out.palette = Object.fromEntries(Object.entries(so).filter(([k]) => k.startsWith('palette.')).map(([k, v]) => [k.slice(8), v])); if (out.palette.ray1 || out.palette.ray2) out.palette.rays = [out.palette.ray1 || THEMES[out.theme].rays[0], out.palette.ray2 || THEMES[out.theme].rays[1]]; if (out.palette.ground1 || out.palette.ground2) out.palette.ground = [out.palette.ground1 || THEMES[out.theme].ground[0], out.palette.ground2 || THEMES[out.theme].ground[1]];
  const bg = { mode: 'stage', c1: '#ffd84a', c2: '#ff5f8f', angle: 0, dim: 0, zoom: 1 }, st = {}, cam = {}; for (const [k, v] of Object.entries(so)) if (k.startsWith('bg.')) bg[k.slice(3)] = v; else if (k.startsWith('st.')) st[k.slice(3)] = v; else if (k.startsWith('cam.')) cam[k.slice(4)] = v; if (bg.mode === 'green') Object.assign(bg, { mode: 'solid', c1: '#00ff00', key: true });
  const flat = bg.mode !== 'stage'; if (flat) { st.ground ??= false; st.set ??= false; out.frame = undefined; } if (st.frame === false) out.frame = undefined; if (st.rays === false || (flat && st.rays === undefined)) { out.rays = false; out.events = out.events.filter((e) => e.type !== 'rays'); } else if (st.rays === true && flat && !out.events.some((e) => e.type === 'rays')) out.rays = true;
  Object.assign(out, { bg, st, cam, out: so.out || base.out || 'cut', drift: so.drift ?? base.drift, camera: so.shot ? [{ t: 0, shot: so.shot }] : base.camera?.length ? base.camera : [{ t: 0, shot: 'hero' }] });
  for (const a of out.actors) {
    const play = a.play?.length ? a.play : [{ t: 0, clip: a.clip, from: a.from, speed: a.speed, loop: a.loop }], o = s.o['actors:' + a._k] || {}; if (o.brawler) a.brawler = o.brawler;
    a.play = play.map((q, j) => { const c = o.clip || q.clip || 'win'; return { ...q, clip: c.startsWith('file:') ? c : `${a.brawler}/${c}`, ...(j ? {} : { from: o.from ?? q.from ?? 0, speed: o.speed ?? q.speed ?? 1, loop: o.loop ?? q.loop ?? true }) }; });
    if (o.say !== undefined) { a.sayAuto = false; a.say = o.say === false ? false : [{ ...(Array.isArray(a._base.say) ? { t: a._base.say[0].t } : {}), ...o.say }]; if (Array.isArray(a._base.say) && a._base.say.length > 1 && o.say) a.say.push(...a._base.say.slice(1)); }
  }
  for (const c of out.captions) { c.t = Math.min(c.t, D - 0.05); c.end = Math.min(c.end ?? D, D); } for (const e of [...out.events, ...out.sfx]) if (e.t >= D) e.t = Math.max(0, D - 0.05);
  for (const x of [...out.texts, ...out.props, ...out.actors]) if (x.enter) x.enter = { ...x.enter, t: Math.min(x.enter.t, D - 0.05) };
  const fx = so['fx.density'] ?? 1, pw = so['fx.power'] ?? 1; if (fx !== 1 || pw !== 1) out.events = out.events.map((e) => ({ ...e, density: (e.density ?? 1) * fx, power: (e.power ?? 1) * pw })); return out;
}

export function compile(P) {
  const story = { fps: P.fps, size: P.size, seed: P.seed, scenes: P.scenes.map((s, i) => scene(s, i, P)) }; let T = 0; story.scenes.forEach((s, k) => { s.duration = Math.round(s.duration * P.fps) / P.fps; s.start = T; T += s.duration; s.in = k ? story.scenes[k - 1].out : 'cut'; }); story.duration = T; story.frames = Math.round(T * P.fps);
  const V = voicePlan(story, P.audio, durOf, envOf); for (const s of story.scenes) for (const p of s.props) if (p.type === 'wave') p.env = s.actors.find((a) => a.id === p.of)?.talk || [];
  story.voices = V.cues; story.warn = V.warn; story.cues = [...(P.audio.sfx === false ? [] : cues(story)), ...own(story), ...V.cues].sort((x, y) => x.T - y.T); story.clips = [...new Set(story.scenes.flatMap((s) => s.actors.flatMap((a) => a.play.map((p) => p.clip))))]; return story;
}
const own = (story) => story.scenes.flatMap((s) => s.sfx.filter((c) => c._own).map((c) => ({ T: s.start + c.t, name: c.name, src: c.src, title: c.title, gain: c.gain ?? -6 })));
function cues(story) {
  const out = [], put = (T, c) => out.push({ T, ...c });
  for (const s of story.scenes) {
    const A = [], a = (t, [name, gain]) => A.push({ t: Math.max(0, t), name, gain }); for (const e of s.events) if (EVENT_SFX[e.type] && !e.mute) a(e.t, EVENT_SFX[e.type]);
    for (const [o, q] of [...s.actors.map((x) => [x, 0]), ...s.props.map((x) => [x, -3]), ...s.texts.map((x) => [x, 0])]) {
      const e = o.voiced || o.mute ? null : o.enter, m = e && (o.style === 'bubble' ? ['talk', -7, 0] : ENTER_SFX[e.type]), d = { drop: 0.34, stamp: 0.16 }[e?.type]; if (m) A.push({ t: Math.max(0, e.t + (m[2] === 1 ? e.dur ?? d : m[2])), name: m[0], gain: m[1] + q });
      for (const x of o.actions || []) if (ACTION_SFX[x.type]) a(x.t, ACTION_SFX[x.type]); if (o.type === 'jackbox' && o.open) A.push({ t: 0.02, name: 'crank', gain: -9, max: Math.max(0.1, o.open - 0.1) });
    }
    if (s.out === 'zoomflash') a(s.duration - 0.24, ['swoosh', -11]); if (s.out === 'whip') a(s.duration - 0.14, ['swoosh', -9]);
    // Stacked hits on one frame turn to mud: keep the loudest of the same sound within 60 ms.
    A.sort((x, y) => y.gain - x.gain); for (const c of A) if (!out.some((o) => o.name === c.name && Math.abs(o.T - s.start - c.t) < 0.06)) put(s.start + c.t, c);
    for (const c of s.sfx) if (!c._own) put(s.start + c.t, { name: c.name, gain: c.gain ?? -6 });
  }
  return out;
}

// ---- share link: only the settings travel, never files ---------------------------------------------
const strip = (P) => { const q = structuredClone(P); delete q.id; if (q.audio.music?.src?.startsWith('file:')) q.audio.music = null; return q; };
const b64 = (u) => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export async function encode(P) { const s = new Blob([JSON.stringify(strip(P))]).stream().pipeThrough(new CompressionStream('deflate-raw')); return b64(new Uint8Array(await new Response(s).arrayBuffer())); }
export async function decode(h) { const b = Uint8Array.from(atob(h.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)); return check(JSON.parse(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text())); }
// Shared links and files come from outside: keep only what the app knows how to use.
export function check(q) {
  if (q?.v !== 1 || !Array.isArray(q.scenes)) throw new Error('STAGEKIT 프로젝트가 아닙니다'); const d = newProject(), n = (v, a, b, x) => (Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : x), okUrl = (u) => typeof u === 'string' && (/^https:\/\/media\.ffycdn\.net\/eu\/supercell\/[\w.-]+(\?[\w=&]*)?$/.test(u) || /^file:\w+$/.test(u));
  const scenes = q.scenes.filter((s) => TEMPLATES[s?.t]).slice(0, 40).map((s) => { const p = { ...DEFAULTS[s.t], ...s.p }; for (const k of ['brawler', 'left', 'right']) if (p[k] !== undefined && !BRAWLERS[p[k]]) p[k] = DEFAULTS[s.t][k]; if (p.brawlers) p.brawlers = p.brawlers.filter((b) => BRAWLERS[b]).slice(0, 6); if (p.brawlers && !p.brawlers.length) p.brawlers = DEFAULTS[s.t].brawlers; const r = { id: uid(), t: s.t, p, o: s.o && typeof s.o === 'object' ? s.o : {}, a: {} }; for (const k of SECT) if (Array.isArray(s.a?.[k])) r.a[k] = s.a[k].filter((x) => x && typeof x === 'object' && (!x.url || okUrl(x.url)) && (!x.src || okUrl(x.src))).slice(0, 60); const g = r.o.scene; if (g?.['bg.url'] && !okUrl(g['bg.url'])) delete g['bg.url']; return r; });
  if (!scenes.length) throw new Error('장면이 없습니다'); return { ...d, title: String(q.title || '').slice(0, 80) || d.title, size: Array.isArray(q.size) && q.size.length === 2 ? q.size.map((v) => Math.round(n(v, 240, 2160, 1080) / 2) * 2) : d.size, fps: [24, 30, 60].includes(q.fps) ? q.fps : 60, seed: n(q.seed, 0, 1e9, 7), look: Object.fromEntries(Object.keys(LOOK).filter((k) => Number.isFinite(q.look?.[k])).map((k) => [k, q.look[k]])), font: typeof q.font === 'string' ? q.font : '', theme: THEMES[q.theme] ? q.theme : undefined, audio: { ...d.audio, ...q.audio, music: okUrl(q.audio?.music?.src) ? q.audio.music : null }, scenes };
}
