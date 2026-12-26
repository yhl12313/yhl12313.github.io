// What an AI tool can do on this page: read the project, change it in checked batches, look at frames, export.
import { app, replace, undo, getEngine, resize, redraw, stop, load } from './app.js';
import { db } from './store.js';
import { toast } from './ui.js';
import * as fk from './fankit.js';
import { compile, newProject, newScene, setPath, getPath, check, uid, isEmpty, FIELDS, TEMPLATE_INFO, DEFAULTS, THEMES, LOOK, LOOKS, TONES, WORLD_KO } from './compile.js';
import { WORLDS, TIERS, worldOf, homeOf } from '../engine/worlds.js';
import { voiceSet, voiceSkins, MOODS } from './voices.js';
import { SFX_KO } from './sfx.js';
import { AIR_KO, EVENTS, PROPS_KO, TEXT_KO, ENTER, SHOT, OUT, RATIO, THEME_KO } from './names.js';
import { TEMPLATES } from './templates.js';
import { SETS } from '../engine/papercraft.js';
import { registerFonts } from './library.js';
import { fonts } from './fonts.js';
import { storeFile, UNDO } from './ops.js';
import { runExport } from './share.js';

const KINDS = ['actors', 'texts', 'captions', 'props', 'events', 'sfx'];
const HAS = {
  actors: 'brawler clip from speed loop at height flip rz outline outlineColor glow silhouette tint shadow stand say voiceSkin enter exit actions moves mute off',
  texts: 'style text at size max fit font weight italic upper spacing leading align color color2 stroke strokeColor depth layers opacity bubbleColor plate shadow strip ink front float rz on side dx dy say enter exit count off',
  captions: 'text x y t end size width font weight italic upper spacing leading color hl stroke strokeColor plate off',
  props: 'type at scale height rx ry rz color color2 text symbol explode url name title enter exit tone w h torn seed r stops open off',
  events: 'type kind angle t at end dur density power scale amount level count color colors mute off',
  sfx: 'name src title t gain off',
};
const allow = Object.fromEntries(Object.entries(HAS).map(([k, v]) => [k, new Set(v.split(' '))]));
const SCENE = /^(duration|out|shot|drift|look|tone|theme|world2?|bg\.(mode|c1|c2|angle|dim|zoom|url|x|y|blur)|st\.\w+|cam\.(zoom|x|y|orbit|roll)|fx\.(density|power)|pal\.(base|l[012]|ink|pop|paper)|palette\.\w+)$/;
const enters = ENTER.map((x) => x[0]), outs = OUT.map((x) => x[0]), shots = SHOT.map((x) => x[0]), keys = (o) => Object.keys(o).join(', ');
const bad = (m) => { throw new Error(m); }, one = (v, L, what) => (L.includes(v) ? v : bad(`${what} '${v}'는 없습니다. 쓸 수 있는 값: ${L.filter(Boolean).join(', ')}`));
const near = (q) => { const s = String(q).toLowerCase().replace(/[\s._\-&'’]/g, ''); return Object.entries(fk.BRAWLERS).filter(([k, b]) => [k, b.ko, b.fankit].some((n) => { const t = String(n || '').toLowerCase().replace(/[\s._\-&'’]/g, ''); return s && (t.includes(s) || (t.length > 1 && s.includes(t))); })); };
// Accepts the key or the Korean name, always stores the key.
const brawler = (v) => { if (fk.BRAWLERS[v]) return v; const L = near(v), x = L.find(([k, b]) => b.ko === v || k === String(v).toLowerCase()); return x ? x[0] : bad(`브롤러 '${v}'를 찾지 못했습니다.${L.length ? ` 혹시: ${L.slice(0, 5).map(([k, b]) => `${k}(${b.ko})`).join(', ')}` : ' stagekit_search로 먼저 찾으세요'}`); };
const url = (v, what) => (/^https:\/\/media\.ffycdn\.net\/eu\/supercell\/[\w.-]+(\?[\w=&]*)?$/.test(v) || /^file:\w+$/.test(v) || /^mb:[\w -]+$/.test(v) ? v : bad(`${what}은 팬 키트 주소(stagekit_search 결과)나 file:ID(stagekit_add_file 결과)만 쓸 수 있습니다`));

