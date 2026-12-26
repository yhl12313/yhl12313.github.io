// Fonts: the user's own files (kept on this device) and the official Fan Kit fonts (fetched when needed).
import { db } from './store.js';
import { officialFont } from './fankit.js';
import { fontState } from '../engine/text.js';
export const OFFICIAL = [
  { id: 'BrawlLatin', label: 'Lilita One', re: /lilitaone/i, note: '팬 키트 · 영문/숫자', base: true },
  { id: 'BrawlKo', label: 'KoBrawl Gothic 60', re: /KoBrawl Gothic60/i, note: '팬 키트 · 한글', base: true },
  { id: 'BrawlKo40', label: 'KoBrawl Gothic 40', re: /KoBrawl Gothic40/i, note: '팬 키트 · 한글(가는 굵기)' },
  { id: 'BrawlNougat', label: 'Nougat ExtraBlack', re: /nougat/i, note: '팬 키트 · 영문/숫자' },
  { id: 'BlackHanSans', label: '검은고딕', url: 'fonts/BlackHanSans-Regular.ttf', note: '종이 극장 기본' },
  { id: 'NotoSansKR', label: '본고딕 ExtraBold', url: 'fonts/NotoSansKR-ExtraBold.woff2', note: '프리지아 기본 자막' },
  { id: 'GasoekOne', label: '가석 One', url: 'fonts/GasoekOne-Regular.ttf', note: '포스터 기본' },
];
export const fonts = OFFICIAL.map((o) => ({ ...o, ready: false })); // {id, label, note, user, ready, variable:[min,max]|null, korean}
const loaded = new Map();

// Family name and weight range straight from the font tables (TTF/OTF; WOFF files fall back to the file name).
function inspect(buf) {
  const v = new DataView(buf), tag = v.getUint32(0), out = { name: '', variable: null }; if (tag !== 0x00010000 && tag !== 0x4f54544f && tag !== 0x74727565) return out; const n = v.getUint16(4), T = {};
  for (let i = 0; i < n; i++) { const o = 12 + i * 16; T[String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3))] = v.getUint32(o + 8); }
  if (T.name) { const o = T.name, c = v.getUint16(o + 2), so = o + v.getUint16(o + 4); let best = -1; for (let i = 0; i < c; i++) { const r = o + 6 + i * 12, pid = v.getUint16(r), lang = v.getUint16(r + 4), id = v.getUint16(r + 6), len = v.getUint16(r + 8), off = so + v.getUint16(r + 10); if (pid !== 3 || (id !== 4 && id !== 16 && id !== 1)) continue; const s = (id === 4 ? 4 : 2) + (lang === 0x412 ? 1 : 0); if (s > best) { best = s; let t = ''; for (let k = 0; k < len; k += 2) t += String.fromCharCode(v.getUint16(off + k)); out.name = t; } } }
  if (T.fvar) { const o = T.fvar, a = o + v.getUint16(o + 4), c = v.getUint16(o + 8), sz = v.getUint16(o + 10); for (let i = 0; i < c; i++) if (v.getUint32(a + i * sz) === 0x77676874) out.variable = [v.getInt32(a + i * sz + 4) / 65536, v.getInt32(a + i * sz + 12) / 65536]; } return out;
}
// Hangul support: read the character map (TTF/OTF). Packed WOFF files are drawn over two different fallbacks instead; a missing glyph then looks different.
function hasKorean(id, buf) {
  const v = buf && new DataView(buf), tag = v?.getUint32(0); if (tag === 0x00010000 || tag === 0x4f54544f || tag === 0x74727565) for (let i = 0; i < v.getUint16(4); i++) if (v.getUint32(12 + i * 16) === 0x636d6170) {
    const o = v.getUint32(12 + i * 16 + 8), n = v.getUint16(o + 2), C = 0xd55c; for (let k = 0; k < n; k++) { const t = o + v.getUint32(o + 4 + k * 8 + 4), fm = v.getUint16(t); if (fm === 12) { for (let g = 0, c = v.getUint32(t + 12); g < c; g++) if (C >= v.getUint32(t + 16 + g * 12) && C <= v.getUint32(t + 20 + g * 12)) return true; } else if (fm === 4) { const x2 = v.getUint16(t + 6); for (let q = 0; q < x2; q += 2) if (C <= v.getUint16(t + 14 + q)) { const st = v.getUint16(t + 16 + x2 + q); if (C < st) break; const d = v.getUint16(t + 16 + x2 * 2 + q), rp = t + 16 + x2 * 3 + q, ro = v.getUint16(rp), g = ro ? v.getUint16(rp + ro + (C - st) * 2) : (C + d) & 65535; if (g) return true; break; } } } return false;
  }
  const c = new OffscreenCanvas(80, 60), g = c.getContext('2d', { willReadFrequently: true }), draw = (f) => { g.clearRect(0, 0, 80, 60); g.font = f; g.fillText('뷁한', 2, 42); return g.getImageData(0, 0, 80, 60).data; }, a = draw(`32px "${id}", monospace`), b = draw(`32px "${id}", serif`); let d = 0; for (let i = 3; i < a.length; i += 4) d += Math.abs(a[i] - b[i]); return d < 500;
}
async function face(id, blob, variable) { if (loaded.has(id)) return; const f = new FontFace(id, await blob.arrayBuffer(), variable ? { weight: `${variable[0]} ${variable[1]}` } : {}); await f.load(); document.fonts.add(f); loaded.set(id, f); }

