// Project (template + the user's changes) -> what the renderer and the mixer play.
// Changes are stored per element, so switching brawler or rank never throws away styling.
import { TEMPLATES } from './templates.js';
import { BRAWLERS, COLORS } from './fankit.js';
import { LOOKS, TONES, autoTone, tune, textBase, captionBase, actorBase, restage, spread } from '../engine/looks.js';
import { STYLES } from '../engine/text.js';
import { prepareTemplate, voicePlan } from './voices.js';
import { EVENT_SFX, FALL_SFX, ALONE_SFX, noteName } from './sfx.js';
import { madeOf } from './recipes.js';
import { landings } from '../engine/fx.js';
import { E } from '../engine/util.js';
import { enterDur, bounces, steps, byLetter, letterGap, CLASH, BLITZ } from '../engine/motion.js';
import { envOf, durOf } from './audio.js';
import { THEMES } from '../engine/stage.js';
import { LOOK } from '../engine/engine.js';
import { WORLDS, WORLD_KO, TIERS, worldOf, homeOf, nearProps, tierName } from '../engine/worlds.js';

export const FIELDS = {
  tier: ['tier', 'division', 'brawler'],
  arrive: ['brawler', 'rank'], blast: ['brawler', 'rank', 'prop', 'colors'], slash: ['brawler', 'rank', 'color'], spot: ['brawler', 'rank'],
  drop: ['brawler', 'rank'], jackbox: ['brawler', 'rank', 'symbol'], freeze: ['brawler', 'rank'], cloud: ['brawler', 'rank', 'colors'], lightning: ['brawler', 'rank'], tease: ['brawlers', 'symbol'],
  versus: ['left', 'right'], talk: ['left', 'right', 'lines'], voicequiz: ['brawler'], stat: ['brawler', 'value', 'suffix', 'label', 'decimals'], ending: ['brawlers', 'title'],
  popup: ['brawler', 'rank', 'title'], tear: ['brawler', 'rank', 'clue'], lineup: ['brawlers', 'answer', 'title'], split: ['left', 'right', 'title'], ladder: ['brawlers', 'title'], blank: [],
};
export const TEMPLATE_INFO = {
  blank: ['빈 대지', '아무것도 없는 장면'], popup: ['팝업북', '책을 펼치면 캐릭터가 일어섬'], tear: ['찢어서 공개', '종이를 찢으면 정체가 드러남'], lineup: ['용의자 찾기', '여럿 중 한 명을 지목'], split: ['둘 중 하나', '위아래로 갈라 A, B 투표'], ladder: ['순위표', '아래 순위부터 한 줄씩 채움'],
  arrive: ['캐릭터 맞춤 등장', '세계관에 맞는 등장을 자동으로'], blast: ['폭발', '점점 부풀다 펑, 공중제비로 착지'], slash: ['질주', '화면을 두 번 가르고 급정거'], spot: ['조명', '조명이 훑다가 찾아냄'],
  drop: ['낙하 등장', '그림자가 커지고 쿵 착지'], jackbox: ['용수철 상자', '태엽을 감다 용수철로 솟구침'], freeze: ['얼음', '얼음째 미끄러져 와 깨고 나옴'], cloud: ['회오리', '연기가 휘감다 흩어지며 등장'], lightning: ['번개', '떠올랐다가 벼락과 함께 착지'], tease: ['실루엣 예고', '물음표가 머리 위를 뛰어다님'],
  tier: ['경쟁전 티어', '공식 티어 애니메이션이 주인공'],
  versus: ['대결', '달려와 부딪치고 튕겨 나감'], talk: ['대화', '말풍선으로 주고받기'], voicequiz: ['목소리 퀴즈', '음성 듣고 맞히기'], stat: ['수치 카드', '승률, 픽률 카운트'], ending: ['엔딩', '여럿이 모여 마무리'],
};
export const DEFAULTS = { blank: {}, popup: { brawler: 'shelly', rank: 3, title: '다음 순위는?' }, tear: { brawler: 'leon', rank: 1, clue: '?' }, lineup: { brawlers: ['colt', 'emz', 'elprimo', 'leon'], answer: 2, title: '범인은 누구?' }, split: { left: 'shelly', right: 'colt', title: '댓글로 골라 줘' }, ladder: { brawlers: ['leon', 'shelly', 'emz', 'colt', 'elprimo'], title: '오늘의 순위' }, arrive: { brawler: 'dynamike', rank: 1 }, tier: { tier: 'bronze', division: 1 }, blast: { brawler: 'dynamike', rank: 1 }, slash: { brawler: 'kenji', rank: 1 }, spot: { brawler: 'melodie', rank: 1 }, drop: { brawler: 'shelly', rank: 1 }, jackbox: { brawler: 'chester', rank: 3, symbol: '?' }, freeze: { brawler: 'lou', rank: 2 }, cloud: { brawler: 'emz', rank: 1 }, lightning: { brawler: 'leon', rank: 1 }, tease: { brawlers: ['shelly', 'colt', 'leon'], symbol: '?' }, versus: { left: 'elprimo', right: 'shelly' }, talk: { left: 'elprimo', right: 'shelly', lines: [{ who: 'left', text: '보석은 내 거야!' }, { who: 'right', text: '과연 그럴까?' }] }, voicequiz: { brawler: 'emz' }, stat: { brawler: 'leon', value: 62, suffix: '%', label: '승률', decimals: 0 }, ending: { brawlers: ['shelly', 'elprimo', 'leon'], title: '당신의 1위는?' } };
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
const SECRET = ['tease', 'lineup', 'voicequiz'], COVERED = ['popup', 'lineup', 'split', 'ladder'], ONE = ['arrive', 'tier', 'blast', 'slash', 'spot', 'drop', 'jackbox', 'freeze', 'cloud', 'lightning', 'stat', 'tear'], HIT = { cloud: 1.45, freeze: 1.75, tear: 1.35, stat: 1.95 }, SWAP = ['debris', 'gems', 'confetti', 'bells', 'embers', 'stars', 'scraps'];
const shade = (c, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
export function worldKey(s, P, first) { const v = s.o.scene?.world ?? (s.t === 'tier' ? s.p.tier : P.world) ?? 'off'; return WORLDS[v] ? v : v === 'auto' && !SECRET.includes(s.t) ? homeOf(first) || null : null; }
function furnish(out, W, W2, t, look) {
  const wide = out.wide, x = out.actors[0]?.at[0] ?? 0, group = !ONE.includes(t) && out.actors.length > 1, add = (k, e) => out[k].push({ ...e, _world: true, _base: e }), paper = look === 'paper';
  if (!COVERED.includes(t)) { for (const p of nearProps(W, W2, { wide, group, paper, x })) add('props', p); const [kind, colors] = W.air; add('events', { type: 'air', kind, colors, t: 0, wide, _k: 'w-air' }); }
  // The scene's own bursts turn into this world's: rocks and dynamite sticks here, bats there.
  const E = out.events.filter((e) => SWAP.includes(e.type) && !e._own && !e._world), put = (e, [type, colors]) => { delete e.colors; Object.assign(e, { type }, colors ? { colors } : {}, paper ? { density: (e.density ?? 1) * 0.65 } : {}); };
  if (ONE.includes(t)) { W.burst.forEach((b, i) => { if (E[i]) return put(E[i], b); const at = E[0]?.at || [x, 0.5, 0.1], e = { t: E[0]?.t ?? HIT[out.as || t] ?? 1, at, _k: 'w-burst' + i }; put(e, b); add('events', e); }); E.slice(W.burst.length).forEach((e) => { e.del = true; }); if (paper && ['blast'].includes(out.as || t)) for (const e of out.events) if (e.type === 'burst') e.scale = 1; }
  else if (t === 'versus') [[W, 0, 0.53], [W2 || W, 1, 0.53]].forEach(([w, i, at]) => { const a = out.actors[i], e = { t: at, at: [a?.at[0] ?? 0, 0.4, 0.1], density: 0.6, _k: 'w-burst' + i }; put(e, w.burst[0]); add('events', e); });
  if (look === 'map') for (const x of out.texts) if (['number', 'big', 'vs', 'stat'].includes(x.style) || t === 'tier') { x.color ??= W.fill[0]; x.color2 ??= W.fill[1]; x.depth ??= shade(W.T.rays[0], 0.62); }
}
// The official badge brings its own black outline; paper adds its white cut edge. Its name stays under it in every look.
function badge(out, look, wide) { const a = out.actors[0], n = out.texts[0]; if (look === 'map') a.outline = 0; if (wide) { a.height = 2.95; a.at = [0, 1, 0.2]; Object.assign(n, { at: [0, 0.42, 0.95], size: 0.8, max: 4 }); } }
const nameKey = (sect, x) => (sect === 'actors' ? x.id : sect === 'texts' ? x.style : x.type || 'x');

function scene(s, i, P) {
  const p = structuredClone(s.p); prepareTemplate(s.t, p, P.seed, i); const wide = isWide(P), base = TEMPLATES[s.t].make(p, wide), so = s.o.scene || {}, out = { ...base, id: s.id, _t: s.t, wide };
  for (const k of SECT) { const n = {}; out[k] = (base[k] || []).map((x) => { const b = nameKey(k, x), key = k === 'actors' ? b : b + (n[b] = (n[b] ?? -1) + 1); return { ...x, _k: key, _base: x }; }).concat((s.a[k] || []).map((x) => ({ ...x, _k: x.id, _own: true }))); }
  const nm = (k) => BRAWLERS[p[k]]?.ko || ''; out.texts = out.texts.map((t) => ({ ...t, text: t.text === '@name' ? nm('brawler') : t.text === '@left' ? nm('left') : t.text === '@right' ? nm('right') : t.text === '@answer' ? BRAWLERS[p.brawlers?.[(p.answer || 1) - 1]]?.ko || '' : /^@b\d$/.test(t.text) ? BRAWLERS[p.brawlers?.[+t.text[2]]]?.ko || '' : t.text }));
  // Look and colours: scene choice, then project choice, then what suits the first character.
  const look = LOOKS[so.look] ? so.look : LOOKS[P.style] ? P.style : 'map', first = p.brawler || p.brawlers?.[s.t === 'lineup' ? (p.answer || 1) - 1 : 0] || p.left || s.a.actors?.[0]?.brawler, want = so.tone || P.tone || 'auto', tone = TONES[want] ? want : base.theme === 'dark' ? 'ink' : autoTone(COLORS[first]), wk = worldKey(s, P, first), W = wk && worldOf(wk, first), Q = structuredClone(W && want === 'auto' ? W.pal : TONES[tone]), onStage = (so['bg.mode'] || (base.bg ? 'solid' : 'stage')) === 'stage'; for (const [k, v] of Object.entries(so)) if (k.startsWith('pal.')) { const n = k.slice(4); if (/^l\d$/.test(n)) Q.l[+n[1]] = v; else Q[n] = v; }
  Object.assign(out, { look, tone, toneAuto: want === 'auto', pal: Q, step: look === 'paper' && P.step !== false ? LOOKS.paper.step : 0 }); const as = out.as || s.t; if (s.t === 'tier') badge(out, look, wide); else { if (look !== 'map') restage(out, as); if (wide) spread(out, as, look); } const staged = onStage && so['st.set'] !== false; if (W && staged) { const second = ['versus', 'talk', 'split'].includes(s.t) ? p.right : null, k2 = second && (so.world2 || (!WORLDS[so.world] && homeOf(second))), W2 = k2 && k2 !== wk && WORLDS[k2] ? worldOf(k2, second) : null; if (!COVERED.includes(s.t)) Object.assign(out, { world: wk, worldFor: first, ...(W2 && s.t === 'versus' ? { world2: k2, world2For: second } : {}) }); furnish(out, W, W2, s.t, look); } out.worldKey = wk; if (W) out.frame = undefined; out.capY = wide ? 0.86 : 0.79;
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
    a.weight ??= HEAVY.includes(a.brawler) ? 1.25 : LIGHT.includes(a.brawler) ? 0.85 : 1; const play = a.play?.length ? a.play : [{ t: 0, clip: a.clip, from: a.from, speed: a.speed, loop: a.loop }], o = s.o['actors:' + a._k] || {}; if (o.brawler) a.brawler = o.brawler;
    a.play = play.map((q, j) => { const c = o.clip || q.clip || 'win'; return { ...q, clip: /^(file|rank):/.test(c) ? c : `${a.brawler}/${c}`, ...(j ? {} : { from: o.from ?? q.from ?? 0, speed: o.speed ?? q.speed ?? 1, loop: o.loop ?? q.loop ?? true }) }; });
    if (o.say !== undefined) { a.sayAuto = false; a.say = o.say === false ? false : [{ ...(Array.isArray(a._base.say) ? { t: a._base.say[0].t } : {}), ...o.say }]; if (Array.isArray(a._base.say) && a._base.say.length > 1 && o.say) a.say.push(...a._base.say.slice(1)); }
  }
  for (const c of out.captions) { c.y ??= out.capY; c.t = Math.min(c.t, D - 0.05); c.end = Math.min(c.end ?? D, D); } for (const e of [...out.events, ...out.sfx]) if (e.t >= D) e.t = Math.max(0, D - 0.05);
  for (const x of [...out.texts, ...out.props, ...out.actors]) if (x.enter) x.enter = { ...x.enter, t: Math.min(x.enter.t, D - 0.05) };
  ripple(out); const fx = so['fx.density'] ?? 1, pw = so['fx.power'] ?? 1; if (fx !== 1 || pw !== 1) out.events = out.events.map((e) => ({ ...e, density: (e.density ?? 1) * fx, power: (e.power ?? 1) * pw })); return out;
}

