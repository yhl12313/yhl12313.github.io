// State, history, render loop and playback.
import { createEngine, resolver } from '../engine/engine.js';
import { h, toast, icon, iconBtn, btn, menu, closeMenu, dropUndo } from './ui.js';
import { db } from './store.js';
import * as fk from './fankit.js';
import { TIERS } from '../engine/worlds.js';
import { loadVoices } from './voices.js';
import { initFonts, ensureFont, fonts, setBase, OFFICIAL } from './fonts.js';
import { compile, newProject, newScene, setPath, getPath, decode, check, uid, isEmpty, isWide, LOOKS } from './compile.js';
import { initAI, aiButton } from './ai.js';
import * as au from './audio.js';
import { LIB, renderLibrary, registerFonts, loadExtraFonts, refreshFiles, use, addPack } from './library.js';
import { packReady } from './pack.js';
import { renderInspector } from './inspector.js';
import { useItem, duplicate, startSwap, canSwap, itemMenu, canvasMenu, addImageFiles, storeFile, UNDO } from './ops.js';
import { exportModal, projectMenu, share, openJSON, fileUrl, keepProject } from './share.js';
import { initKeys, helpModal } from './keys.js';
import { labelOf, RATIO } from './names.js';
import { initTimeline, renderTimeline, tickTimeline } from './timeline.js';

export const $ = (s) => document.querySelector(s);
export const app = { P: null, story: null, i: 0, sel: null, lib: 'char', libOpen: true, sheet: 'lib', swap: null, clip: null, clipPick: false, drag: null, fxTab: 'events', T: 0, playing: false, loopScene: false, muted: false, guide: false, busy: false, progress: new Map() };
let engine, dirty = true, need = false, past = [], future = [], snap = '', sound = null, soundKey = '', startAt = 0, startT = 0;
export const getEngine = () => engine;

// ---- editing -----------------------------------------------------------------
export const scene = () => app.P.scenes[app.i], cscene = () => app.story.scenes[app.i];
let histT, saveT, ref = false;
export function change(fn, { panel = false } = {}) { fn(app.P); if (panel) ref = true; if (!need) { need = true; queueMicrotask(refresh); } clearTimeout(histT); histT = setTimeout(commit, 350); }
export function commit() { clearTimeout(histT); const s = JSON.stringify(app.P); if (s === snap) return; dropUndo(); if (snap) { past.push(snap); if (past.length > 120) past.shift(); future = []; } snap = s; clearTimeout(saveT); saveT = setTimeout(() => store(snap), 500); histButtons(); }
// Every piece of work is kept by itself. Automatic copies are pruned, ones the user saved never are.
async function store(s) { const P = JSON.parse(s); await db.set('projects', 'current', P); try { sessionStorage.setItem('sk-open', '1'); } catch { /* private mode */ } if (isEmpty(P) || !P.id) return; const k = 'p:' + P.id, old = await db.get('projects', k); await db.set('projects', k, { ...P, at: Date.now(), auto: old ? !!old.auto : true }); if (old) return; const L = (await db.all('projects')).filter(([q, v]) => q.startsWith('p:') && v.auto).sort((a, b) => b[1].at - a[1].at); for (const [q] of L.slice(20)) db.del('projects', q); }
// Fold the current state into the last step, so "add" and "put it where it was dropped" undo together.
export function amend() { clearTimeout(histT); snap = JSON.stringify(app.P); clearTimeout(saveT); saveT = setTimeout(() => store(snap), 500); }
function histButtons() { const u = $('#undo'), r = $('#redo'); if (u) { u.disabled = !past.length; r.disabled = !future.length; } }
function restore(s) { snap = s; app.P = JSON.parse(s); app.i = Math.min(app.i, app.P.scenes.length - 1); ref = true; app.swap = null; dropUndo(); refresh(); histButtons(); titleSync(); store(s); }
export const undo = () => { commit(); if (!past.length) return; future.push(snap); restore(past.pop()); }, redo = () => { if (!future.length) return; past.push(snap); restore(future.pop()); };
export function load(P, { fresh } = {}) { commit(); if (fresh) { past = []; future = []; snap = ''; } stop(); app.P = P; app.i = 0; app.sel = null; app.swap = null; app.T = 0; refresh(); goScene(0); commit(); titleSync(); }

// Swap in a whole project as one undo step, staying on the same scene.
export function replace(P) { commit(); if (app.playing) stop(); app.P = P; app.i = Math.min(app.i, P.scenes.length - 1); app.sel = null; app.swap = null; refresh(); goScene(app.i); commit(); titleSync(); }

