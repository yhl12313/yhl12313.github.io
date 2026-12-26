// State, history, render loop and playback.
import { createEngine, resolver } from '../engine/engine.js';
import { h, toast, icon, iconBtn } from './ui.js';
import { db } from './store.js';
import * as fk from './fankit.js';
import { loadVoices } from './voices.js';
import { initFonts, ensureFont, fonts, setBase, OFFICIAL } from './fonts.js';
import { compile, newProject, newScene, setPath, getPath, decode, check, uid } from './compile.js';
import * as au from './audio.js';
import { renderPanel, TABS, sceneModal, fileUrl } from './panels.js';
import { initTimeline, renderTimeline, tickTimeline } from './timeline.js';

export const $ = (s) => document.querySelector(s);
export const app = { P: null, story: null, i: 0, sel: null, tab: 'scene', T: 0, playing: false, loopScene: false, muted: false, guide: false, busy: false, progress: new Map() };
let engine, dirty = true, need = false, past = [], future = [], snap = '', sound = null, soundKey = '', startAt = 0, startT = 0;
export const getEngine = () => engine;

// ---- editing -----------------------------------------------------------------
export const scene = () => app.P.scenes[app.i], cscene = () => app.story.scenes[app.i];
let histT, saveT, ref = false;
export function change(fn, { panel = false } = {}) { fn(app.P); if (panel) ref = true; if (!need) { need = true; queueMicrotask(refresh); } clearTimeout(histT); histT = setTimeout(commit, 350); }
export function commit() { clearTimeout(histT); const s = JSON.stringify(app.P); if (s === snap) return; if (snap) { past.push(snap); if (past.length > 120) past.shift(); future = []; } snap = s; clearTimeout(saveT); saveT = setTimeout(() => db.set('projects', 'current', JSON.parse(snap)), 500); histButtons(); }
function histButtons() { const u = $('#undo'), r = $('#redo'); if (u) { u.disabled = !past.length; r.disabled = !future.length; } }
function restore(s) { snap = s; app.P = JSON.parse(s); app.i = Math.min(app.i, app.P.scenes.length - 1); ref = true; refresh(); histButtons(); db.set('projects', 'current', JSON.parse(s)); }
export const undo = () => { commit(); if (!past.length) return; future.push(snap); restore(past.pop()); }, redo = () => { if (!future.length) return; past.push(snap); restore(future.pop()); };
export function load(P, { fresh } = {}) { commit(); if (fresh) { past = []; future = []; snap = ''; } stop(); app.P = P; app.i = 0; app.sel = null; app.T = 0; refresh(); goScene(0); commit(); }

