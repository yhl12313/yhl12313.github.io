// The link between this page and an AI tool on the same computer (Claude Code, Codex). The tool runs a small local server;
// this page asks it for work. Nothing is sent anywhere else, and nothing happens until the user allows it.
import { h, btn, icon, iconBtn, modal, note, row, section, seg, toast } from './ui.js';
import * as ops from './aiops.js';

const HUB = 'http://127.0.0.1:47615', tab = Math.random().toString(36).slice(2, 10), HERE = new URL('../mcp/', import.meta.url).href;
const st = { key: '', on: false, state: 'off', who: '', seen: Date.now() }; let ctl = null, slot = null, dlg = null, tries = 0;
const mem = { get: () => { try { return localStorage.getItem('sk-ai') || ''; } catch { return ''; } }, set: (v) => { try { v ? localStorage.setItem('sk-ai', v) : localStorage.removeItem('sk-ai'); } catch { /* private mode */ } } };
addEventListener('focus', () => { st.seen = Date.now(); }); addEventListener('pointerdown', () => { st.seen = Date.now(); }, true);
const call = (path, o = {}) => fetch(HUB + path, { ...o, cache: 'no-store', headers: { 'x-stagekit-key': st.key, ...o.headers } });

const DO = { state: ops.state, edit: ops.edit, search: ops.search, snapshot: ops.snapshot, guide: ops.guide, undo: ops.undoAI, file: ops.addFile, export_status: ops.exportStatus, export: (p) => ops.exportVideo({ ...p, upload: async (blob, name) => { const r = await call(`/upload?name=${encodeURIComponent(name)}&path=${encodeURIComponent(p.path || '')}`, { method: 'POST', body: blob }); const j = await r.json(); if (!r.ok) throw new Error(j.error || '파일을 옮기지 못했습니다'); return j; } }) };
// Chrome asks before a website may talk to programs on this computer. A refusal looks like any other network error, so ask the browser.
async function blocked() { for (const name of ['loopback-network', 'local-network-access']) try { const p = await navigator.permissions.query({ name }); p.onchange = () => { tries = 0; dlg?.draw(); }; return p.state === 'denied'; } catch { /* older browser */ } return false; }
async function serve(q) { let out; try { const f = DO[q.method]; if (!f) throw new Error(`이 사이트는 '${q.method}'를 모릅니다. 새로고침해 보세요`); out = { id: q.id, result: await f(q.params || {}) }; } catch (e) { out = { id: q.id, error: e.message || String(e) }; } await call('/reply', { method: 'POST', body: JSON.stringify(out) }); }
async function loop() {
  const me = (ctl = new AbortController()); tries = 0;
  while (st.on && ctl === me) {
    try {
      const r = await call(`/poll?tab=${tab}&seen=${st.seen}${st.state === 'on' ? '' : '&hi=1'}`, { signal: me.signal }); if (r.status === 403) { st.on = false; mem.set(''); set('off'); toast('연결 열쇠가 바뀌었습니다. AI 도구에서 다시 열어 주세요', 'bad'); return; } if (!r.ok && r.status !== 204) throw new Error(r.status);
      if (st.state !== 'on') { set('on'); toast('AI 도구와 연결했습니다', 'good'); } tries = 0; if (r.status === 200) { const q = await r.json(); st.who = q.who || st.who; draw(); await serve(q); }
    } catch (e) { if (me.signal.aborted) return; const no = await blocked(); if (no !== st.no) { st.no = no; st.state = ''; if (no) toast('브라우저가 이 컴퓨터의 AI 도구와 연결하는 것을 막았습니다. 주소창 왼쪽 아이콘에서 허용해 주세요', 'bad'); } set('wait'); tries++; await new Promise((r) => setTimeout(r, Math.min(10000, 1000 * 1.5 ** Math.min(tries, 6)))); }
  }
}
function set(s) { if (st.state === s) return; st.state = s; draw(); dlg?.draw(); }
function draw() { if (!slot) return; const on = st.state === 'on'; slot.replaceChildren(btn(on ? st.who || 'AI 연결됨' : 'AI 연결', open, { icon: 'plug', title: on ? 'AI 도구와 연결되어 있습니다' : 'Claude Code나 Codex를 연결합니다' })); if (on) slot.firstChild.prepend(h('i')); }
export function aiButton() { slot = h('span.aibtn.hide-m'); draw(); return slot; }
const start = (key) => { st.key = key; st.on = true; mem.set(key); loop(); }, stopLink = () => { st.on = false; ctl?.abort(); mem.set(''); set('off'); toast('연결을 끊었습니다'); };

