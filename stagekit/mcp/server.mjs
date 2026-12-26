#!/usr/bin/env node
// STAGEKIT MCP server. Speaks MCP over stdio to Claude Code or Codex, and hands the work to the STAGEKIT page open in the
// user's browser through a small HTTP hub on 127.0.0.1. No dependencies, no outside traffic, works on Node 18 and later.
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import crypto from 'node:crypto'; import { spawn } from 'node:child_process';

const VERSION = '1.0.0', PORT = +(process.env.STAGEKIT_PORT || 47615), SITE = process.env.STAGEKIT_URL || 'https://yhl12313.github.io/stagekit/', HOME = process.env.STAGEKIT_HOME || path.join(os.homedir(), '.stagekit');
const ORIGINS = new Set([new URL(SITE).origin, 'https://yhl12313.github.io']), HOSTS = new Set([`127.0.0.1:${PORT}`, `localhost:${PORT}`]);
const log = (...a) => process.stderr.write(`[stagekit] ${a.join(' ')}\n`), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// One key per computer, readable only by this user. It proves that the page was opened by a tool running here.
function key() { const f = path.join(HOME, 'key'); try { const k = fs.readFileSync(f, 'utf8').trim(); if (k.length >= 32) return k; } catch { /* first run */ } fs.mkdirSync(HOME, { recursive: true, mode: 0o700 }); const k = crypto.randomBytes(24).toString('hex'); try { fs.writeFileSync(f, k, { mode: 0o600, flag: 'wx' }); return k; } catch { return fs.readFileSync(f, 'utf8').trim(); } }
const KEY = key(), same = (v) => { const a = Buffer.from(String(v || '')), b = Buffer.from(KEY); return a.length === b.length && crypto.timingSafeEqual(a, b); };
let who = 'AI 도구';