function refresh() {
  need = false; const P = app.P; setBase(P.font && fonts.some((f) => f.id === P.font && f.ready) ? P.font : ''); app.story = compile(P); engine.setStory(app.story, P.look); if (app.T > app.story.duration) app.T = Math.max(0, app.story.duration - 0.01); if (app.sel && !find(app.sel)) app.sel = null; dirty = true; wantClips(); wantVoices(); wantFonts();
  const k = JSON.stringify([app.story.cues, app.story.duration, P.audio]); if (k !== soundKey) { soundKey = k; sound = null; if (app.playing) remix(); } renderTimeline(); if (ref) { ref = false; renderPanel(); } resize();
}
export const find = (s) => app.story?.scenes[app.i]?.all[s.sect]?.find((x) => x._k === s.k);
export function select(sect, k, { tab = true } = {}) { app.sel = sect ? { sect, k } : null; if (tab && sect) app.tab = { actors: 'char', texts: 'text', captions: 'text', events: 'fx', props: 'fx', sfx: 'sound' }[sect]; if (sect === 'props') app.fxTab = 'props'; if (sect === 'events') app.fxTab = 'events'; renderTabs(); renderPanel(); renderTimeline(); dirty = true; }
// A bound value on an element: template elements store the difference, added elements are edited directly.
export function bind(sect, k, path, def) {
  const own = () => scene().a[sect]?.find((x) => x.id === k), key = `${sect}:${k}`;
  return { get: () => { const x = find({ sect, k }), v = x && getPath(x, path); return v === undefined ? (typeof def === 'function' ? def(x) : def) : v; }, set: (v) => change(() => { const s = scene(), o = own(); if (o) setPath(o, path, v); else { s.o[key] = { ...s.o[key] }; s.o[key][path] = v; } }), done: commit, own: () => !own() && scene().o[key]?.[path] !== undefined, reset: () => { change(() => { const o = scene().o[key]; if (o) { delete o[path]; if (!Object.keys(o).length) delete scene().o[key]; } }); commit(); } };
}
export const bindScene = (path, def) => ({ get: () => { const v = scene().o.scene?.[path]; return v === undefined ? (typeof def === 'function' ? def() : def) : v; }, set: (v) => change(() => { scene().o.scene = { ...scene().o.scene, [path]: v }; }), done: commit, own: () => scene().o.scene?.[path] !== undefined, reset: () => { change(() => { delete scene().o.scene[path]; }); commit(); } });
export const bindP = (path, def) => ({ get: () => getPath(app.P, path) ?? def, set: (v) => change((P) => setPath(P, path, v)), done: commit, own: () => def !== undefined && getPath(app.P, path) !== undefined && getPath(app.P, path) !== def, reset: () => { change((P) => setPath(P, path, undefined)); commit(); } });
export const bindParam = (path, def) => ({ get: () => getPath(scene().p, path) ?? def, set: (v) => change(() => setPath(scene().p, path, v)), done: commit });
export function remove(sect, k) { change(() => { const s = scene(), L = s.a[sect]; if (L?.some((x) => x.id === k)) s.a[sect] = L.filter((x) => x.id !== k); else s.o[`${sect}:${k}`] = { ...s.o[`${sect}:${k}`], off: true }; }, { panel: true }); if (app.sel?.k === k) app.sel = null; commit(); }
export function add(sect, x) { const id = 'n' + uid(); change(() => { (scene().a[sect] ??= []).push({ ...x, id }); }); refresh(); select(sect, id); commit(); return id; }
export function goScene(i, { keep } = {}) { app.i = Math.max(0, Math.min(app.P.scenes.length - 1, i)); app.sel = null; if (!keep) { const s = app.story.scenes[app.i]; if (app.playing) stop(); seek(s.start + Math.min(s.duration * 0.72, s.duration - 0.25)); } renderPanel(); renderTimeline(); }
export function addScene(t, p, at = app.i + 1) { change((P) => P.scenes.splice(at, 0, newScene(t, p))); refresh(); goScene(at); commit(); }
export function moveScene(from, to) { if (to < 0 || to >= app.P.scenes.length || from === to) return; change((P) => P.scenes.splice(to, 0, P.scenes.splice(from, 1)[0])); refresh(); goScene(to); commit(); }
export const localTime = () => +(Math.max(0, Math.min(cscene().duration - 0.05, app.T - cscene().start))).toFixed(2);

// ---- sources -------------------------------------------------------------------
const failed = new Set(); let clipT;
function wantClips() { const L = app.story.clips.filter((c) => !fk.clips[c] && fk.clipState(c) === 'none' && !failed.has(c)), cur = cscene()?.actors.flatMap((a) => a.play.map((p) => p.clip)) || []; L.sort((a, b) => cur.includes(b) - cur.includes(a)); for (const id of L.slice(0, 3)) { app.progress.set(id, { stage: 'download', done: 0 }); status(); fk.loadClip(id, (p) => { app.progress.set(id, p); status(); }).then(() => { dirty = true; }).catch((e) => { failed.add(id); toast(e.message, 'bad'); }).finally(() => { app.progress.delete(id); status(); clearTimeout(clipT); clipT = setTimeout(() => { wantClips(); if (['char'].includes(app.tab)) renderPanel(); }, 30); }); } }
export const retryClips = () => { failed.clear(); wantClips(); };
const askedV = new Set(); function wantVoices() { for (const c of app.story.voices) if (!askedV.has(c.url)) { askedV.add(c.url); au.loadVoice(c.url).then(() => change(() => {})).catch(() => {}); } }
const askedF = new Set(); function wantFonts() { const used = new Set([app.P.font, ...app.story.scenes.flatMap((s) => [...s.texts, ...s.captions].map((t) => t.font))]); for (const id of used) if (OFFICIAL.some((o) => o.id === id) && !fonts.find((f) => f.id === id)?.ready && !askedF.has(id)) { askedF.add(id); ensureFont(id).then(() => fontsChanged()).catch((e) => { askedF.delete(id); toast(e.message, 'bad'); }); } }
export const missingFonts = () => [...new Set([app.P.font, ...app.story.scenes.flatMap((s) => [...s.texts, ...s.captions].map((t) => t.font))].filter((id) => id && !fonts.some((f) => f.id === id)))].map((x) => x.replace(/^U-/, ''));
export function fontsChanged() { engine.fontsChanged(); ref = true; refresh(); }
function status() { const e = $('#status'), L = [...app.progress.entries()]; if (!L.length) { e.hidden = true; return; } e.hidden = false; const [id, p] = L[0], [k, w] = id.split('/'), nm = id.startsWith('file:') ? '내 이미지' : `${fk.nameOf(k)} ${w === 'win' ? '승리' : w === 'lose' ? '패배' : ''}`; e.textContent = `${nm} ${p.stage === 'frames' ? `프레임 정리 ${Math.round((p.done / p.total) * 100)}%` : `받는 중 ${(p.done / 1e6).toFixed(1)}MB`}${L.length > 1 ? ` 외 ${L.length - 1}개` : ''}`; }