// The address opened by the AI tool carries the pairing key after '#', which browsers never send to a server.
export function initAI(hash) {
  const key = hash.startsWith('ai=') ? hash.slice(3).replace(/[^\w-]/g, '') : ''; if (key) history.replaceState(null, '', location.pathname);
  if (key && key !== mem.get()) return ask(key); if (key || mem.get()) start(key || mem.get());
}
function ask(key) {
  const d = modal('AI 도구가 이 대지를 편집하도록 허용할까요?', h('div', {}, h('p', { style: { marginTop: 0 } }, '이 컴퓨터에서 실행 중인 Claude Code나 Codex가 연결을 요청했습니다.'), h('ul.steps', {}, h('li', {}, '장면을 읽고 고칩니다. 모두 되돌리기로 취소할 수 있습니다'), h('li', {}, '미리보기 화면을 캡처해 확인합니다'), h('li', {}, 'MP4를 이 컴퓨터에 저장합니다')), h('p.note', {}, '이어서 브라우저가 이 기기의 앱이나 로컬 네트워크 접근을 물으면 그것도 허용해 주세요. 직접 요청하지 않았다면 거절하세요.'), row(btn('허용', () => { ok = true; d.close(); start(key); }, { class: 'key' }), btn('거절', () => d.close(), { class: 'soft' })))); let ok = false; d.addEventListener('close', () => { if (!ok) toast('연결하지 않았습니다'); });
}

// ---- how to connect -----------------------------------------------------------------------------------------
const copy = async (t) => { try { await navigator.clipboard.writeText(t); toast('복사했습니다', 'good'); } catch { toast('복사하지 못했습니다. 글을 직접 선택해 주세요', 'bad'); } };
const cmd = (t) => h('div.cmd', {}, t, iconBtn('copy', '복사', () => copy(t), { size: 16 }));
let os = /Win/i.test(navigator.platform) ? 'win' : 'nix';
const install = () => (os === 'win' ? `curl.exe -fsSL ${HERE}install.mjs -o "$env:TEMP\\stagekit-install.mjs"; node "$env:TEMP\\stagekit-install.mjs"` : `curl -fsSL ${HERE}install.mjs -o /tmp/stagekit-install.mjs && node /tmp/stagekit-install.mjs`);
const ASK = ['STAGEKIT 열어서 쉘리 3위, 콜트 2위, 레온 1위 순위 쇼츠를 종이 극장 스타일로 만들어 줘', '지금 대지에 엠즈를 찾는 용의자 퀴즈 장면을 추가하고 화면을 확인해 줘', '두 번째 장면 이름표를 키우고 MP4로 저장해 줘'];
function open() {
  const body = h('div'), d = modal('AI로 편집하기', body); dlg = { draw: () => body.replaceChildren(...view().filter(Boolean)) }; d.addEventListener('close', () => { dlg = null; }); dlg.draw();
  function view() {
    if (st.state === 'on') return [h('p.okbox', { style: { marginTop: 0 } }, `${st.who || 'AI 도구'}와 연결되어 있습니다. 터미널에서 말로 시키면 이 화면에 바로 반영됩니다.`), section('이렇게 말해 보세요', ...ASK.map(cmd)), h('p.note', {}, 'AI가 고친 내용도 되돌리기로 취소할 수 있습니다.'), row(btn('연결 끊기', () => { stopLink(); }, { class: 'soft' }))];
    return [h('p', { style: { marginTop: 0 } }, 'Claude Code나 Codex에게 말로 시키면 이 대지를 직접 편집합니다.'), st.state === 'wait' && h('p.warnbox', {}, st.no ? '브라우저가 이 컴퓨터의 프로그램과 연결하는 것을 막고 있습니다. 주소창 왼쪽의 사이트 설정 아이콘을 눌러 로컬 네트워크(이 기기의 앱) 접근을 허용으로 바꿔 주세요. 바꾸면 자동으로 이어집니다.' : '연결을 기다리는 중입니다. AI 도구를 켜면 자동으로 이어집니다.'),
      section('1. 처음 한 번 설치', seg('', { get: () => os, set: (v) => { os = v; setTimeout(() => dlg?.draw(), 0); } }, [['win', 'Windows (PowerShell)'], ['nix', 'macOS, Linux']]), h('div', { style: { height: '10px' } }), cmd(install()), h('p.note', {}, 'Node.js 18 이상이 필요합니다. 이 명령은 홈 폴더에 .stagekit 폴더를 만들고, 설치되어 있는 Claude Code와 Codex의 설정에 stagekit 서버를 등록하고, 사용법 스킬을 복사합니다. 끝에 --remove를 붙이면 모두 지웁니다.')),
      section('2. AI 도구를 새로 열고 말하기', cmd(ASK[0]), h('p.note', {}, 'AI가 이 사이트를 새 탭으로 열면 ‘허용’을 눌러 주세요. 한 번 허용한 브라우저는 다음부터 자동으로 연결됩니다.')),
      st.on && row(btn('기다리지 않기', stopLink, { class: 'soft' })), h('p.note', {}, '편집 내용은 이 컴퓨터 안에서만 오갑니다. AI 도구가 본 화면과 글은 해당 AI 서비스로 전송됩니다.')];
  }
}
