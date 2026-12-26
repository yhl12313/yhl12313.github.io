// Everything that adds, removes, swaps or copies a source. Library, canvas, layer list, timeline and keyboard all end up here.
import { app, $, scene, cscene, change, commit, amend, bind, find, select, add, remove, refresh, seek, localTime, defaultAt, getEngine, undo, renderAll, goScene } from './app.js';
import { toast, menu, pickFile } from './ui.js';
import { db } from './store.js';
import { uid } from './compile.js';
import * as fk from './fankit.js';
import { KIND, labelOf } from './names.js';

export const UNDO = ['되돌리기', () => undo()];
const POS = [[0.9, 0, -0.8], [-0.9, 0, -0.8], [0.5, 0, 0.5], [-0.5, 0, 0.5], [0, 0, -1.4]];
export async function storeFile(f) { const id = uid(); await db.set('files', id, { blob: f, name: f.name, at: Date.now() }); return 'file:' + id; }

// New things must be on screen the moment they are added, so the entrance is placed just before the playhead.
const before = () => Math.max(0, +(localTime() - 0.45).toFixed(2));
const reveal = (t) => { const s = cscene(); if (localTime() < t) seek(s.start + Math.min(s.duration - 0.05, t)); };

export function useItem(item, pos) {
  if (app.busy) return; if (app.swap) { if (app.swap.sect === item.sect) return replaceWith(app.swap.k, item); app.swap = null; }
  const { sect } = item, s = scene(), c = cscene(), x = structuredClone(item.x), n = s.a[sect]?.length || 0; let k;
  if (sect === 'actors') {
    const pre = { tease: 's', ending: 'e', lineup: 'l', ladder: 'r' }[s.t]; if (pre && s.p.brawlers.length < (pre === 'l' || pre === 'r' ? 5 : 6) && !pos) { change(() => s.p.brawlers.push(x.brawler)); refresh(); k = pre + (s.p.brawlers.length - 1); select('actors', k); commit(); reveal((find(app.sel).enter?.t ?? 0) + 0.5); }
    else { k = add('actors', { clip: 'win', at: c.all.actors.length ? POS[n % POS.length] : [0, 0, 0], height: c.all.actors.length ? 2 : 2.4, enter: { t: before(), type: { paper: 'flip', poster: 'push', freesia: 'push' }[c.look] || 'pop' }, ...x }); reveal(before() + 0.4); }
  } else if (sect === 'texts') {
    if (x.style === 'bubble') { const a = c.actors[0]; if (!a) return toast('말풍선을 달 캐릭터를 먼저 추가하세요', 'bad'); x.on = (app.sel?.sect === 'actors' && find(app.sel)?.id) || a.id; }
    x.enter = { type: { paper: 'slap', poster: 'push', freesia: 'pop' }[c.look] || 'stamp', ...x.enter, t: before() }; if (x.enter.type === 'push') x.enter.from = [0, -3, 0]; k = add(sect, x); reveal(x.enter.t + 0.4);
  } else if (sect === 'captions') { x.t = before(); x.end = c.duration; k = add(sect, x); reveal(x.t + 0.3); }
  else if (sect === 'props') { x.enter = { type: 'pop', ...x.enter, t: before() }; x.at ??= [[0.95, 1.6, 0.4], [-0.95, 1.6, 0.4], [0.95, 2.6, 0.4], [-0.95, 2.6, 0.4]][n % 4]; k = add(sect, x); reveal(x.enter.t + 0.45); }
  else if (sect === 'events') { x.t = ['snow', 'rain'].includes(x.type) ? 0 : localTime(); k = add(sect, x); reveal(x.t + 0.18); toast(`${x.t.toFixed(1)}초에 ‘${labelOf(sect, x)}’ 추가`, '', UNDO); }
  else { x.t = localTime(); x.gain ??= -6; k = add(sect, x); toast(`${x.t.toFixed(1)}초에 ‘${labelOf(sect, x)}’ 추가`, '', UNDO); }
  if (k && (pos || sect === 'texts' || sect === 'props')) placeAt(sect, k, pos); return k;
}
// Wait until the new element has a box, then move its centre under the pointer. Without a pointer, only pull it back inside the picture.
async function placeAt(sect, k, pos) {
  for (let i = 0; i < 200; i++) {
    await new Promise((r) => setTimeout(r, 50)); if (app.sel?.k !== k) return; const e = getEngine(), b = e.hits().find((q) => q.sect === sect && q.k === k); if (!b) continue; const it = find({ sect, k }); if (b.on) return;
    if (it.enter && localTime() < it.enter.t + (it.enter.dur ?? 0.3)) { if (app.playing) return; continue; } const [W, H] = e.size, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, keep = (a, z, S) => (z - a > S * 0.94 ? S / 2 - (a + z) / 2 : Math.max(0, S * 0.03 - a) + Math.min(0, S * 0.97 - z)); let X, Y; if (pos) { X = pos.x * W; Y = pos.y * H; } else { X = cx + keep(b.x0, b.x1, W); Y = cy + (sect === 'props' && it.type !== 'image' ? 0 : keep(b.y0, b.y1, H)); if (Math.hypot(X - cx, Y - cy) < 2) return; } if (b.unit === null) { bind(sect, k, 'x').set(+(X / W).toFixed(3)); bind(sect, k, 'y').set(+(Y / H).toFixed(3)); } else { const at = it.at || defaultAt(it, sect); bind(sect, k, 'at').set([+(at[0] + (X - (b.x0 + b.x1) / 2) * b.unit).toFixed(3), +(at[1] - (Y - (b.y0 + b.y1) / 2) * b.unit).toFixed(3), at[2]]); } amend(); return;
  }
}