export function refresh() {
  need = false; const P = app.P; setBase(P.font && fonts.some((f) => f.id === P.font && f.ready) ? P.font : ''); app.story = compile(P); engine.setStory(app.story, P.look); if (app.T > app.story.duration) app.T = Math.max(0, app.story.duration - 0.01); if (app.sel && !find(app.sel)) app.sel = null; dirty = true; wantClips(); wantVoices(); wantFonts();
  const k = JSON.stringify([app.story.cues, app.story.duration, P.audio]); if (k !== soundKey) { soundKey = k; sound = null; if (app.playing) remix(); } renderTimeline(); if (ref) { ref = false; renderAll(); } ratioSync(); resize();
}
export function resound() { sound = null; soundKey = ''; refresh(); }
export const find = (s) => app.story?.scenes[app.i]?.all[s.sect]?.find((x) => x._k === s.k);
export function select(sect, k) { app.sel = sect ? { sect, k } : null; if (sect) app.clipPick = false; if (app.swap && app.swap.k !== k) app.swap = null; renderAll(); renderTimeline(); dirty = true; }
// A bound value on an element: template elements store the difference, added elements are edited directly.
export function bind(sect, k, path, def) {
  const own = () => scene().a[sect]?.find((x) => x.id === k), key = `${sect}:${k}`;
  return { get: () => { const x = find({ sect, k }), v = x && getPath(x, path); return v === undefined ? (typeof def === 'function' ? def(x) : def) : v; }, set: (v) => change(() => { const s = scene(), o = own(); if (o) setPath(o, path, v); else { s.o[key] = { ...s.o[key] }; s.o[key][path] = v; } }), done: commit, own: () => !own() && scene().o[key]?.[path] !== undefined, reset: () => { change(() => { const o = scene().o[key]; if (o) { delete o[path]; if (!Object.keys(o).length) delete scene().o[key]; } }); commit(); } };
}
export const bindScene = (path, def) => ({ get: () => { const v = scene().o.scene?.[path]; return v === undefined ? (typeof def === 'function' ? def() : def) : v; }, set: (v) => change(() => { scene().o.scene = { ...scene().o.scene, [path]: v }; }), done: commit, own: () => scene().o.scene?.[path] !== undefined, reset: () => { change(() => { delete scene().o.scene[path]; }); commit(); } });
export const bindP = (path, def) => ({ get: () => getPath(app.P, path) ?? def, set: (v) => change((P) => setPath(P, path, v)), done: commit, own: () => def !== undefined && getPath(app.P, path) !== undefined && getPath(app.P, path) !== def, reset: () => { change((P) => setPath(P, path, undefined)); commit(); } });
export const bindParam = (path, def) => ({ get: () => getPath(scene().p, path) ?? def, set: (v) => change(() => setPath(scene().p, path, v)), done: commit });
// Added things are taken out of the list; template things are flagged, because the template would bring them back.
export function remove(sect, k, { quiet, hold } = {}) {
  const x = find({ sect, k }), nm = x && labelOf(sect, x); if (app.sel?.k === k) app.sel = null; if (app.swap?.k === k) app.swap = null;
  change(() => { const s = scene(), L = s.a[sect]; if (L?.some((q) => q.id === k)) s.a[sect] = L.filter((q) => q.id !== k); else s.o[`${sect}:${k}`] = { ...s.o[`${sect}:${k}`], del: true }; }, { panel: true });
  if (hold) return; refresh(); commit(); if (!quiet && nm) toast(`‘${nm}’ 삭제`, '', UNDO);
}
export function add(sect, x) { const id = 'n' + uid(); change(() => { (scene().a[sect] ??= []).push({ ...x, id }); }); refresh(); select(sect, id); commit(); return id; }
export const saveNow = () => { commit(); if (isEmpty(app.P)) return toast('아직 보관할 내용이 없습니다'); keepProject(); };
export function goScene(i, { keep } = {}) { app.i = Math.max(0, Math.min(app.P.scenes.length - 1, i)); app.sel = null; app.swap = null; if (!keep) { const s = app.story.scenes[app.i]; if (app.playing) stop(); seek(s.start + Math.min(s.duration * 0.72, s.duration - 0.25)); } renderAll(); renderTimeline(); }
export function addScene(t, p, at = app.i + 1) { change((P) => P.scenes.splice(at, 0, newScene(t, p))); refresh(); goScene(at); commit(); }
export function moveScene(from, to) { if (to < 0 || to >= app.P.scenes.length || from === to) return; change((P) => P.scenes.splice(to, 0, P.scenes.splice(from, 1)[0])); refresh(); goScene(to); commit(); }
export const localTime = () => +(Math.max(0, Math.min(cscene().duration - 0.05, app.T - cscene().start))).toFixed(2);

