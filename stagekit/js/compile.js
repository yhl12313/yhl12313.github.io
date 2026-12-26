// Project (template + the user's changes) -> what the renderer and the mixer play.
// Changes are stored per element, so switching brawler or rank never throws away styling.
import { TEMPLATES } from './templates.js';
import { BRAWLERS, COLORS } from './fankit.js';
import { LOOKS, TONES, autoTone, tune, textBase, captionBase, actorBase, restage, spread } from '../engine/looks.js';
import { STYLES } from '../engine/text.js';
import { prepareTemplate, voicePlan } from './voices.js';
import { EVENT_SFX, ENTER_SFX, ACTION_SFX } from './sfx.js';
import { envOf, durOf } from './audio.js';
import { THEMES } from '../engine/stage.js';
import { LOOK } from '../engine/engine.js';
import { WORLDS, WORLD_KO, TIERS, worldOf, homeOf, nearProps, tierName } from '../engine/worlds.js';

export const FIELDS = {
  tier: ['tier', 'division', 'brawler'],
  arrive: ['brawler', 'rank'], blast: ['brawler', 'rank', 'prop', 'colors'], slash: ['brawler', 'rank', 'color'], spot: ['brawler', 'rank'],
  drop: ['brawler', 'rank'], jackbox: ['brawler', 'rank', 'symbol'], freeze: ['brawler', 'rank', 'symbol'], cloud: ['brawler', 'rank', 'colors'], lightning: ['brawler', 'rank'], tease: ['brawlers', 'symbol'],
  versus: ['left', 'right'], talk: ['left', 'right', 'lines'], voicequiz: ['brawler'], stat: ['brawler', 'value', 'suffix', 'label', 'decimals'], ending: ['brawlers', 'title'],
  popup: ['brawler', 'rank', 'title'], tear: ['brawler', 'rank', 'clue'], lineup: ['brawlers', 'answer', 'title'], split: ['left', 'right', 'title'], ladder: ['brawlers', 'title'], blank: [],
};
export const TEMPLATE_INFO = {
  blank: ['빈 대지', '아무것도 없는 장면'], popup: ['팝업북', '책을 펼치면 캐릭터가 일어섬'], tear: ['찢어서 공개', '종이를 찢으면 정체가 드러남'], lineup: ['용의자 찾기', '여럿 중 한 명을 지목'], split: ['둘 중 하나', '위아래로 갈라 A, B 투표'], ladder: ['순위표', '아래 순위부터 한 줄씩 채움'],
  arrive: ['캐릭터 맞춤 등장', '세계관에 맞는 등장을 자동으로'], blast: ['폭발', '심지가 타다 펑, 튀어나옴'], slash: ['검격', '칼날이 가르며 공개'], spot: ['조명', '암전 뒤 무대 조명'],
  drop: ['낙하 등장', '하늘에서 떨어져 착지'], jackbox: ['깜짝 상자', '상자에서 튀어나옴'], freeze: ['얼음', '맵이 얼고 걸어 들어옴'], cloud: ['구름', '연기가 걷히며 등장'], lightning: ['번개', '암전 뒤 번개로 공개'], tease: ['실루엣 예고', '그림자 여럿과 물음표'],
  tier: ['경쟁전 티어', '배지와 티어별 무대'],
  versus: ['대결', '두 브롤러 맞대결'], talk: ['대화', '말풍선으로 주고받기'], voicequiz: ['목소리 퀴즈', '음성 듣고 맞히기'], stat: ['수치 카드', '승률, 픽률 카운트'], ending: ['엔딩', '여럿이 모여 마무리'],
};
export const DEFAULTS = { blank: {}, popup: { brawler: 'shelly', rank: 3, title: '다음 순위는?' }, tear: { brawler: 'leon', rank: 1, clue: '?' }, lineup: { brawlers: ['colt', 'emz', 'elprimo', 'leon'], answer: 2, title: '범인은 누구?' }, split: { left: 'shelly', right: 'colt', title: '댓글로 골라 줘' }, ladder: { brawlers: ['leon', 'shelly', 'emz', 'colt', 'elprimo'], title: '오늘의 순위' }, arrive: { brawler: 'dynamike', rank: 1 }, tier: { tier: 'bronze', division: 1, brawler: 'shelly' }, blast: { brawler: 'dynamike', rank: 1 }, slash: { brawler: 'kenji', rank: 1 }, spot: { brawler: 'melodie', rank: 1 }, drop: { brawler: 'shelly', rank: 1 }, jackbox: { brawler: 'chester', rank: 3, symbol: '?' }, freeze: { brawler: 'lou', rank: 2 }, cloud: { brawler: 'emz', rank: 1 }, lightning: { brawler: 'leon', rank: 1 }, tease: { brawlers: ['shelly', 'colt', 'leon'], symbol: '?' }, versus: { left: 'elprimo', right: 'shelly' }, talk: { left: 'elprimo', right: 'shelly', lines: [{ who: 'left', text: '보석은 내 거야!' }, { who: 'right', text: '과연 그럴까?' }] }, voicequiz: { brawler: 'emz' }, stat: { brawler: 'leon', value: 62, suffix: '%', label: '승률', decimals: 0 }, ending: { brawlers: ['shelly', 'elprimo', 'leon'], title: '당신의 1위는?' } };
export const uid = () => Math.random().toString(36).slice(2, 8);
export const newScene = (t, p) => ({ id: uid(), t, p: structuredClone({ ...DEFAULTS[t], ...p }), o: {}, a: {} });
// A new project is an empty artboard. The style only shows once something is put on it.
export const newProject = () => ({ v: 1, id: uid(), title: '새 영상', style: 'map', world: 'auto', size: [1080, 1920], fps: 60, seed: 7, look: {}, font: '', audio: { voice: true, sfx: true, voiceGain: 0, sfxGain: 0, bounce: 1, music: null }, scenes: [newScene('blank')] });
export const isEmpty = (P) => P.scenes.every((s) => s.t === 'blank' && !Object.keys(s.o).length && !Object.values(s.a).some((l) => l.length));
export { THEMES, LOOK, LOOKS, TONES, WORLD_KO };
// From this shape on, scenes are laid out side by side instead of one above the other.
export const isWide = (P) => P.size[0] / P.size[1] > 1.25;