// ---- swap ------------------------------------------------------------------------------
export const canSwap = (s) => s && ['actors', 'props', 'events', 'sfx'].includes(s.sect);
export function startSwap(s = app.sel) { if (!canSwap(s)) return; if (app.sel?.k !== s.k) select(s.sect, s.k); app.swap = { ...s }; app.lib = { actors: 'char', props: 'image', events: 'fx', sfx: 'sound' }[s.sect]; if (s.sect === 'events') app.fxTab = 'events'; app.sheet = 'lib'; app.libOpen = true; renderAll(); }
export function setBrawler(k, v) {
  change(() => { const s = scene(), own = s.a.actors?.find((x) => x.id === k); if (own) { own.brawler = v; delete own.say; delete own.voiceSkin; if (!['win', 'lose', 'still'].includes(own.clip)) own.clip = 'win'; return; } const p = s.p, m = { main: 'brawler', left: 'left', right: 'right' }[k], i = +k.slice(1), o = s.o['actors:' + k]; if (m && p[m]) p[m] = v; else if (p.brawlers?.[i]) p.brawlers[i] = v; if (o) { const q = { ...o }; for (const z of ['clip', 'say', 'voiceSkin']) delete q[z]; s.o['actors:' + k] = q; } }, { panel: true }); commit();
}
export function replaceWith(k, item) {
  const { sect } = item, x = item.x, from = labelOf(sect, find({ sect, k })); if (sect === 'actors') setBrawler(k, x.brawler); else { const own = scene().a[sect]?.find((q) => q.id === k), keys = sect === 'events' ? ['type'] : sect === 'sfx' ? ['name', 'src', 'title'] : ['type', 'url', 'name', 'text', 'symbol']; for (const q of keys) if (x[q] !== undefined) bind(sect, k, q).set(x[q]); else if (own) change(() => { delete own[q]; }); }
  app.swap = null; app.sheet = 'insp'; refresh(); commit(); renderAll(); toast(`‘${from}’ → ‘${labelOf(sect, find({ sect, k }) || x)}’`, '', UNDO);
}

