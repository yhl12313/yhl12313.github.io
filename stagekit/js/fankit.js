// Live access to the official Brawl Stars Fan Kit (fankit.supercell.com). Nothing from it is stored in this repository.
import { db } from './store.js';
const B = 'https://fankit.supercell.com';
export const DOC = { art: 324, logo: 325, audio: 373 };
const norm = (s) => String(s).toLowerCase().normalize('NFC').replace(/[\s._\-&'’]/g, '');
async function get(url, tries = 3) { for (let i = 0; ; i++) { try { const r = await fetch(url); if (r.ok) return r; if (i >= tries - 1 || (r.status < 500 && r.status !== 429)) throw new Error(`팬 키트 응답 오류 (${r.status})`); } catch (e) { if (i >= tries - 1) throw new Error(e.message.includes('팬 키트') ? e.message : '팬 키트에 연결하지 못했습니다. 인터넷 연결을 확인하세요'); } await new Promise((r) => setTimeout(r, 700 * 2 ** i)); } }
export async function search(doc, params, page = 1, limit = 100) { const j = await (await get(`${B}/api/assets/search/${doc}?` + new URLSearchParams({ limit, page, order: 'RELEVANCE', ...params }))).json(); return { list: j.data || [], more: !!j.hasMore }; }
export const original = (a) => a.generic_url.split('?')[0];
export const sized = (url, q) => (/\.gif$/i.test(url) ? url : `${url}?${q}`);
const slim = (a) => ({ id: a.id, title: a.title.trim(), url: original(a), w: a.width, h: a.height, ext: a.ext });

export let BRAWLERS = {}, COLORS = {}; const json = async (f) => (await fetch(new URL('../data/' + f, import.meta.url))).json();
export async function loadBrawlers() { [BRAWLERS, COLORS] = await Promise.all([json('brawlers.json'), json('colors.json').catch(() => ({}))]); return BRAWLERS; }
export const nameOf = (k) => BRAWLERS[k]?.ko || k;
// Lists are refreshed once a day; asset addresses on the CDN are permanent, view tokens are not and are always fetched fresh.
const lists = new Map();
export function list(type, key = '', params = {}) {
  const id = `list:${type}:${key}`; if (!lists.has(id)) lists.set(id, (async () => { const c = await db.get('kv', id); if (c && Date.now() - c.at < 864e5) return c.v; const v = []; try { for (let p = 1; p < 6; p++) { const r = await search(DOC.art, { 'asset-type18': type, ...params }, p); v.push(...r.list.map(slim)); if (!r.more) break; } } catch (e) { if (c) return c.v; throw e; } db.set('kv', id, { at: Date.now(), v }); return v; })().catch((e) => { lists.delete(id); throw e; })); return lists.get(id);
}
export const animations = () => list('Animations');
export async function animationOf(key, kind) { const b = BRAWLERS[key], want = (b.anim || [key]).flatMap((k) => [norm(k + kind)]); return (await animations()).find((a) => want.includes(norm(a.title))) || null; }
export const skinsOf = (key) => list('Skins', key, { brawler59: BRAWLERS[key].fankit }).then((l) => l.filter((a) => /png/i.test(a.ext)));
export const pinsOf = (key) => list('Pins', key, { brawler59: BRAWLERS[key].fankit });
export async function stillOf(key) {
  const l = await skinsOf(key), score = (a) => { const t = a.title.toLowerCase(); return /_default_happy/.test(t) ? 0 : /_default(_\d+)?$/.test(t) ? 1 : /_default/.test(t) && !/sad/.test(t) ? 2 : 9; }, s = l.filter((a) => score(a) < 9).sort((x, y) => score(x) - score(y) || y.h - x.h)[0]; if (s) return s;
  const p = await list('Brawler Portraits', key, { brawler59: BRAWLERS[key].fankit }); return p[0] || l[0] || null;
}
let faces; // brawler key -> small portrait address
export const portraits = () => (faces ??= list('Brawler Portraits').then((l) => { const m = {}; for (const [k, b] of Object.entries(BRAWLERS)) { const w = [norm(k), norm(b.fankit)], a = l.find((x) => w.some((q) => norm(x.title) === 'portrait' + q)) || l.find((x) => w.some((q) => norm(x.title).replace(/^portrait/, '').replace(/portrait$/, '') === q)) || l.find((x) => w.some((q) => q.length > 3 && norm(x.title).includes(q))); if (a) m[k] = a.url; } return m; }).catch((e) => { faces = null; throw e; }));

// ---- worker ----------------------------------------------------------------
let W, seq = 0; const wait = new Map();
function job(type, args, onProgress) { if (!W) { W = new Worker(new URL('./clip-worker.js', import.meta.url)); W.onmessage = ({ data: d }) => { const w = wait.get(d.id); if (!w) return; if (d.progress) return w.p?.(d.progress); wait.delete(d.id); d.error ? w.j(new Error(d.error)) : w.r(d.ok); }; } return new Promise((r, j) => { const id = ++seq; wait.set(id, { r, j, p: onProgress }); W.postMessage({ id, type, args }); }); }

// ---- clips: "<brawler>/win", "/lose", "/still", "/skin:TITLE", "/pin:TITLE", "file:ID" ---------------------
export const clips = {}; const loading = new Map(), VER = 4; let uid = 0; const put = (id, c) => (clips[id] = { ...c, uid: ++uid });
export const clipState = (id) => (loading.has(id) ? 'loading' : clips[id] ? 'ready' : 'none');
export function loadClip(id, onProgress) {
  if (clips[id]) return Promise.resolve(clips[id]); if (loading.has(id)) return loading.get(id);
  const p = (async () => {
    const hit = (await db.get('clips', `hd:${VER}:${id}`)) || (await db.get('clips', `sd:${VER}:${id}`)); if (hit) return put(id, hit); let c;
    if (id.startsWith('file:')) { const f = await db.get('files', id.slice(5)); if (!f) throw new Error('이 브라우저에 등록되지 않은 이미지입니다'); c = await job(/gif/.test(f.blob.type) ? 'gif' : 'image', { blob: f.blob }, onProgress); }
    else {
      const [key, what] = [id.slice(0, id.indexOf('/')), id.slice(id.indexOf('/') + 1)]; if (!BRAWLERS[key]) throw new Error(`알 수 없는 브롤러: ${key}`); let a = null;
      if (what === 'win' || what === 'lose') { a = await animationOf(key, what); if (a) c = { ...(await job('gif', { url: a.url }, onProgress)), title: a.title, anim: true }; }
      if (!c) { if (what.startsWith('skin:')) a = (await skinsOf(key)).find((x) => x.title === what.slice(5)); else if (what.startsWith('pin:')) a = (await pinsOf(key)).find((x) => x.title === what.slice(4)); else a = await stillOf(key); if (!a) throw new Error(`${nameOf(key)}의 이미지를 팬 키트에서 찾지 못했습니다`); c = { ...(await job('image', { url: a.h > 1500 ? sized(a.url, 'height=1500&format=png') : a.url }, onProgress)), title: a.title, fallback: what === 'win' || what === 'lose' }; }
    }
    db.set('clips', `sd:${VER}:${id}`, c); return put(id, c);
  })().finally(() => loading.delete(id)); loading.set(id, p); return p;
}
// The original PNG sequence (17-75 MB). Replaces the GIF frames in place once processed.
const hd = new Map();
export function loadHD(id, onProgress) {
  if (clips[id]?.hd || (clips[id] && !clips[id].anim)) return Promise.resolve(false); if (hd.has(id)) { if (onProgress) hd.get(id).subs.push(onProgress); return hd.get(id).p; } const subs = onProgress ? [onProgress] : [];
  const p = (async () => { const [key, kind] = id.split('/'), a = await animationOf(key, kind); if (!a) return false; const fresh = (await search(DOC.art, { 'asset-type18': 'Animations', q: a.title }, 1, 50)).list.find((x) => x.id === a.id); if (!fresh) return false; const d = (await (await get(`${B}/api/viewer/data/${fresh.token}?document_id=${DOC.art}`)).json()).asset, z = (d.attachments || []).find((x) => /zip/i.test(x.ext)); if (!z) return false; const c = { ...(await job('zip', { url: z.link, size: z.filesize * 1000 }, (q) => subs.forEach((f) => f(q)))), title: a.title, anim: true }, sd = clips[id] || (await db.get('clips', `sd:${VER}:${id}`)); if (sd) { const m = await job('align', { sd, hd: c }); if (m.offset >= 0) { c.blobs = c.blobs.slice(m.offset, m.offset + sd.frames); c.frames = c.blobs.length; } c.duration = sd.duration; c.fps = c.frames / sd.duration; } /* same poses at the same time as the preview */ await db.set('clips', `hd:${VER}:${id}`, c); put(id, c); return true; })().finally(() => hd.delete(id)); hd.set(id, { p, subs }); return p;
}
export async function officialFont(re, onProgress) { const page = await (await get(`${B}/api/document/page/-/2002`)).json(), found = []; (function walk(o) { if (o && typeof o === 'object') { if (o.token && o.ext === 'zip') found.push(o); Object.values(o).forEach(walk); } })(page); const a = found.find((x) => re.test(x.title || x.filename || '')); if (!a) throw new Error('팬 키트에서 글꼴을 찾지 못했습니다'); return job('font', { url: `${B}/api/attachment/download/${a.token}` }, onProgress); }