// ---- sources -------------------------------------------------------------------
const failed = new Set(); let clipT;
function wantClips() { const L = app.story.clips.filter((c) => !fk.clips[c] && fk.clipState(c) === 'none' && !failed.has(c)), cur = cscene()?.actors.flatMap((a) => a.play.map((p) => p.clip)) || []; L.sort((a, b) => cur.includes(b) - cur.includes(a)); for (const id of L.slice(0, 3)) { app.progress.set(id, { stage: 'download', done: 0 }); status(); fk.loadClip(id, (p) => { app.progress.set(id, p); status(); }).then(() => { dirty = true; }).catch((e) => { failed.add(id); toast(e.message, 'bad'); }).finally(() => { app.progress.delete(id); status(); clearTimeout(clipT); clipT = setTimeout(() => { wantClips(); if (app.sel?.sect === 'actors') renderInspector(); }, 30); }); } wantHD(); }
// Originals (17-75 MB each, a few up to 860) follow on their own, three at a time, the scene on screen first. The Fan Kit is slow at times: a broken download starts again later. A character that left the video stops downloading.
let hdT; const hdNow = new Map(), hdBad = new Set(), hdTry = new Map(), hdLater = new Set(), saver = () => !!navigator.connection?.saveData || navigator.connection?.type === 'cellular';
export const hdProgress = (id) => hdNow.get(id);
export const hdState = (id) => (hdNow.has(id) ? 'now' : saver() || hdBad.has(id) ? 'off' : 'wait');
function wantHD() { clearTimeout(hdT); if (saver()) return; hdT = setTimeout(() => {
  const L = app.story.clips; for (const id of hdNow.keys()) if (!L.includes(id)) fk.stopHD(id); if (app.busy || app.progress.size) return wantHD();
  const cur = cscene()?.actors.flatMap((a) => a.play.map((p) => p.clip)) || [], next = L.filter((c) => fk.needsHD(c) && !hdNow.has(c) && !hdBad.has(c) && !hdLater.has(c)).sort((a, b) => cur.includes(b) - cur.includes(a));
  const panel = () => { if (app.sel?.sect === 'actors') renderInspector(); }; const show = () => { const L = [...hdNow]; app.hd = L.length ? { id: L[0][0], p: L[0][1], more: L.length - 1 } : null; status(); };
  for (const id of next.slice(0, Math.max(0, 3 - hdNow.size))) { hdNow.set(id, { stage: 'download', done: 0 }); show(); panel();
  fk.loadHD(id, (p) => { hdNow.set(id, p); show(); }).catch((e) => { if (e.stopped) return; const n = (hdTry.get(id) || 0) + 1; hdTry.set(id, n); if (n < 5) { hdLater.add(id); setTimeout(() => { hdLater.delete(id); wantHD(); }, 3000 * 2 ** n); return; } hdBad.add(id); toast(`${clipName(id)} 원본을 받지 못해 가벼운 화질로 보입니다`, 'bad'); }).finally(() => { hdNow.delete(id); show(); dirty = true; panel(); wantHD(); }); }
}, 700); }
export const retryClips = () => { failed.clear(); hdBad.clear(); hdTry.clear(); wantClips(); };
const askedV = new Set(); function wantVoices() { for (const c of app.story.voices) if (!askedV.has(c.url)) { askedV.add(c.url); au.loadVoice(c.url).then(() => change(() => {})).catch(() => {}); } }
const askedF = new Set(); function wantFonts() { const used = new Set([app.P.font, ...app.story.scenes.flatMap((s) => [...s.texts, ...s.captions].map((t) => t.font)), ...app.story.scenes.map((s) => LOOKS[s.look].font)]); for (const id of used) if (OFFICIAL.some((o) => o.id === id) && !fonts.find((f) => f.id === id)?.ready && !askedF.has(id)) { askedF.add(id); ensureFont(id).then(() => fontsChanged()).catch((e) => { askedF.delete(id); toast(e.message, 'bad'); }); } }
export const missingFonts = () => [...new Set([app.P.font, ...app.story.scenes.flatMap((s) => [...s.texts, ...s.captions].map((t) => t.font))].filter((id) => id && !fonts.some((f) => f.id === id)))].map((x) => x.replace(/^U-/, ''));
export function fontsChanged() { engine.fontsChanged(); ref = true; refresh(); }
const clipName = (id) => { const [k, w] = id.split('/'); return id.startsWith('file:') ? '내 이미지' : id.startsWith('rank:') ? `${TIERS[id.slice(5)]?.ko || ''} 티어` : `${fk.nameOf(k)}${w === 'win' ? ' 승리' : w === 'lose' ? ' 패배' : ''}`; };
function status() { const e = $('#status'), L = [...app.progress.entries()], big = !L.length && app.hd; if (big) L.push([app.hd.id, app.hd.p]); if (!L.length) { e.hidden = true; return; } e.hidden = false; const [id, p] = L[0]; e.textContent = `${clipName(id)} ${big ? '고화질 원본 ' : ''}${p.stage === 'frames' ? `프레임 정리 ${Math.round((p.done / p.total) * 100)}%` : `받는 중 ${(p.done / 1e6).toFixed(big ? 0 : 1)}${big && p.total ? `/${(p.total / 1e6).toFixed(0)}` : ''}MB`}${L.length > 1 || (big && app.hd.more) ? ` 외 ${big ? app.hd.more : L.length - 1}개` : ''}`; }