// ---- checking one element -----------------------------------------------------------------
function field(kind, path, v) {
  const [k, sub] = path.split('.'); if (!allow[kind].has(k)) bad(`${kind}에는 '${k}' 속성이 없습니다. 쓸 수 있는 속성: ${HAS[kind]}`); if (v === undefined || v === null) return v;
  if (k === 'enter' || k === 'exit') { if (sub === 'type') one(v, enters, '등장 방식'); else if (!sub) { if (typeof v !== 'object') bad(`${k}는 {t, type, dur} 객체입니다`); if (v.type) one(v.type, enters, '등장 방식'); if (!Number.isFinite(v.t)) bad(`${k}.t(장면 안의 초)가 필요합니다`); } }
  if (k === 'at' && !(Array.isArray(v) && v.length === 3 && v.every(Number.isFinite))) bad('at은 [가로, 세로, 앞뒤] 숫자 세 개입니다');
  if (/^(color|color2|strokeColor|outlineColor|depth|bubbleColor|hl|tint|glow)$/.test(k) && v !== false && !/^#[0-9a-f]{6}$/i.test(v)) bad(`${k}는 #rrggbb 색상값입니다`);
  if (/^(size|height|t|end|x|y|scale|max|gain|dur|stroke|outline|opacity|speed|from)$/.test(k) && !sub && !Number.isFinite(v)) bad(`${k}는 숫자입니다`);
  if (k === 'brawler') return brawler(v); if (k === 'url' || k === 'src') return url(v, k); if (k === 'text' || k === 'symbol') return String(v).slice(0, 200);
  if (k === 'clip' && !/^(win|lose|still|skin:.+|pin:.+|file:\w+|rank:\w+)$/.test(v) || (/^rank:/.test(v) && !TIERS[v.slice(5)])) bad("clip은 win, lose, still, 'skin:제목', 'pin:제목', 'file:ID', 'rank:티어' 중 하나입니다");
  if (k === 'style') one(v, Object.keys(TEXT_KO).filter((q) => q !== 'caption'), '글자 종류'); if (k === 'type') one(v, Object.keys(kind === 'events' ? EVENTS : PROPS_KO), kind === 'events' ? '효과' : '소품'); if (k === 'kind') one(v, Object.keys(AIR_KO), '떠다니는 입자'); if (k === 'name' && kind === 'sfx') one(v, Object.keys(SFX_KO), '효과음'); if (k === 'font' && v && !fonts.some((f) => f.id === v)) bad(`서체 '${v}'가 없습니다. 쓸 수 있는 서체: ${fonts.map((f) => f.id).join(', ')}`);
  return v;
}
const need = { actors: ['brawler'], texts: ['style', 'text'], captions: ['text'], props: ['type'], events: ['type'], sfx: [] };
function item(kind, x) { const y = {}; for (const [k, v] of Object.entries(x || {})) y[k] = field(kind, k, v); for (const k of need[kind]) if (y[k] === undefined && !(k === 'brawler' && /^(file|rank):/.test(y.clip))) bad(`${kind}에는 ${k}가 꼭 필요합니다`); if (kind === 'sfx' && !y.name && !y.src) bad('sfx에는 name이나 src가 필요합니다'); if (kind === 'events' || kind === 'sfx') y.t ??= 0; if (kind === 'captions') y.t ??= 0; if (kind === 'actors') { y.clip ??= 'win'; y.at ??= [0, 0, 0]; } if (kind === 'props') { y.at ??= [0, 1.6, 0.4]; if (y.type === 'image') { if (!y.url) bad('image 소품에는 url이 필요합니다'); y.height ??= 1; } } return y; }
function sceneSet(k, v) {
  if (!SCENE.test(k)) bad(`장면 설정 '${k}'는 없습니다. stagekit_guide의 scene 항목을 보세요`); if (v === null) return v; if (k === 'duration' && !(v >= 0.3 && v <= 60)) bad('duration은 0.3~60초입니다'); if (k === 'out') one(v, outs, '전환'); if (k === 'shot') one(v, shots, '카메라 구도'); if (k === 'look') one(v, Object.keys(LOOKS), '스타일'); if (k === 'tone') one(v, Object.keys(TONES), '색 조합'); if (k === 'theme') one(v, Object.keys(THEMES), '테마'); if (k === 'world') one(v, ['auto', 'off', ...Object.keys(WORLDS)], '세계관'); if (k === 'world2') one(v, Object.keys(WORLDS), '세계관'); if (k === 'bg.mode') one(v, ['stage', 'solid', 'gradient', 'image', 'green'], '배경'); if (k === 'bg.url') url(v, k);
  if ((/^bg\.c|^pal\./.test(k)) && !/^#[0-9a-f]{6}$/i.test(v)) bad(`${k}는 #rrggbb 색상값입니다`); return v;
}
const tierKey = (v) => { const s = String(v).trim().toLowerCase(), k = Object.keys(TIERS).find((q) => q === s || TIERS[q].ko === s || q.replace(/s$/, '') === s) || { 다이아: 'diamond', 마스터즈: 'masters', 레전드: 'legendary', 미씩: 'mythic' }[s]; return k || bad(`티어 '${v}'가 없습니다. 쓸 수 있는 값: ${Object.entries(TIERS).map(([q, w]) => `${q}(${w.ko})`).join(', ')}`); };
function params(t, p) {
  const q = {}, F = FIELDS[t], also = ['title', 'name', 'say', 'voiceSkin', 'height', 'clip', 'leftOpts', 'rightOpts', 'flipRight', 'glow', 'froms', 'hint'];
  for (const [k, v] of Object.entries(p || {})) { if (!F.includes(k) && !also.includes(k)) bad(`${t} 템플릿에는 '${k}' 값이 없습니다. 쓸 수 있는 값: ${F.join(', ') || '없음'}`); q[k] = ['brawler', 'left', 'right'].includes(k) ? brawler(v) : k === 'brawlers' ? (Array.isArray(v) && v.length ? v.slice(0, 6).map(brawler) : bad('brawlers는 브롤러 목록입니다')) : v; if (k === 'tier') q[k] = tierKey(v); if (k === 'division' && v !== null && ![1, 2, 3].includes(v)) bad('division은 1, 2, 3 중 하나입니다. 없애려면 null'); if (k === 'lines' && !(Array.isArray(v) && v.length && v.every((l) => ['left', 'right'].includes(l?.who) && typeof l.text === 'string'))) bad("lines는 [{who:'left'|'right', text}] 목록입니다"); }
  if (q.answer !== undefined && !(Number.isInteger(q.answer) && q.answer >= 1)) bad('answer는 1부터 시작하는 순서입니다'); return q;
}

// ---- batch edit: every step is checked on a copy, and either all of it lands or none of it -----------------
export async function edit({ ops, label = '', _dry } = {}) {
  if (!Array.isArray(ops) || !ops.length) bad('ops 목록이 비어 있습니다'); if (ops.length > 200) bad('한 번에 200개까지 보낼 수 있습니다'); if (app.busy) bad('영상을 저장하는 중이라 지금은 고칠 수 없습니다');
  let P = structuredClone(app.P), S = null; const made = [], story = () => (S ??= compile(P)), touch = () => { S = null; };
  const at = (r) => { const i = typeof r === 'number' ? r - 1 : P.scenes.findIndex((s) => s.id === r); return P.scenes[i] ? i : bad(`장면 ${r}이 없습니다. 지금 ${P.scenes.length}개입니다`); }, el = (i, ref) => { const [k, id] = String(ref).split(':'); const x = story().scenes[i].all[k]?.find((q) => q._k === id); return x ? [k, id, x] : bad(`${i + 1}번 장면에 '${ref}'가 없습니다. 있는 것: ${KINDS.flatMap((q) => story().scenes[i].all[q].map((z) => `${q}:${z._k}`)).join(', ') || '없음'}`); };
  for (const [n, o] of ops.entries()) {
    try {
      switch (o.op) {
        case 'new_project': P = { ...newProject(), title: String(o.title || '새 영상').slice(0, 80) }; break;
        case 'open_project': { const q = await db.get('projects', 'p:' + o.id); if (!q) bad(`저장된 작업 '${o.id}'가 없습니다`); P = { ...check(q), id: q.id }; break; }
        case 'project': for (const [k, v] of Object.entries(o.set || {})) {
          if (k === 'title') P.title = String(v).slice(0, 80); else if (k === 'style') P.style = one(v, Object.keys(LOOKS), '스타일'); else if (k === 'tone') { if (v === null || v === 'auto') delete P.tone; else P.tone = one(v, Object.keys(TONES), '색 조합'); } else if (k === 'theme') P.theme = one(v, Object.keys(THEMES), '테마'); else if (k === 'world') P.world = one(v ?? 'auto', ['auto', 'off', ...Object.keys(WORLDS)], '세계관'); else if (k === 'size') P.size = one(Array.isArray(v) ? v.join('x') : v, RATIO.map((r) => r[0]), '화면 크기').split('x').map(Number); else if (k === 'step') { if (v === false) P.step = false; else delete P.step; } else if (k === 'font') P.font = field('texts', 'font', v || '');
          else if (/^look\.\w+$/.test(k)) { one(k.slice(5), Object.keys(LOOK), '화면 보정'); setPath(P, k, v ?? undefined); } else if (/^audio\.(voice|sfx|voiceGain|sfxGain|bounce|kit)$/.test(k)) setPath(P, k, v ?? undefined); else if (k === 'audio.music') P.audio.music = v ? { gain: -17, ...v, name: v.name || '음악', src: url(v.src, 'src') } : null; else bad(`프로젝트 설정 '${k}'는 없습니다`);
        } break;
        case 'add_scene': { const t = one(o.template || 'blank', Object.keys(TEMPLATES), '템플릿'), s = newScene(t, params(t, o.params)); for (const k of Object.keys(s.p)) if (s.p[k] === null) delete s.p[k]; if (o.id) { if (!/^[\w-]{1,24}$/.test(o.id) || P.scenes.some((q) => q.id === o.id)) bad(`장면 id '${o.id}'를 쓸 수 없습니다`); s.id = o.id; } for (const [k, v] of Object.entries(o.set || {})) (s.o.scene ??= {})[k] = sceneSet(k, v); if (s.p.brawlers && s.p.answer > s.p.brawlers.length) bad('answer가 brawlers보다 큽니다'); if (P.scenes.length >= 40) bad('장면은 40개까지입니다'); const fresh = P.scenes.length === 1 && isEmpty(P) && o.keepBlank !== true && !Object.keys(P.scenes[0].o).length; if (fresh) P.scenes = [s]; else P.scenes.splice(o.at ? Math.max(0, o.at - 1) : P.scenes.length, 0, s); made.push(`scene ${s.id}`); break; }
        case 'scene': { const s = P.scenes[at(o.scene)]; if (o.params) { Object.assign(s.p, params(s.t, o.params)); for (const [k, v] of Object.entries(o.params)) if (v === null) delete s.p[k]; } for (const [k, v] of Object.entries(o.set || {})) { const q = sceneSet(k, v); s.o.scene = { ...s.o.scene }; if (q === null) delete s.o.scene[k]; else s.o.scene[k] = q; } break; }
        case 'remove_scene': { if (P.scenes.length < 2) bad('마지막 장면은 지울 수 없습니다'); P.scenes.splice(at(o.scene), 1); break; }
        case 'move_scene': { const i = at(o.scene), to = Math.max(1, Math.min(P.scenes.length, o.to || 1)) - 1; P.scenes.splice(to, 0, P.scenes.splice(i, 1)[0]); break; }
        case 'copy_scene': { const i = at(o.scene), c = structuredClone(P.scenes[i]); c.id = uid(); P.scenes.splice(o.at ? o.at - 1 : i + 1, 0, c); made.push(`scene ${c.id}`); break; }
        case 'add': { const i = at(o.scene), k = one(o.kind, KINDS, 'kind'), x = item(k, o.item), s = P.scenes[i]; if (o.id && (!/^[\w-]{1,24}$/.test(o.id) || story().scenes[i].all[k].some((q) => q._k === o.id))) bad(`id '${o.id}'를 쓸 수 없습니다`); if (x.style === 'bubble') { const A = story().scenes[i].all.actors; x.on = x.on ? String(x.on).replace(/^actors:/, '') : A[0]?._k; if (!A.some((a) => a._k === x.on)) bad('말풍선(bubble)은 on에 같은 장면의 캐릭터 id가 필요합니다'); } if ((s.a[k]?.length || 0) >= 60) bad(`${k}는 장면마다 60개까지입니다`); x.id = o.id || 'n' + uid(); (s.a[k] ??= []).push(x); made.push(`${k}:${x.id}`); break; }
        case 'set': { const i = at(o.scene), [k, id] = el(i, o.id), s = P.scenes[i], own = s.a[k]?.find((q) => q.id === id), key = `${k}:${id}`; for (const [p, v] of Object.entries(o.set || {})) { const q = field(k, p, v); if (own) setPath(own, p, q); else s.o[key] = { ...s.o[key], [p]: q }; } for (const p of o.reset || []) { if (own) setPath(own, p, undefined); else if (s.o[key]) delete s.o[key][p]; } break; }
        case 'remove': { const i = at(o.scene), [k, id] = el(i, o.id), s = P.scenes[i]; if (s.a[k]?.some((q) => q.id === id)) s.a[k] = s.a[k].filter((q) => q.id !== id); else s.o[`${k}:${id}`] = { ...s.o[`${k}:${id}`], del: true }; break; }
        default: bad(`'${o?.op}' 명령은 없습니다. new_project, open_project, project, add_scene, scene, remove_scene, move_scene, copy_scene, add, set, remove 중에서 고르세요`);
      } touch();
    } catch (e) { bad(`${n + 1}번째 명령(${o?.op})에서 멈췄습니다: ${e.message} (아무것도 바뀌지 않았습니다)`); }
  }
  // The same gate that shared links go through, then a full compile, before the page is touched.
  const ids = P.scenes.map((s) => s.id), Q = { ...check(P), id: P.id || uid() }; Q.scenes.forEach((s, i) => (s.id = ids[i])); let C; try { C = compile(Q); } catch (e) { bad(`이 내용으로는 장면을 만들 수 없습니다: ${e.message} (아무것도 바뀌지 않았습니다)`); }
  if (_dry) return { ok: true }; app.resume = null; replace(Q); toast(`AI: ${String(label).slice(0, 40) || `${ops.length}가지를 고쳤습니다`}`, '', UNDO); return { ok: true, made, scenes: C.scenes.length, duration: +C.duration.toFixed(2), warnings: C.warn };
}

// ---- reading ------------------------------------------------------------------------------------
const r2 = (v) => (typeof v === 'number' ? +v.toFixed(3) : Array.isArray(v) ? v.map(r2) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, q]) => [k, r2(q)])) : v);
const brief = (k, x) => { const o = { id: `${k}:${x._k}` }; for (const p of allow[k]) if (x[p] !== undefined && p !== 'say') o[p] = r2(x[p]); if (k === 'actors') { o.clip = x.play?.[0]?.clip; for (const p of ['actions', 'moves', 'loop', 'speed', 'from']) delete o[p]; } if (k === 'props') delete o.stops; return o; };
export async function state({ scene } = {}) {
  const P = app.P, S = app.story, pick = scene ? [typeof scene === 'number' ? scene - 1 : P.scenes.findIndex((s) => s.id === scene)] : null; if (pick && !P.scenes[pick[0]]) bad(`장면 ${scene}이 없습니다`);
  const scenes = S.scenes.map((s, i) => ({ n: i + 1, id: s.id, template: s._t, params: r2(P.scenes[i].p), start: r2(s.start), duration: r2(s.duration), out: s.out, look: s.look, tone: s.look === 'map' ? undefined : s.tone, world: s.worldKey || undefined, ...(s.bg.mode !== 'stage' ? { bg: s.bg } : {}), set: P.scenes[i].o.scene, voices: S.voices.filter((v) => v.scene === i).map((v) => ({ t: r2(v.T - s.start), who: v.who, line: v.id, text: v.text })), ...(pick ? { elements: KINDS.flatMap((k) => s.all[k].map((x) => brief(k, x))) } : { elements: KINDS.flatMap((k) => s.all[k].map((x) => `${k}:${x._k}`)) }) })).filter((_, i) => !pick || pick.includes(i));
  const recent = pick ? undefined : (await db.all('projects')).filter(([k]) => k.startsWith('p:')).sort((a, b) => b[1].at - a[1].at).slice(0, 5).map(([, p]) => ({ id: p.id, title: p.title }));
  return { title: P.title, id: P.id, empty: isEmpty(P) || undefined, style: P.style, world: P.world || 'off', tone: P.tone || 'auto', size: P.size.join('x'), duration: r2(S.duration), font: P.font || undefined, audio: P.audio, look: Object.keys(P.look).length ? P.look : undefined, scenes, warnings: S.warn, recent };
}
export const undoAI = ({ steps = 1 } = {}) => { for (let i = 0; i < Math.min(20, Math.max(1, steps)); i++) undo(); return state(); };

