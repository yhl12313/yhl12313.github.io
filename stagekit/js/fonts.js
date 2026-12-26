// Fonts: the user's own files (kept on this device) and the official Fan Kit fonts (fetched when needed).
import { db } from './store.js';
import { officialFont } from './fankit.js';
import { fontState } from '../engine/text.js';
export const OFFICIAL = [
  { id: 'BrawlLatin', label: 'Lilita One', re: /lilitaone/i, note: '팬 키트 · 영문/숫자', base: true },
  { id: 'BrawlKo', label: 'KoBrawl Gothic 60', re: /KoBrawl Gothic60/i, note: '팬 키트 · 한글', base: true },
  { id: 'BrawlKo40', label: 'KoBrawl Gothic 40', re: /KoBrawl Gothic40/i, note: '팬 키트 · 한글(가는 굵기)' },
  { id: 'BrawlNougat', label: 'Nougat ExtraBlack', re: /nougat/i, note: '팬 키트 · 영문/숫자' },
];
export const fonts = []; // {id, label, note, user, ready, variable:[min,max]|null, korean}
const loaded = new Map();

// Family name and weight range straight from the font tables (TTF/OTF; WOFF files fall back to the file name).
function inspect(buf) {
  const v = new DataView(buf), tag = v.getUint32(0), out = { name: '', variable: null }; if (tag !== 0x00010000 && tag !== 0x4f54544f && tag !== 0x74727565) return out; const n = v.getUint16(4), T = {};
  for (let i = 0; i < n; i++) { const o = 12 + i * 16; T[String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3))] = v.getUint32(o + 8); }
  if (T.name) { const o = T.name, c = v.getUint16(o + 2), so = o + v.getUint16(o + 4); let best = -1; for (let i = 0; i < c; i++) { const r = o + 6 + i * 12, pid = v.getUint16(r), lang = v.getUint16(r + 4), id = v.getUint16(r + 6), len = v.getUint16(r + 8), off = so + v.getUint16(r + 10); if (pid !== 3 || (id !== 4 && id !== 16 && id !== 1)) continue; const s = (id === 4 ? 4 : 2) + (lang === 0x412 ? 1 : 0); if (s > best) { best = s; let t = ''; for (let k = 0; k < len; k += 2) t += String.fromCharCode(v.getUint16(off + k)); out.name = t; } } }
  if (T.fvar) { const o = T.fvar, a = o + v.getUint16(o + 4), c = v.getUint16(o + 8), sz = v.getUint16(o + 10); for (let i = 0; i < c; i++) if (v.getUint32(a + i * sz) === 0x77676874) out.variable = [v.getInt32(a + i * sz + 4) / 65536, v.getInt32(a + i * sz + 12) / 65536]; } return out;
}
// A font without Hangul silently falls back, so draw one syllable both ways and compare.
function hasKorean(id) { const c = new OffscreenCanvas(80, 60), g = c.getContext('2d', { willReadFrequently: true }), draw = (f) => { g.clearRect(0, 0, 80, 60); g.font = f; g.fillText('뷁한', 2, 42); return g.getImageData(0, 0, 80, 60).data; }, a = draw(`32px "${id}", monospace`), b = draw('32px monospace'); let d = 0; for (let i = 3; i < a.length; i += 4) d += Math.abs(a[i] - b[i]); return d > 2000; }
async function face(id, blob, variable) { if (loaded.has(id)) return; const f = new FontFace(id, await blob.arrayBuffer(), variable ? { weight: `${variable[0]} ${variable[1]}` } : {}); await f.load(); document.fonts.add(f); loaded.set(id, f); }

export async function initFonts(onReady) {
  for (const o of OFFICIAL) fonts.push({ ...o, ready: false });
  for (const [id, f] of await db.all('fonts')) if (!f.official) { try { await face(id, f.blob, f.variable); fonts.push({ id, label: f.label, user: true, ready: true, variable: f.variable, korean: f.korean, size: f.blob.size }); } catch { /* unreadable file: leave it out */ } }
  await Promise.all(OFFICIAL.filter((o) => o.base).map((o) => ensureFont(o.id).catch(() => null))); onReady?.();
}
export async function ensureFont(id) {
  const o = OFFICIAL.find((x) => x.id === id), f = fonts.find((x) => x.id === id); if (!o || f?.ready) return !!f; const c = await db.get('fonts', 'official:' + id), blob = c?.blob || (await officialFont(o.re)).blob; if (!c) db.set('fonts', 'official:' + id, { official: true, blob }); await face(id, blob); f.ready = true; f.korean = hasKorean(id); return true;
}
export async function addFont(file) {
  if (!/\.(ttf|otf|woff2?|ttc)$/i.test(file.name)) throw new Error(`${file.name}: TTF, OTF, WOFF, WOFF2 파일만 등록할 수 있습니다`); if (/\.ttc$/i.test(file.name)) throw new Error('TTC 묶음 글꼴은 브라우저가 읽지 못합니다. TTF나 OTF를 써 주세요');
  const buf = await file.arrayBuffer(), info = inspect(buf), label = info.name || file.name.replace(/\.\w+$/, ''), had = fonts.find((x) => x.user && x.label === label); if (had) return had;
  const id = 'U-' + label.replace(/["\\]/g, ''), blob = new Blob([buf]); try { await face(id, blob, info.variable); } catch { throw new Error(`${file.name}: 글꼴 파일을 읽지 못했습니다`); }
  const f = { id, label, user: true, ready: true, variable: info.variable, korean: hasKorean(id), size: buf.byteLength }; f.saved = await db.set('fonts', id, { label, blob, variable: f.variable, korean: f.korean }); fonts.push(f); return f;
}
export async function removeFont(id) { const i = fonts.findIndex((x) => x.id === id); if (i < 0) return; fonts.splice(i, 1); document.fonts.delete(loaded.get(id)); loaded.delete(id); await db.del('fonts', id); }
export const setBase = (id) => { fontState.base = `${id ? `"${id}", ` : ''}BrawlLatin, BrawlKo, "Pretendard Variable", sans-serif`; };
setBase('');
