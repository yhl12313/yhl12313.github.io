// Export, sharing and project files.
import { app, undo, change, commit, getEngine, getSound, stop, load, resize, redraw } from './app.js';
import { h, btn, iconBtn, section, row, note, slider, toggle, seg, toast, modal, pickFile, menu } from './ui.js';
import { db } from './store.js';
import * as fk from './fankit.js';
import { fonts } from './fonts.js';
import { newProject, encode, check, uid } from './compile.js';
import { wav } from './audio.js';
import { canExport, exportMP4, save } from './export.js';
let drawOut = null;
const NOTICE = '이 콘텐츠는 비공식 팬 콘텐츠이며 Supercell의 승인을 받지 않았습니다. Supercell의 팬 콘텐츠 정책: www.supercell.com/fan-content-policy\nThis material is unofficial and is not endorsed by Supercell. For more information see Supercell\'s Fan Content Policy: www.supercell.com/fan-content-policy.';
const base = { res: 1, fps: 60, blur: 8, rate: 16, hd: true }, opt = base; let result = null, ctl = null;
const fileName = () => (app.P.title || 'stagekit').replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 60) || 'stagekit';
export async function runExport(ui, own) {
  const opt = { ...base, ...own }, P = app.P, eng = getEngine(), [bw, bh] = P.size, w = Math.round((bw * opt.res) / 2) * 2, H = Math.round((bh * opt.res) / 2) * 2; stop(); commit(); ctl = new AbortController(); app.busy = true; result = null; ui('준비하는 중', 0);
  try {
    await Promise.all(app.story.clips.map((c) => fk.loadClip(c).catch((e) => toast(`${e.message}. 이 캐릭터 없이 저장합니다`, 'bad'))));
    if (opt.hd) { const L = app.story.clips.filter((c) => fk.clips[c]?.anim && !fk.clips[c].hd); for (const [i, c] of L.entries()) { if (ctl.signal.aborted) throw new DOMException('', 'AbortError'); const nm = fk.nameOf(c.split('/')[0]); let stopHD; const quit = new Promise((_, j) => { stopHD = () => j(new DOMException('', 'AbortError')); ctl.signal.addEventListener('abort', stopHD, { once: true }); }); await Promise.race([fk.loadHD(c, (p) => ui(`${nm} 고화질 원본 ${p.stage === 'frames' ? `정리 ${Math.round((p.done / p.total) * 100)}%` : `${(p.done / 1e6).toFixed(0)}/${(p.total / 1e6).toFixed(0)}MB`} (${i + 1}/${L.length})`, p.total ? p.done / p.total : 0)).catch((e) => { toast(`${nm}: 원본을 받지 못해 GIF로 저장합니다`, 'bad'); }), quit]); } }
    ui('소리 섞는 중', 0); const sound = await getSound(); eng.setQuality(0); eng.resize(w, H); eng.setStory({ ...app.story, fps: opt.fps }, P.look); const r = await exportMP4({ engine: eng, story: app.story, sound, w, h: H, fps: opt.fps, sub: P.look.motion === 0 ? 1 : opt.blur, bitrate: opt.rate * 1e6 * opt.res ** 1.5, signal: ctl.signal, onProgress: (p, ms) => ui(`저장하는 중 ${Math.round(p * 100)}% · 약 ${Math.max(1, Math.round(ms / 1000))}초 남음`, p) }); result = { ...r, url: URL.createObjectURL(r.blob), name: `${fileName()}.mp4`, w, h: H }; app.lastExport = result; if (own) return result; save(r.blob, result.name); toast('영상을 저장했습니다', 'good'); if (!r.audio) toast('이 브라우저는 소리 저장을 지원하지 않아 소리 없이 저장했습니다. 아래 WAV를 함께 쓰세요', 'bad');
  } catch (e) { if (own) throw e; if (e.name === 'AbortError') toast('내보내기를 취소했습니다'); else { console.error(e); toast(`저장하지 못했습니다: ${e.message}`, 'bad'); } } finally { app.busy = false; ctl = null; eng.setStory(app.story, P.look); resize(); redraw(); drawOut?.(); }
}
export async function openJSON(f) { try { load(check(JSON.parse(await f.text())), {}); toast('프로젝트를 열었습니다'); } catch (e) { toast(`열지 못했습니다: ${e.message}`, 'bad'); } }
const copy = async (t, ok) => { try { await navigator.clipboard.writeText(t); toast(ok); } catch { const d = modal('복사하기', h('textarea', { rows: 6, value: t, readOnly: true })); d.querySelector('textarea').select(); } };
export async function share() { const u = `${location.origin}${location.pathname}#p=${await encode(app.P)}`, files = JSON.stringify(app.P).includes('file:') || fonts.some((f) => f.user && JSON.stringify(app.P).includes(f.id)); await copy(u, files ? '링크를 복사했습니다. 내 파일(서체, 이미지, 음악)은 링크에 들어가지 않습니다' : '링크를 복사했습니다'); app.shareUrl = u; }
export async function projectsModal() { app.resume = null; const L = (await db.all('projects')).filter(([k]) => k.startsWith('p:')).sort((a, b) => b[1].at - a[1].at), body = h('div.list'), d = modal('내 작업', body); body.replaceChildren(...(L.length ? L.map(([k, p]) => h('div.item', {}, h('button.nm', { type: 'button', onclick: () => { d.close(); try { load({ ...check(p), id: p.id }); } catch (e) { toast(e.message, 'bad'); } } }, p.title), h('small', {}, new Date(p.at).toLocaleDateString('ko-KR')), iconBtn('trash', '삭제', async (e) => { const r = e.currentTarget.closest('.item'); await db.del('projects', k); r.remove(); }))) : [h('p.empty', {}, '아직 작업한 영상이 없습니다')])); }
const blobUrls = new Map(); // "file:id" -> object URL for the renderer
export async function fileUrl(src) { if (!src?.startsWith('file:')) return src; if (!blobUrls.has(src)) { const f = await db.get('files', src.slice(5)); if (!f) return null; blobUrls.set(src, URL.createObjectURL(f.blob)); } return blobUrls.get(src); }
// ---- export dialog ------------------------------------------------------------------------
export function exportModal() {
  const body = h('div'), d = modal('내보내기', body); d.addEventListener('cancel', (e) => { if (app.busy) e.preventDefault(); }); d.addEventListener('close', () => { ctl?.abort(); drawOut = null; }); result = null;
  drawOut = () => {
    const o = (k) => ({ get: () => opt[k], set: (v) => { opt[k] = v; } }), P = app.P, dim = (r) => P.size.map((v) => Math.round((v * r) / 2) * 2).join('×'), lab = h('p.note', { role: 'status' }), bar = h('div.bar', { hidden: true }, h('i')), lost = app.story.clips.filter((c) => fk.clips[c]?.anim && !fk.clips[c].hd).length, set = h('fieldset', { style: { border: 0, padding: 0, margin: 0, minWidth: 0 } });
    set.append(section('영상', seg('해상도', o('res'), [[1, dim(1)], [2 / 3, dim(2 / 3)]]), seg('프레임', o('fps'), [[60, '60fps'], [30, '30fps']]), toggle('캐릭터 고화질 원본 사용', o('hd'), lost ? `${lost}개를 새로 받습니다. 하나에 17~75MB이고 처음 한 번만 받습니다` : '필요한 원본을 이미 갖고 있습니다')), h('details.sec', {}, h('summary', {}, '화질 세부 설정'), slider('비트레이트', o('rate'), { min: 4, max: 40, step: 1, unit: 'Mbps' }), seg('모션 블러 품질', o('blur'), [[1, '끔'], [4, '보통'], [8, '높음']])));
    const run = btn('MP4로 내보내기', () => { if (app.busy) { ctl?.abort(); return; } run.lastChild.textContent = '취소'; run.classList.replace('key', 'soft'); set.disabled = true; bar.hidden = false; runExport((t, v) => { lab.textContent = t; bar.firstChild.style.setProperty('--v', v); }); }, { class: 'key big', disabled: !canExport() });
    body.replaceChildren(...[set, h('div.ctl', {}, run, bar, lab), !canExport() && h('p.warnbox', {}, '이 브라우저는 영상 저장을 지원하지 않습니다. PC의 최신 Chrome이나 Edge에서 열어 주세요.'), result && h('div.ctl', {}, h('p.okbox', { style: { margin: 0 } }, `저장했습니다. ${result.w}×${result.h}, ${(result.blob.size / 1e6).toFixed(1)}MB`), h('video.result', { src: result.url, controls: true, playsInline: true, loop: true }), row(btn('파일 다시 저장', () => save(result.blob, result.name)))),
      section('다른 형식', row(btn('현재 화면 PNG', async () => { const e = getEngine(); stop(); app.busy = true; try { e.setQuality(0); e.resize(...P.size); await e.draw(app.T, 1); save(await new Promise((r) => e.canvas.toBlob(r, 'image/png')), `${fileName()}.png`); } finally { app.busy = false; resize(); redraw(); } }, { icon: 'bg' }), btn('소리만 WAV', async () => save(wav(await getSound()), `${fileName()}.wav`), { icon: 'sound' }))),
      section('올리기 전에', h('p.note', { style: { marginTop: 0 } }, '영상 설명란에 비공식 고지문을 넣어 주세요. 팬 콘텐츠는 유튜브 광고 수익을 빼고는 돈을 받을 수 없습니다. ', h('a', { href: 'https://supercell.com/en/fan-content-policy/', target: '_blank', rel: 'noopener' }, 'Supercell 팬 콘텐츠 정책')), row(btn('고지문 복사', () => copy(NOTICE, '고지문을 복사했습니다'), { icon: 'copy' })))].filter(Boolean));
  }; drawOut();
}
export async function keepProject() { const P = app.P, id = P.id || uid(); await db.set('projects', 'p:' + id, { ...structuredClone(P), id, at: Date.now(), auto: false }); toast('보관했습니다. 직접 지우기 전까지 남습니다', 'good'); }
export function projectMenu(at) {
  const P = app.P; menu(at, [
    { icon: 'plus', label: '새로 만들기', fn: () => { load(newProject()); toast('빈 대지를 열었습니다. 이전 작업은 ‘내 작업’에 있습니다', '', ['되돌리기', undo]); } }, { icon: 'folder', label: '내 작업 열기', fn: projectsModal },
    { icon: 'check', label: '내 작업에 보관', kbd: 'Ctrl S', fn: keepProject }, '-',
    { icon: 'out', label: '프로젝트 파일로 저장', fn: () => { const q = structuredClone(P); delete q.id; save(new Blob([JSON.stringify(q, null, 1)], { type: 'application/json' }), `${fileName()}.json`); } }, { icon: 'up', label: '프로젝트 파일 열기', fn: async () => { const [f] = await pickFile('.json'); if (f) openJSON(f); } }, '-',
    { icon: 'trash', label: '받아 둔 캐릭터 파일 비우기', fn: async () => { await db.clear('clips'); toast('캐릭터 파일을 비웠습니다. 다음에 다시 받습니다'); } }]);
}