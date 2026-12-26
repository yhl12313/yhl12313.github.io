// Live access to the official Brawl Stars Fan Kit (fankit.supercell.com). Nothing from it is stored in this repository.
import { db } from './store.js';
import { TIERS } from '../engine/worlds.js';
const B = 'https://fankit.supercell.com';
export const DOC = { art: 324, logo: 325, audio: 373 };
const norm = (s) => String(s).toLowerCase().normalize('NFC').replace(/[\s._\-&'’]/g, '');
async function get(url, tries = 3) { for (let i = 0; ; i++) { try { const r = await fetch(url); if (r.ok) return r; if (i >= tries - 1 || (r.status < 500 && r.status !== 429)) throw new Error(`팬 키트 응답 오류 (${r.status})`); } catch (e) { if (i >= tries - 1) throw new Error(e.message.includes('팬 키트') ? e.message : '팬 키트에 연결하지 못했습니다. 인터넷 연결을 확인하세요'); } await new Promise((r) => setTimeout(r, 700 * 2 ** i)); } }
export async function search(doc, params, page = 1, limit = 100) { const j = await (await get(`${B}/api/assets/search/${doc}?` + new URLSearchParams({ limit, page, order: 'RELEVANCE', ...params }))).json(); return { list: j.data || [], more: !!j.hasMore }; }
export const original = (a) => a.generic_url.split('?')[0];
export const sized = (url, q) => (/\.gif$/i.test(url) ? url : `${url}?${q}`);
const slim = (a) => ({ id: a.id, title: a.title.trim(), url: original(a), w: a.width, h: a.height, ext: a.ext });

export let BRAWLERS = {}, COLORS = {}; let STILLS = {}; const json = async (f) => (await fetch(new URL('../data/' + f, import.meta.url))).json();
export async function loadBrawlers() { [BRAWLERS, COLORS, STILLS] = await Promise.all([json('brawlers.json'), json('colors.json').catch(() => ({})), json('stills.json').catch(() => ({}))]); return BRAWLERS; }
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
// The default look, checked by eye: some Fan Kit files called "default" are other skins, pins or turrets. { s: standing, w: win, l: lose } = [title, file, standing height], or { at } = a moment of the win animation.
const CDN = 'https://media.ffycdn.net/eu/supercell/';
function poseOf(key, what) { const p = STILLS[key]?.[what === 'win' ? 'w' : what === 'lose' ? 'l' : 's'] || STILLS[key]?.s; return p && { title: p[0], url: CDN + p[1], ref: p[2] }; }
// Brawlers newer than that list: go by the name.
export async function stillOf(key) {
  const own = [norm(key), norm(BRAWLERS[key].fankit)], l = (await skinsOf(key)).filter((a) => own.some((o) => norm(a.title).startsWith(o))), score = (a) => { const t = a.title.toLowerCase(); return /_default(_\d+)?$/.test(t) ? 0 : /_default_happy/.test(t) ? 1 : /_default/.test(t) && !/sad|pin/.test(t) ? 2 : 9; }, s = l.filter((a) => score(a) < 9).sort((x, y) => score(x) - score(y) || y.h - x.h)[0]; if (s) return s;
  const p = await list('Brawler Portraits', key, { brawler59: BRAWLERS[key].fankit }); return p[0] || l[0] || null;
}
let faces; // brawler key -> small portrait address
export const portraits = () => (faces ??= list('Brawler Portraits').then((l) => { const m = {}; for (const [k, b] of Object.entries(BRAWLERS)) { const w = [norm(k), norm(b.fankit)], a = l.find((x) => w.some((q) => norm(x.title) === 'portrait' + q)) || l.find((x) => w.some((q) => norm(x.title).replace(/^portrait/, '').replace(/portrait$/, '') === q)) || l.find((x) => w.some((q) => q.length > 3 && norm(x.title).includes(q))); if (a) m[k] = a.url; } return m; }).catch((e) => { faces = null; throw e; }));

// ---- worker ----------------------------------------------------------------
let W, seq = 0; const wait = new Map();
function job(type, args, onProgress, started) { if (!W) { W = new Worker(new URL('./clip-worker.js', import.meta.url)); W.onmessage = ({ data: d }) => { const w = wait.get(d.id); if (!w) return; if (d.progress) return w.p?.(d.progress); wait.delete(d.id); d.error ? w.j(Object.assign(new Error(d.error), { stopped: d.stopped })) : w.r(d.ok); }; } return new Promise((r, j) => { const id = ++seq; started?.(() => W.postMessage({ type: 'cancel', args: id })); wait.set(id, { r, j, p: onProgress }); W.postMessage({ id, type, args }); }); }

export const soundsIn = (blob) => job('sounds', { blob });

// ---- clips: "rank:TIER", "<brawler>/win", "/lose", "/still", "/skin:TITLE", "/pin:TITLE", "file:ID" ---------------------
export const clips = {}; const loading = new Map(), VER = 4; let uid = 0;
// Animations that are empty for a long stretch, or carry a wrong frame rate: [first frame, last frame, whole length, fps]. Played there and back so the loop has no jump. Cut in memory; the stored clip stays whole.
const CUT = { 'melodie/win': [237, 299, 500, 30] };
// GIFs saved by an earlier version were timed too slowly: these are 60 pictures a second. (Fan Kit GIFs cannot say 60, and the ones cut at 500 pictures carry the rest of their time on the last.)
const SIXTY = new Set('shade/win shade/lose meeple/win meeple/lose ollie/win ollie/lose lumi/win lumi/lose finx/win finx/lose juju/win juju/lose mina/win mina/lose ziggy/win ziggy/lose jae/win jae/lose trunk/win alli/win kaze/win kaze/lose buzzlightyear/win buzzlightyear/lose'.split(' '));
const timed = (id, c) => { const v = c?.anim && !c.paced && (SIXTY.has(id) ? 60 : id === 'melodie/win' ? 30 : 0); return v ? { ...c, fps: v, duration: c.frames / v } : c; };
const put = (id, c) => { c = timed(id, c); const q = CUT[id], k = q && c.frames >= q[2] ? c.frames / q[2] : 0; if (k) { const one = c.blobs.slice(Math.round(q[0] * k), Math.round(q[1] * k)), blobs = [...one, ...one.slice(1, -1).reverse()]; c = { ...c, blobs, frames: blobs.length, fps: q[3], duration: blobs.length / q[3], cut: true }; } return (clips[id] = { ...c, uid: ++uid }); };
export const clipState = (id) => (loading.has(id) ? 'loading' : clips[id] ? 'ready' : 'none');
// Pictures and trims made before this version are made again; animation frames already on the device stay.
// The ones listed here were once stored with a part missing or as another skin, so those are fetched again.
const MADE = 6, REDO = Object.fromEntries('melodie/win kaze/win gray/win jacky/lose eve/win juju/win meeple/win alli/win'.split(' ').map((k) => [k, 7])), stamp = (id) => Math.max(MADE, REDO[id] || 0), fresh = (id, c) => c && ((c.anim && !REDO[id]) || c.v >= stamp(id));
const momentOf = (c, at, title) => ({ ...c, frames: 1, fps: 1, duration: 1, kind: 'still', anim: false, blobs: [c.blobs[Math.min(c.frames - 1, Math.floor(c.frames * at))]], title, of: true });
export function loadClip(id, onProgress) {
  if (clips[id]) return Promise.resolve(clips[id]); if (loading.has(id)) return loading.get(id);
  const p = (async () => {
    const sd = await db.get('clips', `sd:${VER}:${id}`), big = await db.get('clips', `hd:${VER}:${id}`); if (fresh(id, big)) { if (big.v >= MADE || !sd) return put(id, big); const m = await job('align', { sd, hd: big }).catch(() => ({})), r = m.body?.refHeight; if (r && Math.abs(r / big.refHeight - 1) < 0.12) { Object.assign(big, m.body, { v: MADE }); db.set('clips', `hd:${VER}:${id}`, big); return put(id, big); } await db.del('clips', `hd:${VER}:${id}`); /* measured wrongly before: fetch it again */ } if (fresh(id, sd)) return put(id, sd); let c;
    if (id.startsWith('file:')) { const f = await db.get('files', id.slice(5)); if (!f) throw new Error('이 브라우저에 등록되지 않은 이미지입니다'); c = await job(/gif/.test(f.blob.type) ? 'gif' : 'image', { blob: f.blob }, onProgress); }
    else if (id.startsWith('rank:')) { const w = TIERS[id.slice(5)]; if (!w) throw new Error(`알 수 없는 티어: ${id.slice(5)}`); c = { ...(await job('rank', { url: w.clip }, onProgress)), title: `ranked_${id.slice(5)}_26` }; }
    else {
      const [key, what] = [id.slice(0, id.indexOf('/')), id.slice(id.indexOf('/') + 1)]; if (!BRAWLERS[key]) throw new Error(`알 수 없는 브롤러: ${key}`); let a = null;
      if (what === 'win' || what === 'lose') { a = await animationOf(key, what); if (a) c = { ...(await job('gif', { url: a.url }, onProgress)), title: a.title, anim: true }; }
      const named = /^(skin|pin):/.test(what), at = STILLS[key]?.at; if (!c && !named && at !== undefined && (await animationOf(key, 'win'))) return put(id, { ...momentOf(await loadClip(`${key}/win`, onProgress), at, `${key}_win`), fallback: what !== 'still' });
      if (!c && !named) { const p = poseOf(key, what); if (p) c = await job('image', { url: p.url, ref: p.ref }, onProgress).then((x) => ({ ...x, title: p.title, fallback: what !== 'still' })).catch(() => null); }
      if (!c) { if (what.startsWith('skin:')) a = (await skinsOf(key)).find((x) => x.title === what.slice(5)); else if (what.startsWith('pin:')) a = (await pinsOf(key)).find((x) => x.title === what.slice(4)); else a = await stillOf(key); if (!a) throw new Error(`${nameOf(key)}의 이미지를 팬 키트에서 찾지 못했습니다`); c = { ...(await job('image', { url: a.url }, onProgress)), title: a.title, fallback: what === 'win' || what === 'lose' }; }
    }
    c.v = stamp(id); db.set('clips', `sd:${VER}:${id}`, c); return put(id, c);
  })().finally(() => loading.delete(id)); loading.set(id, p); return p;
}
// The original PNG sequence (17-75 MB). Replaces the GIF frames in place once processed.
const hd = new Map(), noHD = new Set(), huge = new Map(), LIMIT = 1e9, baseOf = (id) => (clips[id]?.of ? `${id.split('/')[0]}/win` : id);
export const needsHD = (id) => !!clips[id] && !clips[id].hd && (clips[id].anim || !!clips[id].of) && !noHD.has(baseOf(id)) && !huge.has(baseOf(id));
export const hugeHD = (id) => (clips[id] && !clips[id].hd && huge.get(baseOf(id))) || 0; // too large to fetch without asking
export const stopHD = (id) => hd.get(baseOf(id))?.stop?.();
// Originals the Fan Kit keeps with another animation, and the right one where an animation carries two.
const HELD = { 'meg/win': 'max/win' };
// Two originals carry leftovers outside the picture (parts parked off screen, outlines below the floor): [x, y, width, height] of what the GIF shows.
const ONLY = { 'jacky/lose': [0, 0, 737, 1254], 'eve/win': [0, 1900, 969, 1160] };
// Kaze changes from geisha to ninja halfway, and the Fan Kit keeps the two in separate files to be laid over each other. at: where the second begins in the first; both are at the same scale.
const JOIN = { 'kaze/win': { files: ['kazewingeisha', 'kazewinninja'], at: [2797, 2191], view: [3490, 1900, 2000, 1500] } };
function zipFor(files, name) { const L = (files || []).filter((x) => /zip/i.test(x.ext)); return L.find((x) => norm(x.title || x.filename || '').includes(norm(name.replace('/', '')))) || L[0]; }
export function loadHD(id, onProgress, any) {
  if (clips[id]?.of) return (async () => { const b = baseOf(id); await loadClip(b); await loadHD(b, onProgress, any); if (!clips[b].hd) return false; const { fallback, title } = clips[id]; put(id, { ...momentOf(clips[b], STILLS[id.split('/')[0]].at, title), fallback }); return true; })();
  if (clips[id]?.hd || (clips[id] && !clips[id].anim)) return Promise.resolve(false); if (hd.has(id)) { if (onProgress) hd.get(id).subs.push(onProgress); return hd.get(id).p; } const subs = onProgress ? [onProgress] : [], me = { subs, stop: null };
  me.p = (async () => { const [key, kind] = (HELD[id] || id).split('/'), a = await animationOf(key, kind); if (!a) { noHD.add(id); return false; } const asset = (await search(DOC.art, { 'asset-type18': 'Animations', q: a.title }, 1, 50)).list.find((x) => x.id === a.id); if (!asset) { noHD.add(id); return false; } const d = (await (await get(`${B}/api/viewer/data/${asset.token}?document_id=${DOC.art}`)).json()).asset, J = JOIN[id], [z, z2] = J ? J.files.map((f) => (d.attachments || []).find((x) => norm(x.title || x.filename || '').startsWith(f))) : [zipFor(d.attachments, HELD[id] ? id : a.title)]; if (!z || (J && !z2)) { noHD.add(id); return false; } if (z.filesize * 1024 > LIMIT && !any) { huge.set(id, z.filesize * 1024); return false; } const sd = timed(id, (!clips[id]?.cut && clips[id]) || (await db.get('clips', `sd:${VER}:${id}`))), c = { ...(await job('zip', { url: z.link, size: z.filesize * 1024, sd, only: J?.view || ONLY[id], over: z2 && { url: z2.link, size: z2.filesize * 1024, at: J.at } }, (q) => subs.forEach((f) => f(q)), (stop) => { me.stop = stop; })), title: a.title, anim: true, v: stamp(id) }; if (c.differs) { noHD.add(id); return false; } if (sd) { const m = await job('align', { sd, hd: c, sized: true }), same = m.offset >= 0; if (same) c.blobs = c.blobs.slice(m.offset, c.whole ? undefined : m.offset + sd.frames); const all = c.blobs.length; c.fps = same ? sd.fps : (all * sd.fps) / sd.frames; c.blobs = c.blobs.filter(Boolean); c.frames = c.blobs.length; c.duration = c.frames / c.fps; c.paced = true; } /* same poses at the same time as the preview */ await db.set('clips', `hd:${VER}:${id}`, c); put(id, c); if (navigator.userAgentData) navigator.storage?.persist?.().catch(() => {}); /* Chrome decides without asking */ return true; })().finally(() => hd.delete(id)); hd.set(id, me); return me.p;
}
export async function officialFont(re, onProgress) { const page = await (await get(`${B}/api/document/page/-/2002`)).json(), found = []; (function walk(o) { if (o && typeof o === 'object') { if (o.token && o.ext === 'zip') found.push(o); Object.values(o).forEach(walk); } })(page); const a = found.find((x) => re.test(x.title || x.filename || '')); if (!a) throw new Error('팬 키트에서 글꼴을 찾지 못했습니다'); return job('font', { url: `${B}/api/attachment/download/${a.token}` }, onProgress); }