// ---- playback --------------------------------------------------------------------
let mixing = null; export async function getSound() { const key = soundKey; if (sound?.key === key) return sound; if (mixing?.key === key) return mixing.p; const p = au.mix(app.story, app.P.audio).then((m) => { const s = { ...m, key, buffer: au.toBuffer(m) }; if (key === soundKey) sound = s; if (m.fail.length) toast(m.fail[0], 'bad'); return s; }).finally(() => { if (mixing?.key === key) mixing = null; }); mixing = { key, p }; return p; }
async function remix() { const s = await getSound(); if (app.playing && s.key === soundKey) { startT = clock(); startAt = au.playFrom(s.buffer, startT); } }
const clock = () => startT + Math.max(0, au.audioCtx().currentTime - startAt);
export async function play() { if (app.playing || app.busy) return; const c = au.audioCtx(); if (c.state !== 'running') await Promise.race([c.resume(), new Promise((r) => setTimeout(r, 400))]); au.setMuted(app.muted); if (app.T >= app.story.duration - 0.05) app.T = 0; const s = await getSound(); app.playing = true; startT = app.T; startAt = au.playFrom(s.buffer, startT); playButton(); }
export function stop() { if (!app.playing) return; app.T = Math.min(clock(), app.story.duration - 0.001); app.playing = false; au.stop(); playButton(); dirty = true; renderAll(); renderTimeline(); }
export const togglePlay = () => (app.playing ? stop() : play());
export function seek(t) { app.T = Math.max(0, Math.min(app.story ? app.story.duration - 0.001 : 0, t)); if (app.playing) { startT = app.T; startAt = au.playFrom(sound.buffer, app.T); } dirty = true; follow(); }
function follow() { if (!app.story) return; const [i] = engine.where(app.T); if (i !== app.i) { app.i = i; app.sel = null; app.swap = null; if (!app.playing) renderAll(); renderTimeline(); } }
function playButton() { const b = $('#play'); b.replaceChildren(icon(app.playing ? 'pause' : 'play', 20)); b.setAttribute('aria-label', app.playing ? '일시정지' : '재생'); }

// ---- draw loop ---------------------------------------------------------------------
let scale = 1, slow = 0, last = 0, moving = false;
export function resize() { if (app.busy || !app.P) return; const box = $('#view'), [w, ht] = app.P.size, W = box.clientWidth - 24, H = box.clientHeight - 24; if (W < 40 || H < 40) return; const k = Math.min(W / w, H / ht), c = $('#frame'); c.style.width = `${Math.round(w * k)}px`; c.style.height = `${Math.round(ht * k)}px`; const q = Math.min(1, k * 2) * (app.playing ? scale : 1), a = Math.max(2, Math.round((w * q) / 2) * 2), b = Math.max(2, Math.round((ht * q) / 2) * 2); engine.resize(a, b); engine.setQuality(app.playing ? Math.max(640, b) : 0); dirty = true; } // drawn at twice the size it is shown; a still picture uses every pixel of the original
async function loop() {
  for (;;) {
    await new Promise((r) => (document.hidden ? setTimeout(r, 300) : requestAnimationFrame(r))); if (app.busy || !app.story) continue; if (moving !== app.playing) { moving = app.playing; slow = 0; resize(); }
    if (app.playing) { let t = clock(); const s = cscene(), end = app.loopScene ? s.start + s.duration : app.story.duration; if (t >= end - 0.004) { t = app.loopScene ? s.start : 0; app.T = t; startT = t; if (sound) startAt = au.playFrom(sound.buffer, t); } app.T = t; follow(); dirty = true; tickTimeline(); }
    if (!dirty) continue; dirty = false; const a = performance.now(); try { await engine.draw(app.T); } catch (e) { console.error(e); if (performance.now() - last > 5000) { last = performance.now(); toast(`화면을 그리지 못했습니다: ${e.message}`, 'bad'); } } if (!app.playing) tickTimeline(); overlay();
    if (app.playing) { const d = performance.now() - a; slow = d > 30 ? slow + 1 : Math.max(0, slow - 0.5); if (slow > 14 && scale > 0.5) { scale *= 0.8; slow = 0; resize(); } }
  }
}
export const redraw = () => { dirty = true; };