export function compile(P) {
  const story = { fps: P.fps, size: P.size, seed: P.seed, scenes: P.scenes.map((s, i) => scene(s, i, P)) }; let T = 0; story.scenes.forEach((s, k) => { s.duration = Math.round(s.duration * P.fps) / P.fps; s.start = T; T += s.duration; s.in = k ? story.scenes[k - 1].out : 'cut'; s.inCover = k ? story.scenes[k - 1].cover : undefined; }); story.duration = T; story.frames = Math.round(T * P.fps);
  const V = voicePlan(story, P.audio, durOf, envOf); for (const s of story.scenes) for (const p of s.props) if (p.type === 'wave') p.env = s.actors.find((a) => a.id === p.of)?.talk || [];
  story.voices = V.cues; story.warn = V.warn; story.cues = [...(P.audio.sfx === false ? [] : cues(story, P.audio.kit === 'basic')), ...own(story), ...V.cues].sort((x, y) => x.T - y.T); story.clips = [...new Set(story.scenes.flatMap((s) => s.actors.flatMap((a) => a.play.map((p) => p.clip))))]; return story;
}
const own = (story) => story.scenes.flatMap((s) => s.sfx.filter((c) => c._own).map((c) => ({ T: s.start + c.t, name: c.name, src: c.src, title: c.title, gain: c.gain ?? -6 })));
// ---- movement -> sound ----------------------------------------------------------------------------------
// An entrance is heard in phases: the gathering, the journey, the contact, every smaller bounce after it.
function heard(o, q, world, put) {
  const e = o.enter, d = enterDur(e), w = o.weight ?? 1, t0 = e.t, num = o.style === 'number' || o.style === 'big', p = (dt, name, gain, max) => put(Math.max(0, t0 + dt), name, gain + q, max), foot = w > 1.15 ? 'thud' : 'land', settle = (g) => bounces(e, w).forEach((b, i) => p(d + b.t, 'tap', g - i * 4));
  if (o.style === 'bubble') return p(0, 'talk', -8);
  if (o.style && byLetter(e)) { const n = [...String(o.text)].filter((c) => c.trim()).length, g = letterGap(e, n); for (let i = 0; i < n; i++) p(i * g + d, noteName(world, i, n), i === n - 1 ? -10 : -13); return; }
  switch (e.type) {
    case 'pop': p(0, 'pop', -11); break;
    case 'drop': p(d - 0.42, 'fall', -15); p(d, num ? 'stamp' : foot, -5); settle(-13); break;
    case 'jump': p(0, 'swoosh', -15); p(d, foot, -7); settle(-14); break;
    case 'rise': p(0, 'creak', -19); p(d * 0.5, num ? 'number' : 'pop', num ? -8 : -11); break;
    case 'slideL': case 'slideR': steps(e).forEach((t, i) => p(t, 'step', -13 - (i % 2))); break;
    case 'zoom': p(0, num ? 'number' : 'pop', num ? -8 : -12); break;
    case 'stamp': p(0, 'swoosh', -19); p(d, 'stamp', -7); break;
    case 'fly': p(0, 'whoosh', -14); if (e.ease === 'in') p(d, foot, -9); break;
    case 'flip': p(0, 'paper', -8); break;
    case 'slap': p(d - 0.02, 'slap', -6); break;
    case 'push': p(0, 'slide', -13); break;
    case 'hop': p(d, num ? 'number' : 'tap', -9); break;
    case 'swing': p(0, 'whoosh', -17); p(d * 0.8, num ? 'number' : 'tap', -9); for (let i = 1; i < 3; i++) p(d + i * 0.52, 'creak', -17 - i * 3); break;
    case 'turn': p(0, 'spin', -12); p(d, num ? 'number' : 'tap', -9); break;
    case 'skate': p(Math.max(0, d - 0.95), 'skid', -11); p(d, 'clunk', num ? -9 : -6); break;
    case 'roll': p(Math.max(0, d - 0.9), 'roll', -11); p(d, num ? 'number' : 'clunk', -9); break;
    case 'float': p(0, 'inhale', -21); p(d * 0.93, num ? 'number' : 'tap', -10); break;
    case 'blitz': BLITZ.forEach((x, i) => p(x * d - 0.15, 'dash', [-7, -6, -10][i])); p(BLITZ[2] * d, 'skid', -15, 0.4); break;
    case 'clash': p(0, 'charge', -10); p(CLASH * d, 'hit', -4); p(d, foot, -9); settle(-15); break;
  }
}
const HEARD = {
  hit: (x, d, p) => p(0, 'hit', -5), jump: (x, d, p) => { p(d * 0.3, 'swoosh', -17); p(d, 'land', -12); }, fall: (x, d, p) => { p(0, 'creak', -13); p(d, 'thud', -9); }, spin: (x, d, p) => p(0, 'spin', -13), stretch: (x, d, p) => p(d * 0.25, 'swoosh', -17), take: (x, d, p) => p(d * 0.28, 'pop', -16),
  tremble: (x, d, p) => p(d - 0.7, 'tension', -15), brace: (x, d, p) => p(0, 'creak', -15), swell: (x, d, p) => p(d - 1, 'riser', -11), levitate: (x, d, p) => { p(d - 0.8, 'inhale', -12); p(d + 0.2, 'land', -6); },
};
function cues(story, basic) {
  const out = []; let at = 0;
  for (const s of story.scenes) {
    // Where it happens decides the material, and a repeated sound takes the next of its recordings.
    const used = {}, first = at++, put = (T, c) => out.push({ T, ...c, world: s.worldKey, look: s.look, tpl: s._t });
    // el: what makes the sound. The pack has a sound of its own for each; the built-in ones only know the name.
    const A = [], a = (t, name, gain, max, el) => A.push({ t: Math.max(0, t), name, gain, ...(max ? { max } : {}), ...(el ? { el } : {}) }); let dim = 0;
    for (const e of [...s.events].sort((x, y) => x.t - y.t)) {
      const q = EVENT_SFX[e.type], el = 'fx.' + e.type; if (e.type === 'dark') { const l = e.level ?? 0.85; if (l > dim + 0.2 && e.t > 0.1 && !e.mute) a(e.t, 'dark', -11); dim = l; }
      if (e.type === 'rain' && !e.mute) for (let t = Math.max(0, e.t); t < s.duration - 0.2; t += 3.5) a(t, 'rain', -17, s.duration - t); if (!q || e.mute) continue;
      // A curtain of cloud shuts before its time and opens after it; a whirl is loudest when it lets go.
      if (e.type === 'cloud') { if (e.from !== 'cover') a(e.t - 0.22, 'swoosh', -12, 0, el); a(e.t + (e.hold ?? 0.45), ...q, 0, el); } else a(e.type === 'swirl' ? e.t + (e.hold ?? 1.1) - 1.1 : e.t, ...q, 0, el);
    }
    for (const q of landings(s, (story.seed + first * 7919) >>> 0)) { const f = FALL_SFX[q.type]; if (f && q.t < s.duration - 0.05) a(q.t, f[0], f[1] + Math.max(-7, Math.min(2, 20 * Math.log10((q.size * q.v) / 6))), 0, 'fall.' + q.type); }
    for (const [o, q] of [...s.actors.map((x) => [x, 0]), ...s.props.map((x) => [x, -4]), ...s.texts.map((x) => [x, 0])]) {
      const el = madeOf(o), b = (t, name, gain, max) => a(t, name, gain, max, el); if (o.enter && !o.mute) { if (o.voiced) a(o.enter.t, 'pop', -13, 0, 'bubble'); else heard(o, q, s.worldKey, b); }
      for (const x of o.actions || []) if (HEARD[x.type] && !x.quiet) HEARD[x.type](x, x.dur ?? 0.45, (dt, n, g) => b(x.t + dt, n, g + q, dt < 0 ? undefined : (x.dur ?? 0.45) + 0.6));
      for (const m of o.moves || []) { const d = m.dur ?? 0.5; if (m.style === 'jump') { a(m.t + d * 0.24, 'swoosh', -19 + q); a(m.t + d, 'tap', -11 + q, 0, o.style ? 'hop' : el); } else if (m.style === 'dash') a(m.t + d * 0.15, 'dash', -12 + q); else if (m.style === 'hop' || m.style === 'walk') for (let i = 1, n = Math.max(1, Math.round(d / 0.38)); i <= n; i++) b(m.t + (d * i) / n, 'step', -14 + q); }
      // A counter ticks as fast as its digits run, so the ticks bunch in the middle and thin out at the end.
      if (o.count) { const c = o.count, D = c.dur ?? 0.8, t0 = (o.enter?.t ?? 0) + (c.delay ?? 0.1); for (let i = 1, k = 0; i <= 80 && k < 14; i++) if (E.soft(i / 80) >= (k + 1) / 14) { a(t0 + (i / 80) * D, 'tick', -17); while (E.soft(i / 80) >= (k + 1) / 14) k++; } a(t0 + D, 'number', -9); }
      // Props that do something by themselves.
      if (o.type === 'jackbox' && o.open) { a(Math.max(0.02, o.open - 1.05), 'crank', -9); a(o.open, 'boing', -6); } if (o.type === 'giftbox' && o.open) { a(o.open, 'pop', -6); a(o.open + 0.05, 'sparkle', -12, 0, 'fx.stars'); }
      if (o.type === 'popbook') { const t = o.open ?? 0.5; a(t, 'paper', -6, 0, 'mat.book'); a(t + 0.46, 'tap', -13); } if (o.type === 'tearsheet') a((o.open ?? 1.3) - 0.04, 'tear', -3); if (o.explode) a(o.explode, 'boom', -5, 0, 'fx.burst');
    }
    const O = { zoomflash: [0.24, 'swoosh', -11], glide: [0.26, 'whoosh', -11], whip: [0.18, 'swoosh', -9], wipe: [0.18, 'swoosh', -9], sheet: [0.18, 'paper', -6], iris: [0.35, 'swoosh', -13], fade: [0.3, 'dark', -15] }[s.out]; if (O) a(s.duration - O[0], O[1], O[2], 0, 'out.' + s.out);
    for (const c of s.sfx) if (!c._own) a(c.t, c.name, c.gain ?? -6); for (const e of s.events) { const q = ALONE_SFX[e.type]; if (q && !e.mute && !A.some((c) => c.gain >= -13 && Math.abs(c.t - e.t) < 0.12)) a(e.t, ...q, 0, 'fx.' + e.type); }
    // Stacked hits on one frame turn to mud: keep the loudest of the same sound within 60 ms.
    const kind = (c) => (basic || !c.el ? c.name : c.name + c.el); A.sort((x, y) => y.gain - x.gain); for (const c of A) if (!out.some((o) => kind(o) === kind(c) && Math.abs(o.T - s.start - c.t) < 0.06)) put(s.start + c.t, c);
    // Two equal hits right after each other are heard as a rattle: the first becomes a grace note for the second.
    const row = out.filter((q) => q.T >= s.start - 1e-6 && q.turn === undefined).sort((x, y) => x.T - y.T); for (const c of row) if (/^(slap|land|thud|stamp|hit|tap)$/.test(c.name) && row.some((q) => q.name === c.name && q.T > c.T && q.T - c.T < 0.15 && Math.abs(q.gain - c.gain) < 2)) c.gain -= 6;
    for (const c of row) { const k = kind(c); used[k] = (used[k] ?? first - 1) + 1; c.turn = used[k]; }
  }
  return out;
}
// ---- weight and neighbours ---------------------------------------------------------------------------------
// Big brawlers sink deeper and rebound less; small ones bounce on.
const HEAVY = ['elprimo', 'frank', 'bull', 'darryl', 'rosa', 'jacky', 'ash', 'buster', 'meg', 'draco', 'ollie', 'hank', 'nita', 'trunk'], LIGHT = ['leon', 'piper', 'tick', 'sprout', 'bea', 'gus', 'bonnie', 'jessie', 'penny', 'mandy', 'chester', 'lily', 'kit', 'eve', 'melodie', 'mina'];
// What stands on the floor near a landing is shaken by it, later and less the further away it is.
function ripple(out) {
  const hits = out.actors.flatMap((a) => { const e = a.enter, L = []; if (e && ['drop', 'jump', 'clash'].includes(e.type)) L.push([e.t + enterDur(e), e.type === 'drop' ? 1.15 : 0.8]); for (const x of a.actions || []) if (x.type === 'levitate') L.push([x.t + (x.dur ?? 0.45) + 0.2, 1]); return L.map(([t, k]) => ({ t, x: a.at?.[0] ?? 0, z: a.at?.[2] ?? 0, k: k * (a.weight ?? 1) })); });
  if (hits.length) out.props = out.props.map((p) => { if (!p._world || (p.at?.[1] ?? 0) > 0.3) return p; const L = hits.map((h) => { const dx = (p.at?.[0] ?? 0) - h.x, r = Math.hypot(dx, (p.at?.[2] ?? 0) - h.z); return { t: h.t + r * 0.035, type: 'jolt', amount: +(h.k * Math.max(0.25, 1.25 - r * 0.22)).toFixed(3), dir: dx < 0 ? 1 : -1 }; }).filter((x) => x.t > (p.enter ? p.enter.t + enterDur(p.enter) : 0)); return L.length ? { ...p, actions: [...(p.actions || []), ...L] } : p; });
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