// ---- playback --------------------------------------------------------------------
let mixing = null; export async function getSound() { const key = soundKey; if (sound?.key === key) return sound; if (mixing?.key === key) return mixing.p; const p = au.mix(app.story, app.P.audio).then((m) => { const s = { ...m, key, buffer: au.toBuffer(m) }; if (key === soundKey) sound = s; if (m.fail.length) toast(m.fail[0], 'bad'); return s; }).finally(() => { if (mixing?.key === key) mixing = null; }); mixing = { key, p }; return p; }
async function remix() { const s = await getSound(); if (app.playing && s.key === soundKey) { startT = clock(); startAt = au.playFrom(s.buffer, startT); } }
const clock = () => startT + Math.max(0, au.audioCtx().currentTime - startAt);
export async function play() { if (app.playing || app.busy) return; const c = au.audioCtx(); if (c.state !== 'running') await Promise.race([c.resume(), new Promise((r) => setTimeout(r, 400))]); au.setMuted(app.muted); if (app.T >= app.story.duration - 0.05) app.T = 0; const s = await getSound(); app.playing = true; startT = app.T; startAt = au.playFrom(s.buffer, startT); playButton(); }
export function stop() { if (!app.playing) return; app.T = Math.min(clock(), app.story.duration - 0.001); app.playing = false; au.stop(); playButton(); dirty = true; renderPanel(); renderTimeline(); }
export const togglePlay = () => (app.playing ? stop() : play());
export function seek(t) { app.T = Math.max(0, Math.min(app.story ? app.story.duration - 0.001 : 0, t)); if (app.playing) { startT = app.T; startAt = au.playFrom(sound.buffer, app.T); } dirty = true; follow(); }
function follow() { if (!app.story) return; const [i] = engine.where(app.T); if (i !== app.i) { app.i = i; app.sel = null; if (!app.playing) renderPanel(); renderTimeline(); } }
function playButton() { const b = $('#play'); b.replaceChildren(icon(app.playing ? 'pause' : 'play', 20)); b.setAttribute('aria-label', app.playing ? '일시정지' : '재생'); }

// ---- draw loop ---------------------------------------------------------------------
let scale = 1, slow = 0, last = 0;
export function resize() { if (app.busy || !app.P) return; const box = $('#view'), [w, ht] = app.P.size, W = box.clientWidth - 24, H = box.clientHeight - 24; if (W < 40 || H < 40) return; const k = Math.min(W / w, H / ht), c = $('#frame'); c.style.width = `${Math.round(w * k)}px`; c.style.height = `${Math.round(ht * k)}px`; const dpr = Math.min(2, devicePixelRatio || 1), q = Math.min(1, k * dpr, 900 / Math.min(w, ht)) * scale, a = Math.max(2, Math.round((w * q) / 2) * 2), b = Math.max(2, Math.round((ht * q) / 2) * 2); engine.resize(a, b); engine.setQuality(Math.round(Math.max(420, b * 0.62))); dirty = true; }
async function loop() {
  for (;;) {
    await new Promise((r) => (document.hidden ? setTimeout(r, 300) : requestAnimationFrame(r))); if (app.busy || !app.story) continue;
    if (app.playing) { let t = clock(); const s = cscene(), end = app.loopScene ? s.start + s.duration : app.story.duration; if (t >= end - 0.004) { t = app.loopScene ? s.start : 0; app.T = t; startT = t; if (sound) startAt = au.playFrom(sound.buffer, t); } app.T = t; follow(); dirty = true; tickTimeline(); }
    if (!dirty) continue; dirty = false; const a = performance.now(); try { await engine.draw(app.T); } catch (e) { console.error(e); if (performance.now() - last > 5000) { last = performance.now(); toast(`화면을 그리지 못했습니다: ${e.message}`, 'bad'); } } if (!app.playing) tickTimeline(); overlay();
    if (app.playing) { const d = performance.now() - a; slow = d > 30 ? slow + 1 : Math.max(0, slow - 0.5); if (slow > 14 && scale > 0.5) { scale *= 0.8; slow = 0; resize(); } }
  }
}
export const redraw = () => { dirty = true; };