// ---- direct manipulation on the canvas ------------------------------------------------
// The box and its toolbar are kept and moved, never rebuilt: a press must land on the same button it started on.
let boxE, hovE, octE, octKey = '', hov = null, dragging = false;
const put = (e, b, k) => { e.hidden = !b; if (b) Object.assign(e.style, { left: `${b.x0 * k}px`, top: `${b.y0 * k}px`, width: `${(b.x1 - b.x0) * k}px`, height: `${(b.y1 - b.y0) * k}px` }); };
function overlay() {
  const o = $('#overlay'), f = $('#frame'), k = f.clientWidth / engine.size[0]; if (!boxE) { boxE = h('div.box', {}, h('i.grip', { title: '끌어서 크기 조절' })); hovE = h('div.hover'); octE = h('div.octx', { role: 'toolbar', 'aria-label': '선택한 소스' }); o.append(h('div.safe', {}, h('span', {}, '쇼츠 화면 버튼이 가리는 영역(대략)')), hovE, boxE, octE); }
  o.firstChild.hidden = !app.guide || isWide(app.P); blankHint(); const s = app.playing || app.busy ? null : app.sel, H = engine.hits(), of = (q) => q && H.find((x) => x.sect === q.sect && x.k === q.k), b = of(s), hb = !app.playing && hov && !(s && s.k === hov.k && s.sect === hov.sect) && of(hov); put(boxE, b, k); put(hovE, hb, k); octE.hidden = !b || dragging; if (octE.hidden) return;
  const key = s.sect + s.k + app.i; if (key !== octKey) { octKey = key; const B = (ic, label, fn, cls = '', word) => h('button', { type: 'button', class: cls + (word ? '' : ' i'), title: label, 'aria-label': label, onclick: fn }, icon(ic, 17), word && h('span', {}, word)); octE.replaceChildren(...[canSwap(s) && B('swap', '교체 (R)', () => startSwap(app.sel), '', '교체'), (s.sect === 'texts' || s.sect === 'captions') && B('font', '서체 고르기', () => { app.lib = 'font'; app.libOpen = true; app.sheet = 'lib'; renderAll(); }, '', '서체'), B('copy', '복제 (Ctrl+D)', () => duplicate(app.sel)), B('trash', '삭제 (Delete)', () => remove(app.sel.sect, app.sel.k), 'del'), B('more', '더 보기', (e) => itemMenu(e.currentTarget))].filter(Boolean)); }
  const v = $('#view'), fx = f.offsetLeft, fy = f.offsetTop, w = octE.offsetWidth, ht = octE.offsetHeight, x = ((b.x0 + b.x1) / 2) * k - w / 2, up = b.y0 * k - ht - 10, dn = b.y1 * k + 14, y = up + fy >= 8 ? up : dn + fy + ht < v.clientHeight - 8 ? dn : Math.max(8 - fy, b.y0 * k + 10); octE.style.transform = `translate(${Math.round(Math.max(8 - fx, Math.min(v.clientWidth - fx - w - 8, x)))}px, ${Math.round(y)}px)`;
}
// What an empty artboard says. It disappears with the first thing placed on it and is never part of the video.
let hintE, hintKey = '';
function blankHint() {
  const s = cscene(), on = !app.playing && !app.busy && s._t === 'blank' && !['actors', 'props', 'texts', 'captions', 'events'].some((k) => s.all[k].length) && !scene().o.scene?.['bg.mode'], key = on ? 'on' + (app.resume?.title || '') + (app.P.scenes.length > 1) : ''; if (key === hintKey) return; hintKey = key; hintE?.remove(); if (!on) return; const go = (lib) => () => { app.lib = lib; app.libOpen = true; app.sheet = 'lib'; renderAll(); };
  hintE = h('div.blank', {}, h('p', {}, '빈 대지'), h('small', {}, '소스를 누르거나 여기로 끌어다 놓으세요'), h('div', {}, btn('캐릭터 놓기', go('char'), { icon: 'user', class: 'sm' }), btn('템플릿 보기', go('tpl'), { icon: 'scene', class: 'sm' })), app.resume && app.P.scenes.length < 2 && btn(`이어서 하기: ${app.resume.title.slice(0, 14)}`, () => { const r = app.resume; app.resume = null; load({ ...check(r), id: r.id }); toast('이전 작업을 열었습니다'); }, { icon: 'reset', class: 'sm quiet' })); hintE.addEventListener('pointerdown', (e) => e.stopPropagation()); $('#overlay').append(hintE);
}
const SIZE = { texts: 'size', captions: 'size', actors: 'height', props: 'scale' };
const at = (e) => { const r = $('#frame').getBoundingClientRect(), k = engine.size[0] / r.width; return [(e.clientX - r.left) * k, (e.clientY - r.top) * k]; };
const hitAt = (e) => { const [x, y] = at(e); return engine.hits().find((q) => x >= q.x0 - 6 && x <= q.x1 + 6 && y >= q.y0 - 6 && y <= q.y1 + 6); };
function initCanvas() {
  const f = $('#frame'), view = $('#view'); let d = null;
  f.addEventListener('contextmenu', (e) => { e.preventDefault(); if (app.busy || e.target.closest('.octx')) return; stop(); const b = hitAt(e), p = { x: e.clientX, y: e.clientY }; if (b) { app.sheet = 'insp'; itemMenu(p, { sect: b.sect, k: b.k }); } else canvasMenu(p); });
  f.addEventListener('dblclick', (e) => { const b = hitAt(e); if (b && (b.sect === 'texts' || b.sect === 'captions')) { const t = $('#insp textarea'); t?.focus(); t?.select(); } });
  f.addEventListener('pointerleave', () => { if (hov) { hov = null; dirty = true; } });
  view.addEventListener('pointerdown', (e) => { if (e.target === view && !app.busy && app.sel) select(null); });
  let depth = 0; const over = (on) => view.classList.toggle('dropping', on); const files = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
  view.addEventListener('dragenter', (e) => { if (!app.drag && !files(e)) return; depth++; view.dataset.drop = app.drag ? (app.swap ? '놓으면 교체됩니다' : '놓은 자리에 추가됩니다') : '이미지는 놓은 자리에, 서체는 바로 적용됩니다'; over(true); }); view.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) over(false); });
  view.addEventListener('drop', async (e) => { depth = 0; over(false); if (app.busy) return; const r = f.getBoundingClientRect(), pos = { x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) }; if (app.drag) { e.preventDefault(); e.stopPropagation(); const it = app.drag; app.drag = null; stop(); use(it, pos); } else if (files(e)) { e.preventDefault(); e.stopPropagation(); await takeFiles([...e.dataTransfer.files], pos); } });
  addEventListener('dragend', () => { depth = 0; over(false); });
  f.addEventListener('pointerdown', (e) => {
    if (e.button || app.busy || e.target.closest('.octx')) return; if (app.playing) return stop(); const r = f.getBoundingClientRect(), k = engine.size[0] / r.width, x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k, H = engine.hits(); f.focus({ preventScroll: true });
    if (e.target.classList.contains('grip') && app.sel) { const b = H.find((q) => q.sect === app.sel.sect && q.k === app.sel.k), v = curSize(app.sel); if (b) d = { grip: true, cx: (b.x0 + b.x1) / 2, cy: app.sel.sect === 'actors' || app.sel.sect === 'props' ? b.y1 : (b.y0 + b.y1) / 2, v, r0: 1, k, r }; d && (d.r0 = Math.max(8, Math.hypot(x - d.cx, y - d.cy))); }
    else { const b = H.find((q) => x >= q.x0 - 6 && x <= q.x1 + 6 && y >= q.y0 - 6 && y <= q.y1 + 6); if (!b) { if (app.sel) select(null); return; } app.sheet = 'insp'; if (app.sel?.k !== b.k || app.sel?.sect !== b.sect) select(b.sect, b.k); const it = find(app.sel); d = { b, x, y, k, r, from: b.unit === null ? [it.x ?? 0.5, it.y ?? cscene().capY] : b.on ? [it.dx ?? 0.35, it.dy ?? 0] : [...(it.at || defaultAt(it, b.sect))] }; }
    if (d) { f.setPointerCapture(e.pointerId); e.preventDefault(); }
  });
  f.addEventListener('pointermove', (e) => {
    if (!d) { if (app.playing || e.pointerType === 'touch') return; const b = e.target.closest('.octx') ? null : hitAt(e), k = b ? b.sect + b.k : ''; f.style.cursor = b ? 'move' : ''; if (k !== (hov ? hov.sect + hov.k : '')) { hov = b && { sect: b.sect, k: b.k }; dirty = true; } return; } const x = (e.clientX - d.r.left) * d.k, y = (e.clientY - d.r.top) * d.k; if (d.grip) { d.moved = dragging = true; const k = Math.max(0.1, Math.hypot(x - d.cx, y - d.cy) / d.r0), s = app.sel; if (s.sect === 'texts') bind(s.sect, s.k, 'fit').set(false); bind(s.sect, s.k, SIZE[s.sect]).set(+(d.v * k).toFixed(3)); return; }
    let dx = x - d.x, dy = y - d.y; if (Math.hypot(dx, dy) < 4 * d.k && !d.go) return; d.go = d.moved = dragging = true; if (e.shiftKey) Math.abs(dx) > Math.abs(dy) ? (dy = 0) : (dx = 0); const { sect, k } = app.sel, u = d.b.unit; if (u === null) { bind(sect, k, 'x').set(+Math.max(0, Math.min(1, d.from[0] + dx / engine.size[0])).toFixed(3)); bind(sect, k, 'y').set(+Math.max(0, Math.min(1, d.from[1] + dy / engine.size[1])).toFixed(3)); } else if (d.b.on) { const s = find(app.sel).side === 'left' ? -1 : 1; bind(sect, k, 'dx').set(+(d.from[0] + dx * u * s).toFixed(3)); bind(sect, k, 'dy').set(+(d.from[1] - dy * u).toFixed(3)); } else bind(sect, k, 'at').set([+(d.from[0] + dx * u).toFixed(3), +(d.from[1] - dy * u).toFixed(3), d.from[2]]);
  });
  const end = () => { dragging = false; dirty = true; if (d?.moved) { commit(); renderAll(); } d = null; }; f.addEventListener('pointerup', end); f.addEventListener('pointercancel', end);
}
import { styleOf, effectiveSize } from '../engine/text.js';
export const defaultAt = (it, sect) => (sect === 'texts' ? styleOf(it).at : [0, 0, 0]);
export const curSize = (s) => { const it = find(s); return s.sect === 'texts' ? effectiveSize(it) : s.sect === 'captions' ? it.size ?? 86 : s.sect === 'actors' ? it.height ?? 2.4 : it.scale ?? 1; };