// What belongs around a brawler, in words an AI can plan with.
const suits = (k) => { const W = worldOf('', k); return W ? { props: [W.mark[0], ...W.near.map((n) => n[0])], effects: [W.air[0], ...W.burst.map((b) => b[0])], entrance: W.enter[0] } : {}; };
// ---- finding sources ------------------------------------------------------------------------------
export async function search({ kind = 'brawler', q = '', brawler: b, limit = 20 } = {}) {
  const N = Math.min(60, Math.max(1, limit)), hit = (s) => !q || String(s).toLowerCase().includes(q.toLowerCase());
  if (kind === 'brawler') { const L = q ? near(q) : Object.entries(fk.BRAWLERS); return { brawlers: L.slice(0, q ? N : 200).map(([k, v]) => (q ? { key: k, ko: v.ko, world: homeOf(k), ...suits(k), voiceLines: voiceSet(k).lines.length, voiceSkins: voiceSkins(k) } : `${k}(${v.ko})`)) }; }
  if (kind === 'voice') { const k = brawler(b || q), s = voiceSet(k); return { brawler: k, note: s.note || undefined, lines: s.lines.filter((l) => !b || hit(l.text + MOODS[l.mood] + l.mood)).slice(0, N).map((l) => ({ line: l.id, mood: l.mood, text: l.text, sec: l.duration })) }; }
  if (kind === 'skin' || kind === 'pin') { const k = brawler(b || q), L = await (kind === 'skin' ? fk.skinsOf(k) : fk.pinsOf(k)); return { brawler: k, clips: L.filter((a) => !b || hit(a.title)).slice(0, N).map((a) => `${kind}:${a.title}`) }; }
  if (kind === 'image') { const { list } = await fk.search(fk.DOC.art, { q }, 1, N); return { images: list.filter((a) => /png|jpe?g|webp/i.test(a.ext)).map((a) => ({ title: a.title.trim(), url: `${fk.original(a)}?width=900&format=webp`, w: a.width, h: a.height })) }; }
  if (kind === 'sound') { const { list } = await fk.search(fk.DOC.audio, { q }, 1, N); return { sounds: list.map((a) => ({ title: a.title.trim(), src: fk.original(a) })) }; }
  if (kind === 'sfx') return { sfx: Object.entries(SFX_KO).filter(([k, v]) => hit(k + v)).map(([name, ko]) => `${name}(${ko})`) };
  if (kind === 'file') return { files: (await db.all('files')).map(([id, f]) => ({ src: 'file:' + id, name: f.name })), fonts: fonts.map((f) => f.id) };
  bad('kind는 brawler, voice, skin, pin, image, sound, sfx, file 중 하나입니다');
}