// ---- copy ------------------------------------------------------------------------------
const clean = (sect, x) => { const y = Object.fromEntries(Object.entries(x).filter(([k]) => !k.startsWith('_') && !['id', 'sayAuto', 'talk', 'voiced', 'off', 'del'].includes(k))); if (sect === 'actors') { const p = x.play[0]; y.clip = p.clip.startsWith('file:') ? p.clip : p.clip.slice(p.clip.indexOf('/') + 1); y.from = p.from; y.speed = p.speed; delete y.play; y.say = false; } return structuredClone(y); };
function paste1({ sect, x }, off) {
  const D = cscene().duration, y = structuredClone(x); if (y.on && !cscene().actors.some((a) => a.id === y.on)) { if (!cscene().actors[0]) return toast('말풍선을 달 캐릭터가 이 장면에 없습니다', 'bad'); y.on = cscene().actors[0].id; }
  if (off) { if (sect === 'captions') y.y = Math.max(0.05, (y.y ?? 0.79) - 0.09); else if (y.on) y.dy = (y.dy ?? 0) + 0.3; else if (sect !== 'events' && sect !== 'sfx') { const a = y.at || defaultAt(y, sect); y.at = [+(a[0] + (a[0] > 0.6 ? -0.35 : 0.35)).toFixed(3), +(a[1] + (sect === 'actors' ? 0 : 0.2)).toFixed(3), +(a[2] + 0.05).toFixed(3)]; } else y.t = Math.min(D - 0.05, (y.t ?? 0) + 0.2); }
  if (y.enter) y.enter.t = Math.min(y.enter.t, D - 0.3); const k = add(sect, y); reveal((y.enter?.t ?? 0) + 0.4); return k;
}
export function duplicate(s = app.sel) { const x = s && find(s); if (!x) return; paste1({ sect: s.sect, x: clean(s.sect, x) }, true); toast(`‘${labelOf(s.sect, x)}’ 복제`, '', UNDO); }
// The marker replaces whatever was on the system clipboard, so an old picture there is not pasted instead.
const mark = () => navigator.clipboard?.writeText('STAGEKIT').catch(() => {});
export function copyItem(s = app.sel, cut) { const x = s && find(s); if (!x) return false; app.clip = { sect: s.sect, x: clean(s.sect, x), from: cut ? null : scene().id }; mark(); if (!cut) toast(`‘${labelOf(s.sect, x)}’ 복사. 다른 장면에서도 붙여넣을 수 있습니다`); return true; }
export function pasteItem() { const c = app.clip; if (c?.scene) return pasteScene(); if (!c) return; const k = paste1(c, c.from === scene().id); if (k) toast(`‘${labelOf(c.sect, find({ sect: c.sect, k }) || c.x)}’ 붙여넣기`, '', UNDO); }
export function copyScene(cut) { app.clip = { scene: structuredClone(scene()) }; mark(); if (!cut) toast(`${app.i + 1}번 장면 복사. Ctrl+V로 붙여넣습니다`); }
export function pasteScene() { const n = structuredClone(app.clip?.scene); if (!n) return; n.id = uid(); const at = app.i + 1; change((P) => P.scenes.splice(at, 0, n)); refresh(); goScene(at); app.clipPick = true; commit(); toast(`${at + 1}번 자리에 장면 붙여넣기`, '', UNDO); }
export const hide = (s = app.sel) => { const x = s && find(s); if (!x) return; change(() => { const own = scene().a[s.sect]?.find((q) => q.id === s.k), v = !x.off; if (own) v ? (own.off = true) : delete own.off; else { const o = scene().o, id = `${s.sect}:${s.k}`; o[id] = { ...o[id] }; v ? (o[id].off = true) : delete o[id].off; } }, { panel: true }); commit(); };
export function order(d, s = app.sel) { const x = s && find(s); if (!x) return; const a = x.at || defaultAt(x, s.sect); bind(s.sect, s.k, 'at').set([a[0], a[1], +Math.max(-5, Math.min(3, a[2] + d * 0.35)).toFixed(3)]); commit(); renderAll(); }
export function nudge(dx, dy) { const s = app.sel, x = s && find(s); if (!x || s.sect === 'events' || s.sect === 'sfx') return false; if (s.sect === 'captions') { bind(s.sect, s.k, 'x').set(+Math.max(0, Math.min(1, (x.x ?? 0.5) + dx * 0.2)).toFixed(3)); bind(s.sect, s.k, 'y').set(+Math.max(0, Math.min(1, (x.y ?? 0.79) - dy * 0.2)).toFixed(3)); } else if (x.on) { bind(s.sect, s.k, 'dx').set(+((x.dx ?? 0.35) + dx * (x.side === 'left' ? -1 : 1)).toFixed(3)); bind(s.sect, s.k, 'dy').set(+((x.dy ?? 0) + dy).toFixed(3)); } else { const a = x.at || defaultAt(x, s.sect); bind(s.sect, s.k, 'at').set([+(a[0] + dx).toFixed(3), +(a[1] + dy).toFixed(3), a[2]]); } return true; }
export function removeGroup(sects) { const L = sects.flatMap((q) => cscene().all[q].map((x) => [q, x._k])); if (!L.length) return; for (const [q, k] of L) remove(q, k, { quiet: true, hold: true }); refresh(); commit(); renderAll(); toast(`${KIND[sects[0]][0]} ${L.length}개 삭제`, '', UNDO); }
export function restoreAll() { change(() => { const o = scene().o; for (const k of Object.keys(o)) if (o[k]?.del) { o[k] = { ...o[k] }; delete o[k].del; if (!Object.keys(o[k]).length) delete o[k]; } }, { panel: true }); commit(); toast('템플릿에서 지운 항목을 되살렸습니다', '', UNDO); }