// ---- shell ----------------------------------------------------------------------------
function renderRail() {
  const t = (id, label, ic, on, fn, cls = '') => h('button', { type: 'button', role: 'tab', class: cls, id: 'tab-' + id, 'aria-selected': String(on), tabIndex: on ? 0 : -1, onclick: fn }, icon(ic, 22), h('span', {}, label)), r = $('#rail'), key = [app.lib, app.libOpen, app.sheet, app.sel ? 1 : 0, innerWidth > 860].join(); if (r.dataset.key === key) return; r.dataset.key = key; const foc = r.contains(document.activeElement);
  r.replaceChildren(t('insp', app.sel ? '편집' : '장면', app.sel ? 'more' : 'scene', app.sheet === 'insp', () => { app.sheet = 'insp'; renderAll(); }, 'only-m'), ...LIB.map(([id, label, ic]) => t(id, label, ic, app.lib === id && app.libOpen && (innerWidth > 860 || app.sheet === 'lib'), () => { if (app.lib === id && app.libOpen && app.sheet === 'lib') { if (innerWidth > 860) app.libOpen = false; } else { app.lib = id; app.libOpen = true; if (id === 'font') loadExtraFonts(); } app.swap = null; app.sheet = 'lib'; renderAll(); }))); if (foc) r.querySelector('[aria-selected=true]')?.focus();
}
export function renderAll() { if (!app.story) return; const a = $('#app'); a.dataset.sheet = app.sheet; a.classList.toggle('nolib', !app.libOpen); renderRail(); renderLibrary(); renderInspector(); dirty = true; }
app.redrawPanels = () => { renderInspector(); };
function titleSync() { const t = $('#title'); if (t && document.activeElement !== t) t.value = app.P.title || ''; }
const themeIcon = () => (document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon');
// Templates lay themselves out again for the new shape; only values the user moved by hand stay put.
function setRatio(v) { if (app.P.size.join('x') === v) return; change((P) => { P.size = v.split('x').map(Number); }, { panel: true }); refresh(); commit(); }
function ratioSync() { const v = app.P.size.join('x'); for (const b of document.querySelectorAll('#ratio button')) b.setAttribute('aria-pressed', String(b.dataset.v === v)); const g = $('#guideb'); if (g) g.disabled = isWide(app.P); }
function topBar() {
  const logo = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); logo.setAttribute('viewBox', '0 0 32 32'); logo.setAttribute('width', 26); logo.setAttribute('height', 26); logo.setAttribute('aria-hidden', 'true'); for (const [d, o] of [['M13 3h6l7 21H6z', 1], ['M6 24a10 3.5 0 0 0 20 0a10 3.5 0 0 0-20 0z', 0.35]]) { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); p.setAttribute('fill', 'currentColor'); p.setAttribute('opacity', o); logo.append(p); }
  const title = h('input', { id: 'title', type: 'text', maxlength: '80', 'aria-label': '영상 제목', placeholder: '영상 제목', oninput: (e) => change((P) => { P.title = e.target.value; }), onchange: commit, onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); } }), H = (k, l, fn) => { const b = iconBtn(k, l, fn); b.id = k; return b; };
  $('#top').append(h('div.logo', {}, logo, h('strong', {}, 'STAGEKIT'), h('small', {}, '비공식 팬 도구')), title, iconBtn('folder', '프로젝트', (e) => projectMenu(e.currentTarget)), h('span.grow'), H('undo', '되돌리기 (Ctrl+Z)', undo), H('redo', '다시 실행 (Ctrl+Shift+Z)', redo), iconBtn(themeIcon(), '밝은 화면/어두운 화면', (e) => { const r = document.documentElement, v = r.dataset.theme === 'dark' ? 'light' : 'dark'; r.dataset.theme = v; try { localStorage.setItem('sk-theme', v); } catch { /* private mode */ } e.currentTarget.replaceChildren(icon(themeIcon())); }, { class: 'hide-m' }), iconBtn('keys', '단축키 (?)', helpModal, { class: 'hide-m' }), aiButton(), btn('공유', share, { icon: 'share', class: 'hide-m' }), btn('내보내기', exportModal, { class: 'key' })); titleSync();
}
const FONT = /\.(ttf|otf|ttc|otc|woff2?)$/i;
async function takeFiles(L, pos) { const J = L.find((f) => /\.json$/i.test(f.name)); if (J) return openJSON(J); const Z = L.find((f) => /\.zip$/i.test(f.name)); if (Z) return addPack(Z); const F = L.filter((f) => FONT.test(f.name)), A = L.filter((f) => /^audio\//.test(f.type)); let n = F.length + A.length; if (F.length) { app.lib = 'font'; app.libOpen = true; await registerFonts(F); renderAll(); } for (const f of A) useItem({ sect: 'sfx', x: { src: await storeFile(f), title: f.name.replace(/\.\w+$/, '') } }); n += await addImageFiles(L, pos); refreshFiles(); if (!n && L.length) toast('이미지, 서체(TTF, OTF, TTC, WOFF), 소리, 프로젝트(JSON) 파일을 넣을 수 있습니다', 'bad'); }

async function boot() {
  try { engine = createEngine($('#c')); } catch (e) { $('#boot').textContent = 'WebGL2를 쓸 수 없는 브라우저입니다. 최신 Chrome이나 Edge에서 열어 주세요.'; return; }
  resolver.url = fileUrl; engine.setClips(fk.clips); await fk.loadBrawlers(); await loadVoices(); let P = null; const hash = location.hash.slice(1);
  if (hash.startsWith('p=')) { try { P = await decode(hash.slice(2)); app.shared = true; } catch (e) { toast('공유 링크를 읽지 못했습니다. 새 영상으로 시작합니다', 'bad'); } history.replaceState(null, '', location.pathname); }
  // A reload keeps the open work. A new visit starts on an empty artboard and offers the last one.
  let again = false; try { again = sessionStorage.getItem('sk-open') === '1'; } catch { /* private mode */ }
  if (!P) { const s = await db.get('projects', 'current'); if (s?.scenes) try { const q = { ...check(s), id: s.id || uid() }; if (again) P = q; else if (!isEmpty(q)) { if (!(await db.get('projects', 'p:' + q.id))) await db.set('projects', 'p:' + q.id, { ...q, at: Date.now(), auto: true }); } } catch { /* start fresh */ } }
  if (!P) app.resume = (await db.all('projects')).filter(([k]) => k.startsWith('p:')).sort((a, b) => b[1].at - a[1].at)[0]?.[1] || null; app.P = P || newProject(); app.lib = P ? 'char' : 'tpl'; app.story = null;
  $('#transport').append(iconBtn('first', '처음으로', () => seek(0)), h('button#play.playb', { type: 'button', 'aria-label': '재생', id: 'play', onclick: togglePlay }), h('span', { id: 'time' }), iconBtn('loop', '현재 장면만 반복', (e) => { app.loopScene = !app.loopScene; e.currentTarget.setAttribute('aria-pressed', app.loopScene); }, { on: false }), iconBtn('sound', '소리 켜기/끄기', (e) => { app.muted = !app.muted; au.setMuted(app.muted); e.currentTarget.setAttribute('aria-pressed', !app.muted); e.currentTarget.replaceChildren(icon(app.muted ? 'mute' : 'sound')); }, { on: true }), h('span.grow'), h('div.seg.ratio', { id: 'ratio', role: 'group', 'aria-label': '화면 비율', style: { '--c': 4 } }, RATIO.map(([v, t]) => h('button', { type: 'button', 'data-v': v, title: `${t} (${v.replace('x', '×')})`, onclick: () => setRatio(v) }, t))), iconBtn('guide', '쇼츠 안전 영역 표시', (e) => { app.guide = !app.guide; e.currentTarget.setAttribute('aria-pressed', app.guide); redraw(); }, { on: false })); $('#transport').lastChild.id = 'guideb';
  topBar(); playButton(); initTimeline(); initCanvas(); refresh(); goScene(0); commit(); new ResizeObserver(() => { resize(); renderRail(); }).observe($('#view')); loop(); $('#boot').remove(); initAI(hash); if (app.shared) setTimeout(() => { const m = missingFonts(); toast(m.length ? `공유받은 영상입니다. ‘${m[0]}’ 글꼴이 없어 기본 글꼴로 보입니다` : '공유받은 영상을 열었습니다'); }, 600);
  initFonts(() => { fontsChanged(); renderLibrary(true); }).catch((e) => toast(e.message, 'bad'));
  $('#rail').addEventListener('keydown', (e) => { const n = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!n) return; e.preventDefault(); const L = [...e.currentTarget.children].filter((b) => b.offsetParent), i = L.indexOf(document.activeElement); L[(i + n + L.length) % L.length]?.focus(); });
  packReady().then((on) => on && app.lib === 'sound' && renderLibrary(true)); initKeys(takeFiles);
  addEventListener('dragover', (e) => e.preventDefault()); addEventListener('drop', (e) => { e.preventDefault(); const L = [...e.dataTransfer.files]; if (L.length && !app.busy) takeFiles(L); }); addEventListener('beforeunload', (e) => { if (app.busy) e.preventDefault(); });
}
window.STAGEKIT = { app, getEngine, seek, play, stop, change, refresh, getSound, select, load, clip: (c) => !!fk.clips[c], original: () => app.story.clips.every((c) => fk.clips[c] && !fk.needsHD(c)), ready: () => !!app.story && !app.progress.size && fonts.some((f) => f.ready) && app.story.scenes.every((s) => !LOOKS[s.look].font || fonts.find((f) => f.id === LOOKS[s.look].font)?.ready) };
boot().catch((e) => { console.error(e); const b = $('#boot'); if (b) b.textContent = `시작하지 못했습니다: ${e.message}`; });