export const getPath = (o, p) => p.split('.').reduce((a, k) => a?.[k], o);
export function setPath(o, p, v) { const K = p.split('.'), l = K.pop(); let a = o; for (const k of K) { if (a[k] === undefined || a[k] === null || typeof a[k] !== 'object') a[k] = {}; else a[k] = Array.isArray(a[k]) ? [...a[k]] : { ...a[k] }; a = a[k]; } if (v === undefined) delete a[l]; else a[l] = v; return o; }
const patch = (x, o) => { const y = { ...x }; for (const [p, v] of Object.entries(o || {})) setPath(y, p, v); return y; };
const SECT = ['actors', 'props', 'events', 'texts', 'captions', 'sfx'];
// ---- worlds ------------------------------------------------------------------------------------------------
// Quiz scenes would give the answer away, and these layouts cover the stage with their own sheets.
const SECRET = ['tease', 'lineup', 'voicequiz'], COVERED = ['popup', 'lineup', 'split', 'ladder'], ONE = ['arrive', 'tier', 'blast', 'slash', 'spot', 'drop', 'jackbox', 'freeze', 'cloud', 'lightning', 'stat', 'tear'], HIT = { cloud: 1.2, freeze: 1.52, tear: 1.35, stat: 1.3 }, SWAP = ['debris', 'gems', 'confetti', 'bells', 'embers', 'stars', 'scraps'];
const shade = (c, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
export function worldKey(s, P, first) { const v = s.o.scene?.world ?? (s.t === 'tier' ? s.p.tier : P.world) ?? 'off'; return WORLDS[v] ? v : v === 'auto' && !SECRET.includes(s.t) ? homeOf(first) || null : null; }
function furnish(out, W, W2, t, look) {
  const wide = out.wide, x = out.actors[0]?.at[0] ?? 0, group = !ONE.includes(t) && out.actors.length > 1, add = (k, e) => out[k].push({ ...e, _world: true, _base: e }), paper = look === 'paper';
  if (!COVERED.includes(t)) { for (const p of nearProps(W, W2, { wide, group, paper, x })) add('props', p); const [kind, colors] = W.air; add('events', { type: 'air', kind, colors, t: 0, wide, _k: 'w-air' }); }
  // The scene's own bursts turn into this world's: rocks and dynamite sticks here, bats there.
  const E = out.events.filter((e) => SWAP.includes(e.type) && !e._own && !e._world), put = (e, [type, colors]) => { delete e.colors; Object.assign(e, { type }, colors ? { colors } : {}, paper ? { density: (e.density ?? 1) * 0.65 } : {}); };
  if (ONE.includes(t)) { W.burst.forEach((b, i) => { if (E[i]) return put(E[i], b); const at = E[0]?.at || [x, 0.5, 0.1], e = { t: E[0]?.t ?? HIT[out.as || t] ?? 1, at, _k: 'w-burst' + i }; put(e, b); add('events', e); }); E.slice(W.burst.length).forEach((e) => { e.del = true; }); if (paper && ['blast'].includes(out.as || t)) for (const e of out.events) if (e.type === 'burst') e.scale = 1; }
  else if (t === 'versus') [[W, 0, 0.35], [W2 || W, 1, 0.6]].forEach(([w, i, at]) => { const a = out.actors[i], e = { t: at, at: [a?.at[0] ?? 0, 0.4, 0.1], density: 0.6, _k: 'w-burst' + i }; put(e, w.burst[0]); add('events', e); });
  if (look === 'map') for (const x of out.texts) if (['number', 'big', 'vs', 'stat'].includes(x.style) || t === 'tier') { x.color ??= W.fill[0]; x.color2 ??= W.fill[1]; x.depth ??= shade(W.T.rays[0], 0.62); }
}
// Where the tier badge and its name go in each look and shape.
function badge(out, look, wide) { const b = out.props.find((q) => q.type === 'image'), n = out.texts[0], paper = look === 'paper'; if (!b) return; if (wide) { Object.assign(b, { at: [-2.2, paper ? 1.15 : 1.75, -0.9], height: paper ? 2.3 : 2.05 }); Object.assign(n, { at: [-2, paper ? 0.45 : 0.85, 0.9], size: 0.85, max: 2.5 }); } else if (paper) { out.actors[0].at = [0.42, 0, 0]; Object.assign(b, { at: [-0.8, 1.25, -0.62], height: 1.6 }); } }
const nameKey = (sect, x) => (sect === 'actors' ? x.id : sect === 'texts' ? x.style : x.type || 'x');

function scene(s, i, P) {
  const p = structuredClone(s.p); prepareTemplate(s.t, p, P.seed, i); const wide = isWide(P), base = TEMPLATES[s.t].make(p, wide), so = s.o.scene || {}, out = { ...base, id: s.id, _t: s.t, wide };
  for (const k of SECT) { const n = {}; out[k] = (base[k] || []).map((x) => { const b = nameKey(k, x), key = k === 'actors' ? b : b + (n[b] = (n[b] ?? -1) + 1); return { ...x, _k: key, _base: x }; }).concat((s.a[k] || []).map((x) => ({ ...x, _k: x.id, _own: true }))); }
  const nm = (k) => BRAWLERS[p[k]]?.ko || ''; out.texts = out.texts.map((t) => ({ ...t, text: t.text === '@name' ? nm('brawler') : t.text === '@left' ? nm('left') : t.text === '@right' ? nm('right') : t.text === '@answer' ? BRAWLERS[p.brawlers?.[(p.answer || 1) - 1]]?.ko || '' : /^@b\d$/.test(t.text) ? BRAWLERS[p.brawlers?.[+t.text[2]]]?.ko || '' : t.text }));
  // Look and colours: scene choice, then project choice, then what suits the first character.
  const look = LOOKS[so.look] ? so.look : LOOKS[P.style] ? P.style : 'map', first = p.brawler || p.brawlers?.[s.t === 'lineup' ? (p.answer || 1) - 1 : 0] || p.left || s.a.actors?.[0]?.brawler, want = so.tone || P.tone || 'auto', tone = TONES[want] ? want : base.theme === 'dark' ? 'ink' : autoTone(COLORS[first]), wk = worldKey(s, P, first), W = wk && worldOf(wk, first), Q = structuredClone(W && want === 'auto' ? W.pal : TONES[tone]), onStage = (so['bg.mode'] || (base.bg ? 'solid' : 'stage')) === 'stage'; for (const [k, v] of Object.entries(so)) if (k.startsWith('pal.')) { const n = k.slice(4); if (/^l\d$/.test(n)) Q.l[+n[1]] = v; else Q[n] = v; }
  Object.assign(out, { look, tone, toneAuto: want === 'auto', pal: Q, step: look === 'paper' && P.step !== false ? LOOKS.paper.step : 0 }); const as = out.as || s.t; if (look !== 'map') restage(out, as); if (wide) spread(out, as, look); if (s.t === 'tier') badge(out, look, wide); const staged = onStage && so['st.set'] !== false; if (W && staged) { const second = ['versus', 'talk', 'split'].includes(s.t) ? p.right : null, k2 = second && (so.world2 || (!WORLDS[so.world] && homeOf(second))), W2 = k2 && k2 !== wk && WORLDS[k2] ? worldOf(k2, second) : null; if (!COVERED.includes(s.t)) Object.assign(out, { world: wk, worldFor: first, ...(W2 && s.t === 'versus' ? { world2: k2, world2For: second } : {}) }); furnish(out, W, W2, s.t, look); } out.worldKey = wk; if (W) out.frame = undefined; out.capY = wide ? 0.86 : 0.79;
  for (const k of SECT) out[k] = out[k].map((x) => (x._own ? x : patch(x, s.o[`${k}:${x._k}`])));
  if (look !== 'map') { out.texts = out.texts.map((x) => ({ ...x, base: tune(textBase(look, x.style || 'title', Q, base.bg && !so['bg.mode'] && !so['bg.c1']), x, Q) })); out.captions = out.captions.map((x) => ({ ...x, base: captionBase(look, Q) })); out.actors = out.actors.map((x) => ({ ...x, base: { ...actorBase(look, Q), ...(onStage ? {} : { stand: undefined }) } })); out.events = out.events.map((e) => (e.type === 'scraps' && !e.colors ? { ...e, colors: [Q.pop, Q.l[0], Q.paper, Q.l[2]] } : e)); } if (wide) out.texts = out.texts.map((x) => (x._own && x.max === undefined && x.style !== 'bubble' ? { ...x, max: +((x.base || STYLES[x.style || 'title']).max * 2.2).toFixed(2) } : x)); out.gone = SECT.reduce((n, k) => n + out[k].filter((x) => x.del).length, 0); for (const k of SECT) out[k] = out[k].filter((x) => !x.del); out.all = Object.fromEntries(SECT.map((k) => [k, out[k]])); for (const k of SECT) out[k] = out[k].filter((x) => !x.off); // del = removed from the scene, off = only hidden
  // Captions share the lower third with name plates: a plate steps aside unless the user placed it.
  { const caps = out.captions.filter((c) => c.y === undefined && (c.pos || 'bottom') === 'bottom'), alone = s.t !== 'tier' && !out.texts.some((x) => ['number', 'vs', 'title', 'big'].includes(x.style)) && !wide;
    if (caps.length) out.texts = out.texts.map((x) => { const at = x.at ?? x.base?.at ?? STYLES.name.at; if (x.style !== 'name' || x._own || s.o[`texts:${x._k}`]?.at || at[1] > 1 || !caps.some((c) => (c.end ?? 99) > (x.enter?.t ?? 0))) return x; return { ...x, at: alone ? [0, 3.5, 0.2] : [at[0], at[1] + 0.36, at[2]] }; }); }
  const D = (out.duration = Math.max(0.3, so.duration ?? base.duration)); out.theme = so.theme || P.theme || base.theme || 'purple'; out.palette = { ...(W ? W.T : {}), ...Object.fromEntries(Object.entries(so).filter(([k]) => k.startsWith('palette.')).map(([k, v]) => [k.slice(8), v])) }; if (out.palette.ray1 || out.palette.ray2) out.palette.rays = [out.palette.ray1 || (W?.T || THEMES[out.theme]).rays[0], out.palette.ray2 || (W?.T || THEMES[out.theme]).rays[1]]; if (out.palette.ground1 || out.palette.ground2) out.palette.ground = [out.palette.ground1 || (W?.T || THEMES[out.theme]).ground[0], out.palette.ground2 || (W?.T || THEMES[out.theme]).ground[1]];
  const bg = { mode: base.bg || 'stage', c1: base.bg ? '#ffffff' : '#ffd84a', c2: '#ff5f8f', angle: 0, dim: 0, zoom: 1 }, st = { ...(W && out.world ? { grass: W.grass ?? 1 } : {}), ...(base.st || {}) }, cam = {}; for (const [k, v] of Object.entries(so)) if (k.startsWith('bg.')) bg[k.slice(3)] = v; else if (k.startsWith('st.')) st[k.slice(3)] = v; else if (k.startsWith('cam.')) cam[k.slice(4)] = v; if (bg.mode === 'green') Object.assign(bg, { mode: 'solid', c1: '#00ff00', key: true });
  const flat = bg.mode !== 'stage'; if (flat) { st.ground ??= false; st.set ??= false; out.frame = undefined; } if (st.frame === false) out.frame = undefined; if (st.rays === false || (flat && st.rays === undefined)) { out.rays = false; out.events = out.events.filter((e) => e.type !== 'rays'); } else if (st.rays === true && flat && !out.events.some((e) => e.type === 'rays')) out.rays = true;
  Object.assign(out, { bg, st, cam, out: so.out || out.out || 'cut', drift: so.drift ?? out.drift, camera: so.shot ? [{ t: 0, shot: so.shot }] : out.camera?.length ? out.camera : [{ t: 0, shot: 'hero' }], cover: Q.pop, post: { ...LOOKS[look].post, ...(flat && (look !== 'map' || base.bg) ? { vignette: 0, bloom: 0, grain: 0 } : {}) } });
  for (const a of out.actors) {
    const play = a.play?.length ? a.play : [{ t: 0, clip: a.clip, from: a.from, speed: a.speed, loop: a.loop }], o = s.o['actors:' + a._k] || {}; if (o.brawler) a.brawler = o.brawler;
    a.play = play.map((q, j) => { const c = o.clip || q.clip || 'win'; return { ...q, clip: c.startsWith('file:') ? c : `${a.brawler}/${c}`, ...(j ? {} : { from: o.from ?? q.from ?? 0, speed: o.speed ?? q.speed ?? 1, loop: o.loop ?? q.loop ?? true }) }; });
    if (o.say !== undefined) { a.sayAuto = false; a.say = o.say === false ? false : [{ ...(Array.isArray(a._base.say) ? { t: a._base.say[0].t } : {}), ...o.say }]; if (Array.isArray(a._base.say) && a._base.say.length > 1 && o.say) a.say.push(...a._base.say.slice(1)); }
  }
  for (const c of out.captions) { c.y ??= out.capY; c.t = Math.min(c.t, D - 0.05); c.end = Math.min(c.end ?? D, D); } for (const e of [...out.events, ...out.sfx]) if (e.t >= D) e.t = Math.max(0, D - 0.05);
  for (const x of [...out.texts, ...out.props, ...out.actors]) if (x.enter) x.enter = { ...x.enter, t: Math.min(x.enter.t, D - 0.05) };
  const fx = so['fx.density'] ?? 1, pw = so['fx.power'] ?? 1; if (fx !== 1 || pw !== 1) out.events = out.events.map((e) => ({ ...e, density: (e.density ?? 1) * fx, power: (e.power ?? 1) * pw })); return out;
}

export function compile(P) {
  const story = { fps: P.fps, size: P.size, seed: P.seed, scenes: P.scenes.map((s, i) => scene(s, i, P)) }; let T = 0; story.scenes.forEach((s, k) => { s.duration = Math.round(s.duration * P.fps) / P.fps; s.start = T; T += s.duration; s.in = k ? story.scenes[k - 1].out : 'cut'; s.inCover = k ? story.scenes[k - 1].cover : undefined; }); story.duration = T; story.frames = Math.round(T * P.fps);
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
    if (s.out === 'zoomflash') a(s.duration - 0.24, ['swoosh', -11]); if (s.out === 'whip' || s.out === 'wipe') a(s.duration - 0.18, ['swoosh', -9]); if (s.out === 'sheet') a(s.duration - 0.18, ['paper', -6]);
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
// Work saved with templates that no longer exist opens in the closest one left, with its words kept as captions.
const GONE = { hint: 'drop', rankcard: 'drop', fact: 'drop', bigtitle: 'blank' };
function retired(s) {
  const look = s?.o?.scene?.look; if (look && !LOOKS[look]) { const { look: _, ...rest } = s.o.scene; s = { ...s, o: { ...s.o, scene: rest } }; } if (!GONE[s?.t]) return s;
  const p = s.p || {}, a = { ...(s.a || {}) }, o = { scene: { ...(s.o?.scene || {}) } }; let t = 0;
  if (s.t === 'bigtitle') { o.scene['bg.mode'] ??= 'stage'; o.scene.duration ??= 1.7; a.texts = [{ id: uid(), style: 'title', text: String(p.title || ' '), t: 0 }, { id: uid(), style: 'big', text: String(p.value || ' '), t: 0 }, ...(a.texts || [])]; return { ...s, t: 'blank', p: {}, o, a }; }
  const L = String(p.script || '').split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 40).map((x) => { const text = x.replace(/\{이름\}/g, BRAWLERS[p.brawler]?.ko || '').replace(/\{순위\}/g, p.rank ?? ''), d = Math.max(0.5, (0.24 + text.length * 0.092) / (p.pace || 1)), c = { id: uid(), text, t: +t.toFixed(2), end: +(t + d).toFixed(2) }; t += d; return c; });
  a.captions = [...L, ...(a.captions || [])]; o.scene.duration ??= Math.max(1.5, +(t + 0.3).toFixed(2)); o['texts:name0'] = { off: true }; if (s.t === 'hint') o['actors:main'] = { silhouette: true, say: false };
  return { ...s, t: 'drop', p: { brawler: p.brawler, rank: s.t === 'rankcard' ? p.rank : undefined }, o, a };
}
// Shared links and files come from outside: keep only what the app knows how to use.
export function check(q) {
  if (q?.v !== 1 || !Array.isArray(q.scenes)) throw new Error('STAGEKIT 프로젝트가 아닙니다'); const d = newProject(), n = (v, a, b, x) => (Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : x), okUrl = (u) => typeof u === 'string' && (/^https:\/\/media\.ffycdn\.net\/eu\/supercell\/[\w.-]+(\?[\w=&]*)?$/.test(u) || /^file:\w+$/.test(u));
  const scenes = q.scenes.map(retired).filter((s) => TEMPLATES[s?.t]).slice(0, 40).map((s) => { const p = { ...DEFAULTS[s.t], ...s.p }; if (s.p && s.p.rank == null) delete p.rank; if (s.t === 'tier') { if (!TIERS[p.tier]) p.tier = 'bronze'; if (![1, 2, 3].includes(p.division)) delete p.division; } for (const k of ['brawler', 'left', 'right']) if (p[k] !== undefined && !BRAWLERS[p[k]]) p[k] = DEFAULTS[s.t][k]; if (p.brawlers) p.brawlers = p.brawlers.filter((b) => BRAWLERS[b]).slice(0, 6); if (p.brawlers && !p.brawlers.length) p.brawlers = DEFAULTS[s.t].brawlers; const r = { id: uid(), t: s.t, p, o: s.o && typeof s.o === 'object' ? s.o : {}, a: {} }; for (const k of SECT) if (Array.isArray(s.a?.[k])) r.a[k] = s.a[k].filter((x) => x && typeof x === 'object' && (!x.url || okUrl(x.url)) && (!x.src || okUrl(x.src))).slice(0, 60); const g = r.o.scene; if (g?.['bg.url'] && !okUrl(g['bg.url'])) delete g['bg.url']; return r; });
  if (!scenes.length) throw new Error('장면이 없습니다'); return { ...d, title: String(q.title || '').slice(0, 80) || d.title, size: Array.isArray(q.size) && q.size.length === 2 ? q.size.map((v) => Math.round(n(v, 240, 2160, 1080) / 2) * 2) : d.size, fps: [24, 30, 60].includes(q.fps) ? q.fps : 60, seed: n(q.seed, 0, 1e9, 7), look: Object.fromEntries(Object.keys(LOOK).filter((k) => Number.isFinite(q.look?.[k])).map((k) => [k, q.look[k]])), font: typeof q.font === 'string' ? q.font : '', theme: THEMES[q.theme] ? q.theme : undefined, world: q.world === 'auto' || WORLDS[q.world] ? q.world : undefined, style: LOOKS[q.style] ? q.style : q.style === 'poster' ? 'paper' : 'map', tone: TONES[q.tone] ? q.tone : undefined, step: q.step === false ? false : undefined, audio: { ...d.audio, ...q.audio, music: okUrl(q.audio?.music?.src) ? q.audio.music : null }, scenes };
}
// What a scene is called in the timeline and the inspector: a tier scene says which tier it is.
export const sceneName = (s) => (s.t === 'tier' ? tierName(s.p.tier, s.p.division) : TEMPLATE_INFO[s.t][0]);