// ---- looking ----------------------------------------------------------------------------------------
const within = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r('late'), ms))]);
export async function snapshot({ times, scene, frames, width = 300 } = {}) {
  if (app.busy) bad('영상을 저장하는 중입니다'); const S = app.story, W = Math.max(160, Math.min(720, width)); let T;
  if (times?.length) T = times.map(Number).filter((t) => t >= 0 && t < S.duration); else if (scene) { const s = S.scenes[typeof scene === 'number' ? scene - 1 : app.P.scenes.findIndex((q) => q.id === scene)] || bad(`장면 ${scene}이 없습니다`), n = Math.min(8, frames || 4); T = Array.from({ length: n }, (_, i) => s.start + s.duration * (n === 1 ? 0.72 : 0.1 + (0.75 * i) / (n - 1))); } else T = S.scenes.map((s) => s.start + Math.min(s.duration * 0.72, s.duration - 0.25));
  T = T.slice(0, 16); if (!T.length) bad(`times는 0~${S.duration.toFixed(2)}초 안에서 고르세요`);
  const used = new Set(T.flatMap((t) => (S.scenes.find((s) => t >= s.start && t < s.start + s.duration) || S.scenes[0]).actors.flatMap((a) => a.play.map((p) => p.clip)))), miss = []; await within(Promise.all([...used].map((c) => fk.loadClip(c).catch((e) => miss.push(`${c}: ${e.message}`)))), 40000); for (const c of used) if (!fk.clips[c] && !miss.some((m) => m.startsWith(c))) miss.push(`${c}: 아직 받는 중`); for (let i = 0; i < 40 && S.scenes.some((s) => LOOKS[s.look].font && !fonts.find((f) => f.id === LOOKS[s.look].font)?.ready); i++) await new Promise((r) => setTimeout(r, 100));
  stop(); app.busy = true; const E = getEngine(), [pw, ph] = app.P.size, w = Math.round(W / 2) * 2, h = Math.round((W * ph) / pw / 2) * 2, cols = Math.min(T.length, w > 420 ? 3 : 5), rows = Math.ceil(T.length / cols), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = cols * (w + 8) - 8; c.height = rows * (h + 32) - 8; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.font = '600 14px sans-serif'; g.textBaseline = 'middle'; let boxes;
  try { E.setQuality(0); E.resize(w, h); for (const [i, t] of T.entries()) { const x = (i % cols) * (w + 8), y = Math.floor(i / cols) * (h + 32), n = S.scenes.findIndex((s) => t >= s.start && t < s.start + s.duration); await E.draw(t); if (T.length <= 4) (boxes ??= []).push({ t: r2(t), boxes: E.hits().map((b) => ({ id: `${b.sect}:${b.k}`, box: [b.x0 / w, b.y0 / h, b.x1 / w, b.y1 / h].map((v) => +v.toFixed(2)) })) }); g.drawImage(E.canvas, x, y + 24, w, h); g.fillStyle = '#171719'; g.fillText(`${n + 1}번 장면  ${t.toFixed(2)}초`, x + 2, y + 12); } } finally { app.busy = false; resize(); redraw(); }
  return { image: c.toDataURL('image/jpeg', 0.84).split(',')[1], mime: 'image/jpeg', times: T.map(r2), missing: miss, boxes };
}