// ---- hub: the first server to start owns the port, later ones pass their calls through it ---------------------------
const tabs = new Map(), waiting = new Map(); let hub = null, seq = 0;
const live = () => [...tabs.values()].filter((t) => t.res || t.busy || Date.now() - t.at < 4000).sort((a, b) => b.seen - a.seen)[0] || null;
function pump(t) { if (!t.res || !t.queue.length) return; const q = t.queue.shift(), r = t.res; t.res = null; clearTimeout(t.timer); t.busy = q.id; r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(q)); }
function dispatch(method, params, from, ms = 50000) {
  const t = live(); if (!t) return Promise.reject(new Error('NO_PAGE')); const id = ++seq;
  return new Promise((res, rej) => { const timer = setTimeout(() => { waiting.delete(id); if (t.busy === id) t.busy = null; t.queue = t.queue.filter((q) => q.id !== id); rej(new Error('사이트가 제때 답하지 않았습니다. 브라우저에서 STAGEKIT 탭이 보이는 상태인지 확인하세요')); }, ms); waiting.set(id, { res, rej, timer, t }); t.queue.push({ id, method, params, who: from }); pump(t); });
}
const body = (q, max) => new Promise((res, rej) => { const L = []; let n = 0; q.on('data', (c) => { n += c.length; if (n > max) { rej(new Error('너무 큽니다')); q.destroy(); } else L.push(c); }); q.on('end', () => res(Buffer.concat(L))); q.on('error', rej); });
// Exports land in Videos/STAGEKIT unless a path is given. Only .mp4, and an existing file is never overwritten.
function target(want, name) { let f = want ? path.resolve(want.replace(/^~(?=[\\/]|$)/, os.homedir())) : ''; const clean = (name || 'stagekit.mp4').replace(/[\\/:*?"<>|\x00-\x1f]/g, '').slice(0, 80) || 'stagekit.mp4', vids = path.join(os.homedir(), process.platform === 'darwin' ? 'Movies' : 'Videos', 'STAGEKIT'); if (!f) f = path.join(vids, clean); else if (!/\.mp4$/i.test(f)) f = path.join(f, clean); if (!/\.mp4$/i.test(f)) f += '.mp4'; fs.mkdirSync(path.dirname(f), { recursive: true }); const p = path.parse(f); for (let i = 2; fs.existsSync(f); i++) f = path.join(p.dir, `${p.name}-${i}.mp4`); return f; }
async function handle(q, r) {
  const o = q.headers.origin, u = new URL(q.url, 'http://x'), send = (c, j) => { r.writeHead(c, { 'content-type': 'application/json' }); r.end(JSON.stringify(j)); };
  if (!HOSTS.has(q.headers.host)) return send(421, { error: 'host' }); // a foreign name pointing here is a rebinding attempt
  if (o) { if (!ORIGINS.has(o)) return send(403, { error: 'origin' }); r.setHeader('access-control-allow-origin', o); r.setHeader('vary', 'origin'); r.setHeader('access-control-allow-headers', 'x-stagekit-key, content-type'); r.setHeader('access-control-allow-methods', 'GET, POST'); r.setHeader('access-control-allow-private-network', 'true'); r.setHeader('access-control-max-age', '600'); }
  if (q.method === 'OPTIONS') { r.writeHead(204); return r.end(); } if (!same(q.headers['x-stagekit-key'])) return send(403, { error: 'key' });
  if (o && u.pathname === '/poll') {
    const id = u.searchParams.get('tab') || 'x', t = tabs.get(id) || { queue: [] }; tabs.set(id, t); t.res?.writeHead(204).end(); clearTimeout(t.timer); Object.assign(t, { res: r, busy: null, at: Date.now(), seen: +u.searchParams.get('seen') || 0 });
    if (u.searchParams.get('hi') && !t.queue.length) { t.res = null; r.writeHead(204); return r.end(); } // first contact: answer at once so the page can say it is connected
    t.timer = setTimeout(() => { if (t.res === r) { t.res = null; t.at = Date.now(); r.writeHead(204); r.end(); } }, 25000); r.on('close', () => { if (t.res === r) { t.res = null; clearTimeout(t.timer); t.at = 0; } }); for (const [k, v] of tabs) if (!v.res && !v.busy && Date.now() - v.at > 60000) tabs.delete(k); return pump(t);
  }
  if (o && u.pathname === '/reply' && q.method === 'POST') { const j = JSON.parse(await body(q, 4e7)), w = waiting.get(j.id); if (w) { waiting.delete(j.id); clearTimeout(w.timer); w.t.busy = null; w.t.at = Date.now(); j.error ? w.rej(new Error(j.error)) : w.res(j.result); } return send(200, {}); }
  if (o && u.pathname === '/upload' && q.method === 'POST') { try { const f = target(u.searchParams.get('path'), u.searchParams.get('name')), out = fs.createWriteStream(f, { flags: 'wx' }); await new Promise((a, b) => { q.pipe(out); out.on('finish', a); out.on('error', b); q.on('aborted', () => b(new Error('전송이 끊겼습니다'))); }); return send(200, { path: f }); } catch (e) { return send(500, { error: e.message }); } }
  // Calls from another STAGEKIT server on this computer. Browsers always send an Origin with POST, so pages cannot reach these.
  if (!o && u.pathname === '/call' && q.method === 'POST') { const j = JSON.parse(await body(q, 9e7)); try { return send(200, { result: await dispatch(j.method, j.params, j.who, j.ms) }); } catch (e) { return send(200, { error: e.message }); } }
  if (!o && u.pathname === '/status') return send(200, { ok: true, page: !!live(), version: VERSION }); send(404, { error: 'path' });
}
const listen = () => new Promise((res) => { const s = http.createServer((q, r) => handle(q, r).catch((e) => { try { r.writeHead(500); r.end(JSON.stringify({ error: e.message })); } catch { /* already gone */ } })); s.requestTimeout = 0; s.once('error', () => res(null)); s.listen(PORT, '127.0.0.1', () => { s.on('error', (e) => log(e.message)); res(s); }); });
const relay = async (p, j) => { const r = await fetch(`http://127.0.0.1:${PORT}${p}`, { method: j ? 'POST' : 'GET', headers: { 'x-stagekit-key': KEY }, body: j && JSON.stringify(j) }); if (r.status === 403 || r.status === 404 || r.status === 421) throw new Error(`포트 ${PORT}을 다른 프로그램이 쓰고 있습니다. STAGEKIT_PORT로는 바꿀 수 없으니 그 프로그램을 끄세요`); return r.json(); };
async function ensure() { if (!hub) hub = await listen(); return hub; }
async function page(method, params, ms) { for (let i = 0; ; i++) { if (await ensure()) return dispatch(method, params, who, ms); try { const j = await relay('/call', { method, params, who, ms }); if (j.error) throw new Error(j.error); return j.result; } catch (e) { if (e.cause?.code !== 'ECONNREFUSED' || i > 2) throw e; } } }
const connected = async () => { if (await ensure()) return !!live(); try { return (await relay('/status')).page; } catch (e) { if (e.cause) return false; throw e; } };
function browse(u) { const [c, a] = process.platform === 'win32' ? ['rundll32', ['url.dll,FileProtocolHandler', u]] : process.platform === 'darwin' ? ['open', [u]] : ['xdg-open', [u]]; return new Promise((r) => { const p = spawn(c, a, { stdio: 'ignore', detached: true }); p.on('error', () => r(false)); p.on('spawn', () => { p.unref(); r(true); }); }); }

// ---- tools -----------------------------------------------------------------------------------------------------------
const S = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false }), str = (description) => ({ type: 'string', description }), num = (description) => ({ type: 'number', description }), ref = { description: '장면 번호(1부터) 또는 장면 id', anyOf: [{ type: 'number' }, { type: 'string' }] };
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', ogg: 'audio/ogg', ttf: 'font/ttf', otf: 'font/otf', woff: 'font/woff', woff2: 'font/woff2' };
const wait = async (P, ms) => { const end = Date.now() + ms; let s; do { s = await page('export_status', {}); P?.(s.progress ?? 0, s.stage); if (s.done || s.error) return s; await sleep(1500); } while (Date.now() < end); return { ...s, next: '아직 저장하는 중입니다. stagekit_export_status를 다시 부르세요' }; };
const TOOLS = [
  { name: 'stagekit_open', description: 'STAGEKIT(브롤스타즈 팬 쇼츠 편집 사이트)을 브라우저로 열고 연결합니다. 이미 연결되어 있으면 새로 열지 않고 지금 상태만 돌려줍니다. 작업을 시작할 때 가장 먼저 부르세요. 처음에는 사용자가 브라우저에서 "허용"을 눌러야 합니다.', inputSchema: S({}), async run() { if (!(await connected())) { const u = `${SITE}#ai=${KEY}`; if (!(await browse(u))) throw new Error(`브라우저를 열지 못했습니다. ${SITE}를 직접 열고 'AI 연결' 버튼을 눌러 주세요`); const end = Date.now() + 45000; while (!(await connected())) { if (Date.now() > end) return { connected: false, next: "브라우저에 STAGEKIT을 열었습니다. 사용자에게 '허용'을 눌러 달라고 하고(브라우저가 로컬 네트워크 접근을 물으면 그것도 허용), 그다음 stagekit_open을 다시 부르세요" }; await sleep(500); } } return { connected: true, state: await page('state', {}), next: '처음이라면 stagekit_guide를 읽으세요' }; } },
  { name: 'stagekit_guide', description: '쓸 수 있는 템플릿, 스타일, 효과, 요소 속성, 편집 명령 형식을 알려줍니다. 처음 편집하기 전에 한 번 읽으세요.', inputSchema: S({ topic: { type: 'string', enum: ['start', 'ops', 'templates', 'looks', 'scene', 'elements', 'voice', 'rules'], description: '비우면 전부' } }), readOnly: true, run: (a) => page('guide', a) },
  { name: 'stagekit_search', description: '공식 팬 키트에서 소스를 찾습니다. kind: brawler(key와 한국어 이름), voice(공식 대사 목록), skin, pin, image(배경과 소품), sound(공식 소리), sfx(내장 효과음), file(사용자가 등록한 파일과 서체).', inputSchema: S({ kind: { type: 'string', enum: ['brawler', 'voice', 'skin', 'pin', 'image', 'sound', 'sfx', 'file'] }, q: str('검색어. image와 sound는 영어'), brawler: str('voice, skin, pin에서 브롤러 key나 한국어 이름'), limit: num('최대 60') }, ['kind']), readOnly: true, run: (a) => page('search', a) },
  { name: 'stagekit_state', description: '지금 대지의 상태를 읽습니다. scene을 주면 그 장면의 요소를 속성까지 자세히 보여줍니다.', inputSchema: S({ scene: ref }), readOnly: true, run: (a) => page('state', a) },
  { name: 'stagekit_edit', description: "대지를 고칩니다. ops에 명령을 순서대로 담아 한 번에 보내세요. 하나라도 잘못되면 전부 취소되고 이유를 알려줍니다. 전체가 되돌리기 한 번으로 묶입니다. 예: [{op:'project',set:{title:'순위',style:'paper'}},{op:'add_scene',template:'popup',params:{brawler:'shelly',rank:3}},{op:'set',scene:1,id:'texts:name0',set:{size:0.8}}]. 형식은 stagekit_guide의 ops.", inputSchema: S({ ops: { type: 'array', items: { type: 'object', properties: { op: { type: 'string', enum: ['new_project', 'open_project', 'project', 'add_scene', 'scene', 'remove_scene', 'move_scene', 'copy_scene', 'add', 'set', 'remove'] } }, required: ['op'], additionalProperties: true } }, label: str('사용자 화면에 보일 짧은 설명') }, ['ops']), run: (a) => page('edit', a) },
  { name: 'stagekit_snapshot', description: '실제 렌더된 화면을 이미지로 봅니다. 고친 뒤에는 꼭 확인하세요. 아무것도 주지 않으면 장면마다 한 장, scene을 주면 그 장면의 흐름, times(영상 전체 기준 초)를 주면 그 순간들을 보여줍니다. 4장 이하면 요소 위치(0~1)도 함께 줍니다.', inputSchema: S({ scene: ref, times: { type: 'array', items: { type: 'number' }, maxItems: 16 }, frames: num('scene일 때 장수, 최대 8'), width: num('한 장의 가로 픽셀, 160~720. 기본 300') }), readOnly: true, async run(a) { const { image, mime, ...rest } = await page('snapshot', a, 90000); return { _content: [{ type: 'image', data: image, mimeType: mime }, { type: 'text', text: JSON.stringify(rest) }] }; } },
  { name: 'stagekit_add_file', description: '이 컴퓨터의 이미지, 소리, 서체 파일을 대지에서 쓸 수 있게 등록합니다. 사용자가 쓰라고 한 파일에만 쓰세요. 돌려받은 file:ID를 edit에 넣습니다.', inputSchema: S({ path: str('파일 경로. png, jpg, webp, gif, mp3, wav, m4a, ogg, ttf, otf, woff') }, ['path']), async run({ path: p }) { const f = path.resolve(p.replace(/^~(?=[\\/]|$)/, os.homedir())), mime = MIME[path.extname(f).slice(1).toLowerCase()]; if (!mime) throw new Error('이미지, 소리, 서체 파일만 넣을 수 있습니다'); const s = fs.statSync(f); if (!s.isFile() || s.size > 4e7) throw new Error('40MB 이하 파일만 넣을 수 있습니다'); return page('file', { name: path.basename(f), mime, data: fs.readFileSync(f).toString('base64') }); } },
  { name: 'stagekit_export', description: '영상을 MP4로 저장합니다. 기본 위치는 동영상/STAGEKIT 폴더. 오래 걸리면 진행률을 돌려주니 stagekit_export_status로 이어서 기다리세요. 사용자가 저장을 원할 때만 부르세요.', inputSchema: S({ path: str('저장할 .mp4 경로나 폴더. 있는 파일은 덮어쓰지 않습니다'), res: { type: 'number', enum: [1, 0.667], description: '1은 1080p, 0.667은 720p' }, fps: { type: 'number', enum: [30, 60] }, hd: { type: 'boolean', description: '고화질 원본 사용. 캐릭터마다 17~75MB를 받습니다. 빠른 시안은 false' } }), async run(a, P) { await page('export', a); return wait(P, 45000); } },
  { name: 'stagekit_export_status', description: '진행 중인 저장 작업을 최대 45초 기다리며 확인합니다.', inputSchema: S({}), readOnly: true, run: (_, P) => wait(P, 45000) },
  { name: 'stagekit_undo', description: '최근 편집을 되돌립니다.', inputSchema: S({ steps: num('되돌릴 횟수. 기본 1') }), run: (a) => page('undo', a) },
];
const HELP = "STAGEKIT은 브롤스타즈 팬 쇼츠를 만드는 웹 편집기입니다. stagekit_open으로 연결하고, stagekit_guide를 읽고, stagekit_edit으로 한꺼번에 고치고, stagekit_snapshot으로 눈으로 확인한 다음, 사용자가 원하면 stagekit_export로 저장하세요.";

// ---- MCP over stdio, one JSON message per line ------------------------------------------------------------------------
const out = (m) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n');
async function rpc({ id, method, params = {} }) {
  const ok = (result) => id !== undefined && out({ id, result });
  if (method === 'initialize') { const n = params.clientInfo?.name || ''; who = /claude/i.test(n) ? 'Claude Code' : /codex/i.test(n) ? 'Codex' : n.slice(0, 24) || who; return ok({ protocolVersion: ['2024-11-05', '2025-03-26', '2025-06-18', '2025-11-25'].includes(params.protocolVersion) ? params.protocolVersion : '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'stagekit', title: 'STAGEKIT', version: VERSION }, instructions: HELP }); }
  if (method === 'ping') return ok({}); if (method === 'tools/list') return ok({ tools: TOOLS.map(({ name, description, inputSchema, readOnly }) => ({ name, description, inputSchema, annotations: { readOnlyHint: !!readOnly, destructiveHint: false, openWorldHint: false } })) });
  if (method === 'tools/call') {
    const t = TOOLS.find((x) => x.name === params.name); if (!t) return out({ id, error: { code: -32602, message: `Unknown tool: ${params.name}` } }); const tok = params._meta?.progressToken;
    try { const r = await t.run(params.arguments || {}, (p, message) => tok !== undefined && out({ method: 'notifications/progress', params: { progressToken: tok, progress: p, total: 100, message } })); return ok({ content: r?._content || [{ type: 'text', text: typeof r === 'string' ? r : JSON.stringify(r, null, 1) }] }); }
    catch (e) { return ok({ isError: true, content: [{ type: 'text', text: e.message === 'NO_PAGE' ? '연결된 STAGEKIT 탭이 없습니다. stagekit_open을 먼저 부르세요' : e.message }] }); }
  }
  if (id !== undefined && method) out({ id, error: { code: -32601, message: `Method not found: ${method}` } });
}
let buf = ''; process.stdin.setEncoding('utf8'); process.stdin.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!l) continue; let m; try { m = JSON.parse(l); } catch { out({ id: null, error: { code: -32700, message: 'Parse error' } }); continue; } for (const q of [].concat(m)) rpc(q).catch((e) => log(e.stack)); } });
process.stdin.on('end', () => process.exit(0)); process.stdout.on('error', () => process.exit(0)); ensure();
// A later server takes over the port when the one holding it goes away, so an open page finds its way back.
setInterval(() => { if (!hub) ensure(); }, 3000).unref();