// ---- direct manipulation on the canvas ------------------------------------------------
function overlay() { const o = $('#overlay'), f = $('#frame'), k = f.clientWidth / engine.size[0]; o.replaceChildren(); if (app.guide) o.append(h('div.safe', {}, h('span', {}, '쇼츠 화면 버튼이 가리는 영역(대략)'))); if (app.playing || !app.sel) return; const b = engine.hits().find((x) => x.sect === app.sel.sect && x.k === app.sel.k); if (!b) return; o.append(h('div.box', { style: { left: `${b.x0 * k}px`, top: `${b.y0 * k}px`, width: `${(b.x1 - b.x0) * k}px`, height: `${(b.y1 - b.y0) * k}px` } }, h('i.grip', { title: '끌어서 크기 조절' }))); }
const SIZE = { texts: 'size', captions: 'size', actors: 'height', props: 'scale' };
function initCanvas() {
  const f = $('#frame'); let d = null;
  f.addEventListener('pointerdown', (e) => {
    if (e.button || app.busy) return; if (app.playing) return stop(); const r = f.getBoundingClientRect(), k = engine.size[0] / r.width, x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k, H = engine.hits(); f.focus({ preventScroll: true });
    if (e.target.classList.contains('grip') && app.sel) { const b = H.find((q) => q.sect === app.sel.sect && q.k === app.sel.k), v = curSize(app.sel); if (b) d = { grip: true, cx: (b.x0 + b.x1) / 2, cy: app.sel.sect === 'actors' || app.sel.sect === 'props' ? b.y1 : (b.y0 + b.y1) / 2, v, r0: 1, k, r }; d && (d.r0 = Math.max(8, Math.hypot(x - d.cx, y - d.cy))); }
    else { const b = H.find((q) => x >= q.x0 - 6 && x <= q.x1 + 6 && y >= q.y0 - 6 && y <= q.y1 + 6); if (!b) { if (app.sel) select(null); return; } if (app.sel?.k !== b.k || app.sel?.sect !== b.sect) select(b.sect, b.k); const it = find(app.sel); d = { b, x, y, k, r, from: b.unit === null ? [it.x ?? 0.5, it.y ?? 0.79] : b.on ? [it.dx ?? 0.35, it.dy ?? 0] : [...(it.at || defaultAt(it, b.sect))] }; }
    if (d) { f.setPointerCapture(e.pointerId); e.preventDefault(); }
  });
  f.addEventListener('pointermove', (e) => {
    if (!d) return; const x = (e.clientX - d.r.left) * d.k, y = (e.clientY - d.r.top) * d.k; d.moved = true; if (d.grip) { const k = Math.max(0.1, Math.hypot(x - d.cx, y - d.cy) / d.r0), s = app.sel; if (s.sect === 'texts') bind(s.sect, s.k, 'fit').set(false); bind(s.sect, s.k, SIZE[s.sect]).set(+(d.v * k).toFixed(3)); return; }
    let dx = x - d.x, dy = y - d.y; if (Math.hypot(dx, dy) < 4 * d.k && !d.go) return; d.go = true; if (e.shiftKey) Math.abs(dx) > Math.abs(dy) ? (dy = 0) : (dx = 0); const { sect, k } = app.sel, u = d.b.unit; if (u === null) { bind(sect, k, 'x').set(+Math.max(0, Math.min(1, d.from[0] + dx / engine.size[0])).toFixed(3)); bind(sect, k, 'y').set(+Math.max(0, Math.min(1, d.from[1] + dy / engine.size[1])).toFixed(3)); } else if (d.b.on) { const s = find(app.sel).side === 'left' ? -1 : 1; bind(sect, k, 'dx').set(+(d.from[0] + dx * u * s).toFixed(3)); bind(sect, k, 'dy').set(+(d.from[1] - dy * u).toFixed(3)); } else bind(sect, k, 'at').set([+(d.from[0] + dx * u).toFixed(3), +(d.from[1] - dy * u).toFixed(3), d.from[2]]);
  });
  const end = () => { if (d?.moved) { commit(); renderPanel(); } d = null; }; f.addEventListener('pointerup', end); f.addEventListener('pointercancel', end);
}
import { STYLES, effectiveSize } from '../engine/text.js';
export const defaultAt = (it, sect) => (sect === 'texts' ? STYLES[it.style || 'title'].at : [0, 0, 0]);
export const curSize = (s) => { const it = find(s); return s.sect === 'texts' ? effectiveSize(it) : s.sect === 'captions' ? it.size ?? 86 : s.sect === 'actors' ? it.height ?? 2.4 : it.scale ?? 1; };