// ---- menus -------------------------------------------------------------------------------
export function itemMenu(at, s = app.sel) {
  if (s && (app.sel?.k !== s.k || app.sel?.sect !== s.sect)) select(s.sect, s.k); const x = s && find(s); if (!x) return; const flat = ['events', 'sfx', 'captions'].includes(s.sect) || x.on;
  menu(at, [canSwap(s) && { icon: 'swap', label: '교체', kbd: 'R', fn: () => startSwap(s) }, { icon: 'copy', label: '복제', kbd: 'Ctrl D', fn: () => duplicate(s) }, { icon: 'paste', label: '복사', kbd: 'Ctrl C', fn: () => copyItem(s) }, { icon: 'cut', label: '잘라내기', kbd: 'Ctrl X', fn: () => { copyItem(s, true); remove(s.sect, s.k); } }, !flat && '-', !flat && { icon: 'front', label: '앞으로 가져오기', kbd: ']', fn: () => order(1, s) }, !flat && { icon: 'back', label: '뒤로 보내기', kbd: '[', fn: () => order(-1, s) }, '-', { icon: x.off ? 'eye' : 'eyeoff', label: x.off ? '다시 보이기' : '숨기기', kbd: 'H', fn: () => hide(s) }, { icon: 'trash', label: '삭제', kbd: 'Delete', del: true, fn: () => remove(s.sect, s.k) }]);
}
const go = (lib) => () => { app.lib = lib; app.libOpen = true; app.sheet = 'lib'; app.swap = null; renderAll(); };
export const canvasMenu = (at) => menu(at, [{ icon: 'brush', label: '스타일 바꾸기', fn: go('style') }, { icon: 'paste', label: '붙여넣기', kbd: 'Ctrl V', disabled: !app.clip, fn: pasteItem }, '-', { icon: 'user', label: '캐릭터 추가', fn: go('char') }, { icon: 'image', label: '이미지·소품 추가', fn: go('image') }, { icon: 'text', label: '글자 추가', fn: go('text') }, { icon: 'fx', label: '효과 추가', fn: go('fx') }, { icon: 'bg', label: '배경 바꾸기', fn: go('bg') }]);

export async function addImageFiles(files, pos) { let n = 0; for (const f of files) { if (!/^image\//.test(f.type)) continue; const url = await storeFile(f); useItem({ sect: 'props', x: { type: 'image', url, name: f.name.replace(/\.\w+$/, ''), height: 1 } }, files.length === 1 ? pos : undefined); n++; } return n; }
export const pickImages = async () => { const L = await pickFile('image/*', true); if (L.length) await addImageFiles(L); return L.length; };
export const nameOf = fk.nameOf;