// ---- files and export -----------------------------------------------------------------------------------
export async function addFile({ name, mime, data }) {
  const u = Uint8Array.from(atob(data), (c) => c.charCodeAt(0)), f = new File([u], name, { type: mime }); if (/^font\//.test(mime)) { await registerFonts([f]); return { font: fonts.filter((x) => x.user).at(-1)?.id, use: "글자의 font나 project의 font에 이 id를 쓰세요" }; }
  const src = await storeFile(f); return { src, use: /^image/.test(mime) ? `props {type:'image', url:'${src}'}, actors clip:'${src}', 또는 장면 bg.mode:'image' + bg.url` : `project set {'audio.music': {src:'${src}', name:'${name}'}} 또는 sfx {src:'${src}'}` };
}
let job = null;
export function exportVideo({ res = 1, fps = 60, hd = true, blur = 8, rate = 16, upload }) {
  if (app.busy) bad('이미 저장하는 중입니다'); if (isEmpty(app.P)) bad('빈 대지입니다. 장면을 먼저 만드세요'); job = { stage: '준비하는 중', p: 0 }; const me = job;
  runExport((s, p) => { me.stage = s; me.p = p; const l = document.querySelector('#aibar'); if (l) l.textContent = s; }, { res: res >= 1 ? 1 : 2 / 3, fps: fps === 30 ? 30 : 60, hd: !!hd, blur: [1, 4, 8].includes(blur) ? blur : 8, rate: Math.max(4, Math.min(40, rate)) })
    .then(async (r) => { me.stage = '파일로 옮기는 중'; me.p = 1; me.done = { ...(await upload(r.blob, r.name)), w: r.w, h: r.h, bytes: r.blob.size, audio: r.audio !== false && !!r.audio, seconds: +app.story.duration.toFixed(2) }; toast('AI가 요청한 영상을 저장했습니다', 'good'); }).catch((e) => { me.error = e.name === 'AbortError' ? '취소했습니다' : e.message; }); return exportStatus();
}
export const exportStatus = () => (job ? { stage: job.stage, progress: Math.round(job.p * 100), done: job.done, error: job.error } : { error: '시작한 저장 작업이 없습니다' });

// ---- the manual, generated from the same tables the editor uses ------------------------------------------------
export function guide({ topic } = {}) {
  const L = (o) => Object.entries(o).map(([k, v]) => `${k}(${v.ko || v})`).join(', '), pairs = (a) => a.filter((x) => x[0]).map(([k, v]) => `${k}(${v})`).join(', ');
  const G = {
    script: `대본을 영상으로 옮기는 법
1. 대본에 나오는 브롤러를 찾고 search kind:'brawler'로 각자의 world, props, effects, entrance를 봅니다. 배경, 소품, 떠다니는 입자, 터지는 효과, 글자 색은 브롤러에 맞춰 자동으로 들어갑니다. 따로 넣지 마세요.
2. 대본을 2~4초 장면으로 나눕니다. 문장마다 장면을 만들지 말고 볼거리가 바뀌는 곳에서 나눕니다.
3. 줄마다 템플릿을 고릅니다. 소개나 등장은 arrive(그 브롤러다운 등장), 폭발 blast, 두 명의 대사는 talk, 싸움은 versus, 질문과 투표는 ending이나 versus(종이 스타일이면 split), 정답 맞히기는 lineup, tease, voicequiz, 반전 공개는 tear, 순위는 popup, drop, ladder.
4. 대본의 말은 바꾸지 말고 captions로 넣습니다. 한 자막은 16자 안팎, 장면 안의 초(t, end)로 말의 순서에 맞춥니다. 인물의 대사는 talk의 lines나 bubble로 넣습니다.
5. 대본에 적힌 행동은 장면에 직접 더합니다. 예: 다이너마이트를 던진다 → props {type:'dynamite', explode:1.2, enter:{t:0.4,type:'fly'}} + events explosion, burst, sticks를 t:1.2에. 웃는다 → actions jump, 놀란다 → actions take + events zoom.
6. 이야기의 장소가 정해져 있으면 장면 set의 world로 장소를 고정합니다. 예: 다이너마이크가 바다에 갔다 → world:'beach'.
7. 경쟁전 티어 이야기는 tier 템플릿을 씁니다. params {tier:'gold', division:2}. 공식 티어 애니메이션이 주인공이고, 티어마다 무대와 효과가 정해져 있습니다. 배지는 1.3초에 눈을 뜨며 오라가 터지니 자막도 그때에 맞춥니다. 캐릭터가 꼭 함께 나와야 할 때만 brawler를 주면 조연으로 옆에 섭니다. 다른 장면에 티어 배지를 세우려면 actors {clip:'rank:gold', at, height}를 추가합니다(brawler 없이). 같은 티어의 다음 장면은 drop, versus, talk, ending에 set {world:'gold'}를 줘서 무대를 이어 갑니다. 티어 순서: 브론즈, 실버, 골드, 다이아몬드, 신화, 전설, 마스터, 프로. 프로에는 I~III 단계가 없습니다.
8. snapshot으로 전 장면을 보고, 행동이 있는 장면은 scene을 줘서 흐름까지 확인합니다.`,
    worlds: `world: auto(장면의 첫 브롤러에 맞춤, 새 프로젝트의 기본값), off(없음), ${Object.entries(WORLDS).filter(([, W]) => !W.tier).map(([k, W]) => `${k}(${W.ko}: ${[W.mark[0], ...W.near.map((n) => n[0])].join(', ')})`).join(', ')}
경쟁전 티어 무대: ${Object.entries(TIERS).map(([k, W]) => `${k}(${W.ko}: ${[W.mark[0], ...W.near.map((n) => n[0])].join(', ')}, 등장 ${W.enter[0]})`).join(', ')}. 어떤 템플릿에도 world로 쓸 수 있습니다.
project set {world}는 영상 전체, scene set {world}는 그 장면만. versus는 양쪽 브롤러의 세계가 반씩 나옵니다. lineup, tease, voicequiz는 정답이 드러나지 않게 auto에서 비워 둡니다. split, ladder, popup은 종이가 무대를 덮어 색만 바뀝니다.
자동으로 놓인 소품은 'props:w-이름0', 입자는 'events:w-air'라서 set과 remove로 고칠 수 있습니다. pal.*나 palette.*, tone을 직접 정하면 그 값이 먼저입니다.`,
    start: `새 방문은 빈 대지(blank 장면 하나)로 시작합니다. 순서: guide → search로 브롤러 key 확인 → edit으로 장면 추가 → snapshot으로 눈으로 확인 → 고치기 → export.
캐릭터의 그림, 동작, 목소리는 사이트가 공식 팬 키트에서 직접 불러옵니다. 템플릿에 브롤러 이름만 넣으면 됩니다.
한 화면은 9:16, 장면 2~4초가 알맞습니다. edit은 명령 여러 개를 한 번에 보내세요. 하나라도 틀리면 전부 취소됩니다.
style의 기본값은 map(3D 게임 맵)입니다. 그대로 두고, 종이 느낌을 요청받았을 때만 paper로 바꾸세요. map에서는 입체 공간이 보이는 arrive, drop, blast, versus, talk, ending을 먼저 쓰세요. split, popup, ladder는 종이 무대라 3D 공간이 가려집니다. 배경, 소품, 효과, 색은 브롤러의 세계관에 맞춰 자동으로 정해집니다. 대본을 받았다면 script를, 장소를 바꾸려면 worlds를 읽으세요.`,
    ops: `{op:'new_project', title}  빈 대지로. 지금 작업은 '내 작업'에 남음
{op:'open_project', id}  state의 recent에 있는 작업 열기
{op:'project', set:{title, style, world, tone, size:'1080x1920', step:false, font, 'look.saturation':1.1, 'audio.voice':true, 'audio.sfx':true, 'audio.kit':null(사용자가 넣은 Motion Bro 팩, 없으면 내장) 또는 'basic'(내장), 'audio.music':{src,name,gain,start}}}
 size: ${RATIO.map(([v, n]) => `${v}(${n})`).join(', ')}. 16:9를 고르면 템플릿이 좌우 배치로 바뀝니다.
{op:'add_scene', template, params, set?, at?, id?}
{op:'scene', scene:1, params?, set?}   set 값이 null이면 원래대로
{op:'remove_scene'|'copy_scene', scene}, {op:'move_scene', scene, to}
{op:'add', scene, kind:'actors|texts|captions|props|events|sfx', item:{...}, id?}
{op:'set', scene, id:'texts:name0', set:{text:'...', 'enter.t':0.4}, reset:['at']}
{op:'remove', scene, id}
scene은 1부터 세는 번호나 장면 id. 요소 id는 state에서 'kind:id'로 나옵니다.`,
    templates: Object.entries(TEMPLATE_INFO).map(([k, [ko, d]]) => `${k} (${ko}) ${d}. params: ${JSON.stringify(DEFAULTS[k])}`).join('\n') + '\n리스트형: ladder.brawlers는 1위부터, lineup.answer는 1부터. rank를 null로 주면 순위 숫자가 빠집니다.',
    looks: `style: ${L(LOOKS)}\ntone: auto(캐릭터에 맞춤), ${L(TONES)}\npaper 무대 st.scene: ${L(SETS)}\nmap 테마 theme: ${L(THEME_KO)}`,
    scene: `장면 set: duration(초), out: ${pairs(OUT)}
shot: ${pairs(SHOT)}; cam.zoom 0.5~2.5, cam.x/y, cam.orbit/roll(도), drift(천천히 다가가기 0~0.3)
look, world, tone, theme; pal.base/l0/l1/l2/ink/pop/paper(색 직접)
bg.mode: stage(무대), solid(bg.c1), gradient(bg.c1,c2,angle), image(bg.url, zoom, dim), green(크로마키)
st.set/ground/rays(true|false), st.light 0.2~1.6, fx.density, fx.power`,
    elements: `좌표 at=[가로, 세로, 앞뒤]. 화면 가운데 가로 0, 바닥 0, 머리 위 약 3.5. 가로는 9:16에서 -1.4~1.4, 16:9에서 -4.4~4.4 안쪽이 보임. 앞뒤는 클수록 앞.
actors: {brawler, clip:'win|lose|still|skin:제목|pin:제목|file:ID|rank:티어', at, height(기본 2.4), flip, silhouette(true 또는 밝혀지는 초), glow:'#색', say:{line}|{mood}|false, enter, exit, actions:[{t,type,dur}]}
 actions type: jump, take(깜짝), brace(움츠림), lean(dir 방향으로 몸 기울임), levitate(떠올랐다 떨어짐), swell(부풀기), squash, stretch, shake, tremble(점점 세게 떨림), hit, spin, fall, wiggle, nod, grow(to), flash. 움직임은 준비, 동작, 여운이 한 벌로 들어 있고 가속과 감속이 기본이니 따로 겹치지 마세요. enter.dur는 닿는 순간까지의 시간이고 여운은 그 뒤에 이어집니다
texts: {style: ${L(Object.fromEntries(Object.entries(TEXT_KO).filter(([k]) => k !== 'caption')))}, text, at, size, max(최대 너비), color, font, rz(기울기), enter}. bubble은 on:'캐릭터 id'
captions: {text(*강조*), t, end, x 0~1, y 0~1, size px}. 쇼츠 화면의 아래 20%와 오른쪽 12%는 버튼에 가려지니 피하세요.
props: type ${L(PROPS_KO)}
props color2(둘째 색), dynamite는 explode(터지는 초)를 주면 심지가 타다 사라짐
events: {type, t, at?, density, power, color, colors}. air는 kind(${keys(AIR_KO)}), slash는 angle. type ${L(EVENTS)}
sfx: {name|src, t, gain dB}. 등장, 효과, 파편이 바닥에 닿는 순간, 말풍선, 전환에는 효과음이 자동으로 붙고, Motion Bro 팩이 있으면 효과 종류와 소품 재질(나무, 쇠, 돌, 유리, 천, 고무), 로봇 브롤러, 템플릿에 맞춰 소리가 달라지니 보통 필요 없음.
enter/exit: {t, type, dur}. type: ${pairs(ENTER)}`,
    voice: `공식 음성만 씁니다. 등장하면 자동으로 어울리는 대사가 붙습니다. 직접 고르려면 search kind:'voice'로 찾은 line을 actors의 say:{line:'...'}에 넣으세요. mood: ${L(MOODS)}. 공식 음성이 없는 캐릭터는 무음입니다. 목소리를 새로 만들거나 흉내 내지 마세요.`,
    rules: `Supercell 팬 콘텐츠 정책: 비공식임을 밝히고, 공식 소스를 변형하거나 유료로 팔지 않습니다. 영상을 저장한 뒤 설명란에 비공식 고지문을 넣도록 사용자에게 알려 주세요.`,
  };
  if (topic) return G[topic] ? { [topic]: G[topic] } : bad(`topic은 ${keys(G)} 중 하나입니다`); return G;
}
export { load };