export async function initFonts(onReady) {
  for (const [id, f] of await db.all('fonts')) if (!f.official) { try { await face(id, f.blob, f.variable); fonts.push({ id, label: f.label, user: true, ready: true, variable: f.variable, korean: f.korean, size: f.blob.size }); } catch { /* unreadable file: leave it out */ } }
  await Promise.all(OFFICIAL.filter((o) => o.base).map((o) => ensureFont(o.id).catch(() => null))); onReady?.();
}
const asking = new Map();
export function ensureFont(id) { if (!asking.has(id)) asking.set(id, fetchFont(id).finally(() => asking.delete(id))); return asking.get(id); }
async function fetchFont(id) {
  const o = OFFICIAL.find((x) => x.id === id), f = fonts.find((x) => x.id === id); if (!o || f?.ready) return !!f; const c = await db.get('fonts', 'official:' + id), blob = o.url ? await (await fetch(new URL('../' + o.url, import.meta.url))).blob() : c?.blob || (await officialFont(o.re)).blob; if (!c && !o.url) db.set('fonts', 'official:' + id, { official: true, blob }); await face(id, blob); f.ready = true; f.korean = hasKorean(id, await blob.arrayBuffer()); return true;
}
// A .ttc holds several fonts that share tables. Browsers refuse it, so each member is written out as its own file.
function unpack(buf) {
  const v = new DataView(buf); if (buf.byteLength < 16 || v.getUint32(0) !== 0x74746366) return [buf]; const out = [];
  for (let f = 0; f < Math.min(12, v.getUint32(8)); f++) { const o = v.getUint32(12 + f * 4), n = v.getUint16(o + 4), T = Array.from({ length: n }, (_, i) => { const r = o + 12 + i * 16; return [r, v.getUint32(r + 8), v.getUint32(r + 12)]; }); let p = 12 + n * 16; const total = T.reduce((a, [, , l]) => a + ((l + 3) & ~3), p), u = new Uint8Array(total), w = new DataView(u.buffer); u.set(new Uint8Array(buf, o, 12 + n * 16)); T.forEach(([, off, len], i) => { w.setUint32(12 + i * 16 + 8, p); u.set(new Uint8Array(buf, off, len), p); p += (len + 3) & ~3; }); out.push(u.buffer); } return out;
}
// Returns the registered fonts; one file can hold more than one.
export async function addFont(file) {
  if (!/\.(ttf|otf|woff2?|ttc|otc)$/i.test(file.name)) throw new Error(`${file.name}: TTF, OTF, TTC, WOFF, WOFF2 파일만 등록할 수 있습니다`); const out = [];
  for (const buf of unpack(await file.arrayBuffer())) {
    const info = inspect(buf), label = info.name || file.name.replace(/\.\w+$/, ''), had = fonts.find((x) => x.user && x.label === label); if (had) { out.push({ ...had, had: true }); continue; }
    const id = 'U-' + label.replace(/["\\]/g, ''), blob = new Blob([buf]); try { await face(id, blob, info.variable); } catch { throw new Error(`${file.name}: 서체 파일을 읽지 못했습니다. 다른 형식(TTF, OTF)으로 시도해 보세요`); }
    const f = { id, label, user: true, ready: true, variable: info.variable, korean: hasKorean(id, buf), size: buf.byteLength }; f.saved = await db.set('fonts', id, { label, blob, variable: f.variable, korean: f.korean }); fonts.push(f); out.push(f);
  } return out;
}
export async function removeFont(id) { const i = fonts.findIndex((x) => x.id === id); if (i < 0) return null; const [f] = fonts.splice(i, 1), rec = await db.get('fonts', id); document.fonts.delete(loaded.get(id)); loaded.delete(id); await db.del('fonts', id); return rec && { f, rec }; }
export async function restoreFont({ f, rec }) { await face(f.id, rec.blob, f.variable); await db.set('fonts', f.id, rec); fonts.push(f); }export const setBase = (id) => { fontState.user = id ? `"${id}", ` : ''; };
setBase('');