// ---- shell ----------------------------------------------------------------------------
export function renderTabs() { $('#rail').replaceChildren(...TABS.map(([id, label, ic]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(app.tab === id), onclick: () => { app.tab = id; renderTabs(); renderPanel(true); } }, icon(ic, 20), h('span', {}, label)))); }
async function boot() {
  try { engine = createEngine($('#c')); } catch (e) { $('#boot').textContent = 'WebGL2를 쓸 수 없는 브라우저입니다. 최신 Chrome이나 Edge에서 열어 주세요.'; return; }
  resolver.url = fileUrl; engine.setClips(fk.clips); await fk.loadBrawlers(); await loadVoices(); let P = null; const hash = location.hash.slice(1);
  if (hash.startsWith('p=')) { try { P = await decode(hash.slice(2)); app.shared = true; } catch (e) { toast('공유 링크를 읽지 못했습니다. 새 영상으로 시작합니다', 'bad'); } history.replaceState(null, '', location.pathname); }
  if (!P) { const s = await db.get('projects', 'current'); if (s) try { P = { ...check(s), id: s.id }; } catch { /* start fresh */ } } app.P = P || newProject(); app.story = null;
  $('#transport').append(iconBtn('first', '처음으로', () => seek(0)), h('button#play.playb', { type: 'button', 'aria-label': '재생', id: 'play', onclick: togglePlay }), h('span', { id: 'time' }), iconBtn('loop', '현재 장면만 반복', (e) => { app.loopScene = !app.loopScene; e.currentTarget.setAttribute('aria-pressed', app.loopScene); }, { on: false }), iconBtn('sound', '소리 켜기/끄기', (e) => { app.muted = !app.muted; au.setMuted(app.muted); e.currentTarget.setAttribute('aria-pressed', !app.muted); e.currentTarget.replaceChildren(icon(app.muted ? 'mute' : 'sound')); }, { on: true }), h('span.grow'), ...['undo', 'redo'].map((k) => { const b = iconBtn(k, k === 'undo' ? '되돌리기 (Ctrl+Z)' : '다시 실행 (Ctrl+Shift+Z)', k === 'undo' ? undo : redo); b.id = k; return b; }), iconBtn('guide', '쇼츠 안전 영역 표시', (e) => { app.guide = !app.guide; e.currentTarget.setAttribute('aria-pressed', app.guide); redraw(); }, { on: false }));
  playButton(); initTimeline(); initCanvas(); renderTabs(); refresh(); goScene(0); commit(); new ResizeObserver(resize).observe($('#view')); loop(); $('#boot').remove(); if (app.shared) setTimeout(() => { const m = missingFonts(); toast(m.length ? `공유받은 영상입니다. ‘${m[0]}’ 글꼴이 없어 기본 글꼴로 보입니다` : '공유받은 영상을 열었습니다'); }, 600);
  initFonts(() => fontsChanged()).catch((e) => toast(e.message, 'bad'));
  addEventListener('keydown', (e) => { const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox'; if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && !typing) { e.preventDefault(); e.shiftKey ? redo() : undo(); return; } if ((e.ctrlKey || e.metaKey) && e.code === 'KeyY' && !typing) { e.preventDefault(); redo(); return; } if (typing || document.querySelector('dialog[open]') || app.busy) return; if (e.code === 'Space' && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'SUMMARY') { e.preventDefault(); togglePlay(); } else if ((e.code === 'Delete' || e.code === 'Backspace') && app.sel) { e.preventDefault(); remove(app.sel.sect, app.sel.k); } else if (e.code === 'Escape' && app.sel) select(null); else if (e.code === 'Comma') seek(app.T - 1 / 30); else if (e.code === 'Period') seek(app.T + 1 / 30); });
  addEventListener('dragover', (e) => e.preventDefault()); addEventListener('drop', async (e) => { e.preventDefault(); const L = [...e.dataTransfer.files]; if (L.length) (await import('./panels.js')).dropFiles(L); }); addEventListener('beforeunload', (e) => { if (app.busy) e.preventDefault(); });
}
Object.assign(app, { sceneModal }); window.STAGEKIT = { app, getEngine, seek, play, stop, change, refresh, getSound, select, load, clip: (c) => !!fk.clips[c], ready: () => !!app.story && !app.progress.size && fonts.some((f) => f.ready) };
boot().catch((e) => { console.error(e); const b = $('#boot'); if (b) b.textContent = `시작하지 못했습니다: ${e.message}`; });
