// Left side: everything that can be put into the video. One rule for all of it: click to add, drag to choose the place.
import { app, $, scene, cscene, change, commit, bind, bindScene, bindP, find, addScene, goScene, refresh, missingFonts, fontsChanged, renderAll } from './app.js';
import { h, icon, btn, iconBtn, section, fold, row, note, slider, color, toggle, seg, toast, modal, pickFile } from './ui.js';
import * as fk from './fankit.js';
import { db } from './store.js';
import { fonts, addFont, removeFont, restoreFont, ensureFont } from './fonts.js';
import { TEMPLATE_INFO, DEFAULTS, THEMES, LOOK } from './compile.js';
import { voiceSet } from './voices.js';
import { audition } from './audio.js';
import { SFX, SFX_KO } from './sfx.js';
import { EVENTS, PROPS_KO, TEXT_KO, THEME_KO, TPL_ICON, EV_ICON, PROP_ICON, KIND, labelOf } from './names.js';
import { useItem, storeFile, pickImages, UNDO } from './ops.js';
import { setFaces } from './inspector.js';

export const LIB = [['tpl', '템플릿', 'scene'], ['char', '캐릭터', 'user'], ['image', '이미지', 'image'], ['text', '글자', 'text'], ['font', '서체', 'font'], ['fx', '효과', 'fx'], ['bg', '배경', 'bg'], ['sound', '소리', 'sound']];
const st = { q: '', img: 'mine', snd: 'fx', tpl: 'add', fkType: {}, fkQ: {} }; let faces = {};

// A tile is a div, not a button: Firefox does not start drags from buttons.
export const use = (item, pos) => (item.run ? item.run() : useItem(item, pos));
function tile(label, item, kids, { cls = '', on, kill, title } = {}) {
  const go = () => use(item); return h('div.tile', { class: cls, role: 'button', tabIndex: 0, draggable: true, title: title || label, 'aria-label': `${label} ${app.swap ? '교체' : '추가'}`, 'aria-pressed': on === undefined ? undefined : String(on), onclick: (e) => { if (!e.target.closest('.kill')) go(); }, onkeydown: (e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); go(); } }, ondragstart: (e) => { app.drag = item; e.dataTransfer.setData('text/plain', label); e.dataTransfer.effectAllowed = 'copy'; }, ondragend: () => { app.drag = null; } }, kids, h('span.t', {}, label), h('span.plus', { 'aria-hidden': 'true' }, icon(app.swap ? 'swap' : 'plus', 14)), kill && iconBtn('trash', `${label} 파일 삭제`, kill, { class: 's del kill', size: 15 }));
}
const pic = (url, q = 'width=200&format=webp') => (url ? h('img', { src: fk.sized(url, q), alt: '', loading: 'lazy', crossorigin: 'anonymous', draggable: false, onerror: (e) => e.currentTarget.replaceWith(h('span.ph')) }) : h('span.ph'));
const searchBox = (ph, val, on) => { const i = h('input.txt', { type: 'search', placeholder: ph, 'aria-label': ph, value: val }); i.addEventListener('input', () => on(i.value)); return h('div.search', {}, icon('search', 18), i); };

// ---- templates ---------------------------------------------------------------------------
function applyTemplate(k) {
  const s = scene(), p = s.p; if (k === s.t) return; change(() => { const keep = p.brawler || p.brawlers?.[0] || p.left; s.t = k; s.p = structuredClone(DEFAULTS[k]); if (keep) { if (s.p.brawler) s.p.brawler = keep; else if (s.p.left) s.p.left = keep; else s.p.brawlers[0] = keep; } if (p.rank !== undefined && s.p.rank !== undefined) s.p.rank = p.rank; s.o = { scene: Object.fromEntries(Object.entries(s.o.scene || {}).filter(([q]) => q !== 'duration')) }; }, { panel: true }); refresh(); goScene(app.i); commit(); toast(`${app.i + 1}번 장면을 ‘${TEMPLATE_INFO[k][0]}’ 템플릿으로 바꿨습니다`, '', UNDO);
}
const addTemplate = (k) => { addScene(k); toast(`‘${TEMPLATE_INFO[k][0]}’ 장면 추가`, '', UNDO); };
function tplTab() {
  const rep = st.tpl === 'swap'; return [section('', seg('', { get: () => st.tpl, set: (v) => { st.tpl = v; setTimeout(() => renderLibrary(true), 0); } }, [['add', '새 장면 추가'], ['swap', '이 장면 바꾸기']]), h('div.tpls', {}, Object.entries(TEMPLATE_INFO).map(([k, [n, t]]) => h('button.tpl', { type: 'button', 'aria-pressed': rep ? String(scene().t === k) : undefined, onclick: () => (rep ? applyTemplate(k) : addTemplate(k)) }, h('i', {}, icon(TPL_ICON[k], 20)), h('span', {}, h('b', {}, n), h('small', {}, t)), icon(rep ? (scene().t === k ? 'check' : 'swap') : 'plus', 18)))))];
}

// ---- characters ----------------------------------------------------------------------------
function charTab() {
  const grid = h('div.tiles'), cur = app.swap?.sect === 'actors' && find(app.swap)?.brawler, voiceOnly = cur && scene().t === 'voicequiz';
  const draw = () => { const s = st.q.trim().toLowerCase().replace(/\s/g, ''), L = Object.entries(fk.BRAWLERS).filter(([k, b]) => !s || [k, b.ko, b.fankit, ...(b.alias || [])].some((n) => String(n).toLowerCase().replace(/\s/g, '').includes(s))).filter(([k]) => !voiceOnly || voiceSet(k).lines.length); grid.replaceChildren(...(L.length ? L.map(([k, b]) => tile(b.ko, { sect: 'actors', x: { brawler: k } }, pic(faces[k]), { on: cur ? k === cur : undefined })) : [h('p.empty', {}, '찾는 브롤러가 없습니다. 영어 이름으로도 찾을 수 있습니다')])); };
  draw(); if (!Object.keys(faces).length) fk.portraits().then((f) => { faces = f; setFaces(f); draw(); }).catch((e) => toast(e.message, 'bad'));
  return [section('', searchBox('이름 검색', st.q, (v) => { st.q = v; draw(); }), voiceOnly && note('음성 퀴즈라 공식 음성이 있는 브롤러만 보입니다.'), grid)];
}

// ---- Fan Kit search, used inline and in dialogs -------------------------------------------------
const FK_KO = { 'Icons & Buttons': '아이콘', Pins: '핀', Sprays: '스프레이', 'Player Icons': '프로필', Gadgets: '가젯', 'Star Powers': '스타 파워', 'UI Assets': 'UI', Memes: '밈', Skins: '스킨', 'Maps & Banners': '맵과 배너', 'Lobby Backgrounds': '로비 배경', 'Loading Screens': '로딩 화면' };
const FK_TYPES = { bg: ['Lobby Backgrounds', 'Loading Screens', 'Maps & Banners'], prop: ['Pins', 'Icons & Buttons', 'Sprays', 'Player Icons', 'Gadgets', 'Star Powers', 'UI Assets', 'Memes', 'Skins', 'Maps & Banners'] };
function fankit(kind, make) {
  const audio = kind === 'audio', types = FK_TYPES[kind] || []; let page = 1, n = 0, deb; const grid = h('div', { class: audio ? '' : 'tiles' }), more = btn('더 보기', () => { page++; run(); }, { class: 'soft' }), tb = h('div.chips'); st.fkType[kind] ??= types[0];
  const drawTypes = () => tb.replaceChildren(...types.map((t) => h('button.chipb', { type: 'button', 'aria-pressed': String(t === st.fkType[kind]), onclick: () => { st.fkType[kind] = t; page = 1; drawTypes(); run(); } }, FK_KO[t])));
  async function run() { const me = ++n, q = (st.fkQ[kind] || '').trim(); if (page === 1) grid.replaceChildren(h('p.empty', {}, '불러오는 중')); more.hidden = true; try { const r = await fk.search(audio ? fk.DOC.audio : fk.DOC.art, { ...(audio ? {} : { 'asset-type18': st.fkType[kind] }), ...(q ? { q } : {}) }, page, 30); if (me !== n) return; if (page === 1) grid.replaceChildren(); const L = r.list.filter((a) => (audio ? a.is_audio : a.is_image)); if (!L.length && page === 1) grid.append(h('p.empty', {}, '결과가 없습니다. 영어 이름으로 다시 검색해 보세요')); more.hidden = !r.more; for (const a of L) grid.append(make({ title: a.title.trim(), url: fk.original(a) })); } catch (e) { if (me === n) grid.replaceChildren(h('p.empty', {}, e.message)); } }
  drawTypes(); run(); return h('div.sec', { style: { borderTop: 0, paddingTop: 0 } }, searchBox(audio ? '영어로 검색 (gem, win, jump)' : '영어로 검색 (gem, skull)', st.fkQ[kind] || '', (v) => { st.fkQ[kind] = v; clearTimeout(deb); deb = setTimeout(() => { page = 1; run(); }, 350); }), !audio && tb, grid, h('div.row', {}, more));
}
export function fankitModal(kind, onpick) { const d = modal(kind === 'audio' ? '팬 키트 음악' : '팬 키트 배경', fankit(kind, (a) => (kind === 'audio' ? soundLine(a.title, a.url, () => { d.close(); onpick({ title: a.title, src: a.url }); }) : tile(a.title, { run: () => { d.close(); onpick({ title: a.title, url: fk.sized(a.url, 'width=1920&format=webp') }); } }, pic(a.url, 'width=400&format=webp')))), { wide: true }); }

// ---- images and props ------------------------------------------------------------------------------
const NOPROP = ['image', 'wave', 'jackbox', 'iceblock'];
function imageTab() {
  const top = seg('', { get: () => st.img, set: (v) => { st.img = v; setTimeout(() => renderLibrary(true), 0); } }, [['mine', '내 이미지'], ['fk', '팬 키트'], ['prop', '3D 소품']]);
  if (st.img === 'fk') return [section('', top), fankit('prop', (a) => tile(a.title.replace(/_/g, ' '), { sect: 'props', x: { type: 'image', url: fk.sized(a.url, 'width=900&format=webp'), name: a.title.replace(/_/g, ' '), height: 1 } }, pic(a.url, 'width=240&format=webp'), { cls: 'fit' }))];
  if (st.img === 'prop') return [section('', top, h('div.tiles', {}, Object.entries(PROPS_KO).filter(([k]) => !NOPROP.includes(k)).map(([k, n]) => tile(n, { sect: 'props', x: { type: k, at: [1.1, 0, 0.2], enter: { type: 'drop' }, ...(k === 'sign' ? { text: '여기!' } : k === 'tombstone' ? { symbol: 'RIP' } : {}) } }, icon(PROP_ICON[k], 24), { cls: 'icon p' }))))];
  const grid = h('div.tiles'); const draw = async () => { const L = (await db.all('files')).filter(([, f]) => /^image\//.test(f.blob?.type)).sort((a, b) => (b[1].at || 0) - (a[1].at || 0)); grid.replaceChildren(...L.map(([id, f]) => { const url = URL.createObjectURL(f.blob), nm = f.name.replace(/\.\w+$/, ''), im = h('img', { src: url, alt: '', draggable: false, onload: () => URL.revokeObjectURL(url) }); return tile(nm, { sect: 'props', x: { type: 'image', url: 'file:' + id, name: nm, height: 1 } }, im, { cls: 'fit', kill: async () => { if (JSON.stringify(app.P).includes('file:' + id)) return toast(`‘${nm}’은 영상에서 쓰고 있습니다. 레이어에서 먼저 삭제하세요`, 'bad'); await db.del('files', id); draw(); toast(`‘${nm}’ 파일 삭제`, '', ['되돌리기', async () => { await db.set('files', id, f); draw(); }]); } }); })); }; draw();
  return [section('', top, h('button.drop', { type: 'button', onclick: async () => { if (await pickImages()) draw(); } }, icon('up', 22), '이미지 올리기', h('small', {}, '끌어다 놓거나 Ctrl+V로 붙여넣어도 됩니다')), grid, note('올린 파일은 이 브라우저에만 저장됩니다.'))];
}

// ---- text -------------------------------------------------------------------------------------------------
const TEXTS = [['title', '제목', '', { style: 'title', text: '새 제목', at: [0, 3.65, 0.9] }], ['big', '큰 글자', '', { style: 'big', text: '큰 글자', at: [0, 1.9, 0.9] }], ['name', '이름표', '', { style: 'name', text: '이름', at: [0, 0.9, 0.9] }], ['number', '숫자', '', { style: 'number', text: '1' }], ['caption', '자막', 'flat', null], ['bubble', '말풍선', 'bub', { style: 'bubble', text: '새 말풍선', side: 'right', dx: 0.1, max: 1.65, say: false, enter: { type: 'pop', dur: 0.22 } }]];
const textTab = () => [section('', h('div.tiles.two2', {}, TEXTS.map(([k, n, c, x]) => tile(n, x ? { sect: 'texts', x } : { sect: 'captions', x: { text: '강조할 단어는 *별표*로', y: 0.79 } }, h('span.sample', { class: c, style: { '--uf': app.P.font ? `"${app.P.font}"` : 'BrawlLatin' } }, h('b', {}, { number: '1', caption: '자막', bubble: '안녕!' }[k] || n)), { title: `${n} 추가` }))), row(btn('서체 고르기', () => { app.lib = 'font'; renderAll(); }, { icon: 'font', class: 'soft' })))];

// ---- fonts ---------------------------------------------------------------------------------------------------
const textSel = () => { const s = app.sel; return s && ['texts', 'captions'].includes(s.sect) ? s : null; };
export async function useFont(id, to = 'auto', quiet) {
  const f = fonts.find((x) => x.id === id), s = to === 'all' ? null : textSel(); if (id && !f?.ready) { try { await ensureFont(id); } catch (e) { return toast(e.message, 'bad'); } }
  if (s) { if (id) bind(s.sect, s.k, 'font').set(id); else bind(s.sect, s.k, 'font').reset(); }
  else change((P) => { P.font = id; if (to === 'all') for (const c of P.scenes) { for (const [k, o] of Object.entries(c.o)) if (/^(texts|captions):/.test(k)) { delete o.font; if (!Object.keys(o).length) delete c.o[k]; } for (const q of ['texts', 'captions']) for (const x of c.a[q] || []) delete x.font; } });
  commit(); fontsChanged(); if (!quiet) toast(`${s ? `‘${labelOf(s.sect, find(s))}’ 글자에` : to === 'all' ? '모든 글자에' : '영상 기본 서체로'} ${f?.label || '기본 서체'} 적용`, '', UNDO); return true;
}
// Register and use in one step: the font lands on the selected text, or on the whole video when nothing is selected.
export async function registerFonts(files) {
  const got = []; for (const f of files) try { got.push(...(await addFont(f))); } catch (e) { toast(e.message, 'bad'); } if (!got.length) return; const f = got[0], s = textSel(); await useFont(f.id, 'auto', true);
  toast(`${got.length > 1 ? `서체 ${got.length}개를 등록하고 ` : ''}‘${f.label}’ 서체를 ${s ? '선택한 글자' : '영상 전체 기본 서체'}에 적용했습니다${f.korean ? '' : '. 한글은 기본 서체로 보입니다'}${f.saved === false ? '. 저장 공간이 없어 이번에만 쓸 수 있습니다' : ''}`, 'good', UNDO);
}
const dropFont = (f, after) => async () => { const r = await removeFont(f.id); fontsChanged(); after?.(); toast(`‘${f.label}’ 서체 등록 해제`, '', r && ['되돌리기', async () => { await restoreFont(r); fontsChanged(); after?.(); }]); };
export function fontList({ to = 'auto', sample = '', after } = {}) {
  const s = textSel(), cur = (s && find(s)?.font) || app.P.font || '', smp = sample.trim() || '브롤 Brawl 123', line = (id, label, sub, fam, f) => h('div.font', { class: cur === id ? 'sel' : '' }, h('button.use', { type: 'button', 'aria-pressed': String(cur === id), onclick: async () => { await useFont(id, to); after?.(); } }, h('span.smp', { style: { fontFamily: fam } }, smp), h('small', {}, [label, sub].filter(Boolean).join(' · '))), h('span.ok', {}, icon('check', 18)), f?.user && iconBtn('trash', `${label} 등록 해제`, dropFont(f, after), { class: 's del', size: 16 }));
  const mine = fonts.filter((f) => f.user).reverse(), sub = (f) => [f.variable && '굵기 조절', !f.korean && f.ready && '한글 없음', !f.ready && '누르면 받음'].filter(Boolean).join(' · ');
  return [mine.length > 0 && h('h4', { class: 'fh' }, '내 서체'), mine.length > 0 && h('div.fonts', {}, mine.map((f) => line(f.id, f.label, sub(f), `"${f.id}", BrawlKo`, f))), h('h4', { class: 'fh' }, '기본 제공'), h('div.fonts', {}, line('', 'Lilita One + KoBrawl Gothic 60', '기본', 'BrawlLatin, BrawlKo'), fonts.filter((f) => !f.user && !f.base).map((f) => line(f.id, f.label, sub(f), `"${f.id}", BrawlKo`, f)))].filter(Boolean);
}
function fontTab() {
  const s = textSel(), x = s && find(s), miss = missingFonts(), smp = String(x?.text || '').replace(/[*\n]/g, ' ').slice(0, 14);
  return [section('', miss.length > 0 && h('p.warnbox', { style: { margin: '0 0 12px' } }, `이 영상은 ‘${miss.join('’, ‘')}’ 서체를 씁니다. 같은 파일을 등록하면 원래 모양으로 보입니다.`), h('button.drop', { type: 'button', onclick: async () => registerFonts(await pickFile('.ttf,.otf,.ttc,.woff,.woff2,font/*', true)) }, icon('up', 22), '서체 파일 등록', h('small', {}, 'TTF, OTF, TTC, WOFF, WOFF2'), h('small', {}, '등록하면 바로 적용됩니다'))),
    section(x ? `‘${labelOf(s.sect, x).slice(0, 12)}’ 글자에 적용` : '영상 기본 서체', !x && note('글자를 먼저 고르면 그 글자에만 적용됩니다.'), ...fontList({ sample: smp }), row(btn('지금 서체를 모든 글자에', () => useFont((x && x.font) || app.P.font || '', 'all'), { class: 'soft' }))), note('서체 파일은 이 브라우저에만 저장되고 어디에도 올라가지 않습니다. 영상에 써도 되는 서체인지 라이선스를 확인하세요.')];
}

// ---- effects ------------------------------------------------------------------------------------------------------
const FILTERS = { 기본: {}, 선명: { contrast: 1.14, saturation: 1.25, bloom: 0.3 }, 만화: { halftone: 0.55, contrast: 1.1, saturation: 1.3, vignette: 0.15, bloom: 0.2 }, 픽셀: { pixel: 10, poster: 14, saturation: 1.25, bloom: 0.25 }, VHS: { scan: 0.55, chroma: 0.6, grain: 0.35, saturation: 1.2, contrast: 0.94 }, 필름: { grain: 0.4, temp: 0.4, saturation: 0.85, contrast: 1.08, vignette: 0.7 }, 몽환: { bloom: 1.3, exposure: 1.08, contrast: 0.9, temp: 0.15, vignette: 0.2 }, 흑백: { saturation: 0, contrast: 1.22, grain: 0.25, vignette: 0.6 } };
const FXG = [['터지는 조각', ['confetti', 'debris', 'gems', 'coins', 'stars', 'hearts', 'bells', 'sparks', 'embers', 'smoke', 'splash', 'explosion']], ['화면', ['flash', 'shake', 'zoom', 'speedlines', 'shockwave', 'rays', 'lightning']], ['분위기', ['snow', 'rain', 'dark', 'spotlight', 'freeze', 'cloud', 'cloudring', 'cloudfloor']]];
function fxTab() {
  const pc = { scale: 100, unit: '%' }, K = (k, l, o) => slider(l, bindP('look.' + k, LOOK[k]), o), top = seg('', { get: () => app.fxTab, set: (v) => { app.fxTab = v; setTimeout(() => renderLibrary(true), 0); } }, [['events', '장면 효과'], ['filter', '화면 필터']]);
  if (app.fxTab !== 'filter') return [section('', top), ...FXG.map(([n, L]) => section(n, h('div.tiles', {}, L.map((k) => tile(EVENTS[k], { sect: 'events', x: { type: k, ...(k === 'rays' ? {} : { at: [0, k === 'shockwave' || k === 'lightning' ? 0 : 1.4, 0] }) } }, icon(EV_ICON[k], 24), { cls: 'icon' })))))];
  const same = (v) => JSON.stringify(Object.entries(app.P.look).filter(([k]) => !['shake', 'motion'].includes(k)).sort()) === JSON.stringify(Object.entries(v).sort());
  return [section('', top, h('div.seg', { style: { '--c': 4 } }, Object.entries(FILTERS).map(([n, v]) => h('button', { type: 'button', 'aria-pressed': String(same(v)), onclick: () => { change((P) => { P.look = { ...(P.look.shake !== undefined ? { shake: P.look.shake } : {}), ...(P.look.motion !== undefined ? { motion: P.look.motion } : {}), ...v }; }, { panel: true }); commit(); } }, n))), note('필터는 영상 전체에 적용됩니다.')), section('색과 빛', K('exposure', '밝기', { min: 0.4, max: 1.8, ...pc }), K('contrast', '대비', { min: 0.6, max: 1.6, ...pc }), K('saturation', '채도', { min: 0, max: 2, ...pc }), K('temp', '색온도', { min: -1, max: 1, scale: 100 }), K('bloom', '빛 번짐', { min: 0, max: 2, ...pc }), K('vignette', '비네팅', { min: 0, max: 1, ...pc })), section('질감', K('halftone', '망점', { min: 0, max: 1, ...pc }), K('pixel', '픽셀', { min: 0, max: 40, step: 1, unit: 'px' }), K('poster', '색 단계 줄이기', { min: 0, max: 24, step: 1 }), K('scan', '주사선', { min: 0, max: 1, ...pc }), K('chroma', '색 번짐', { min: 0, max: 2, ...pc }), K('grain', '노이즈', { min: 0, max: 1, ...pc })), section('움직임', K('shake', '화면 흔들림 세기', { min: 0, max: 3, ...pc }), K('motion', '모션 블러', { min: 0, max: 1.5, ...pc }), note('모션 블러는 내보낸 영상에서만 보입니다.'))];
}

// ---- background -----------------------------------------------------------------------------------------------------
function bgTab() {
  const c = cscene(), T = { ...THEMES[c.theme], ...c.palette }, mode = scene().o.scene?.['bg.mode'] || 'stage', again = (b) => ({ ...b, set: (v) => { b.set(v); setTimeout(renderAll, 0); } }), pal = (k, l, d) => color(l, bindScene('palette.' + k, d));
  const all = btn('이 배경을 모든 장면에 적용', () => { const src = scene().o.scene || {}, keep = (k) => k === 'theme' || /^(palette|bg|st)\./.test(k); change((P) => P.scenes.forEach((s, i) => { if (i === app.i) return; s.o.scene = { ...Object.fromEntries(Object.entries(s.o.scene || {}).filter(([k]) => !keep(k))), theme: c.theme, ...Object.fromEntries(Object.entries(src).filter(([k]) => keep(k))) }; })); commit(); toast('모든 장면에 적용했습니다', '', UNDO); });
  return [
    section('배경 종류', seg('', again(bindScene('bg.mode', 'stage')), [['stage', '3D 무대'], ['solid', '단색'], ['gradient', '그라데이션'], ['image', '이미지'], ['green', '크로마키']], 3), mode === 'solid' && color('배경색', bindScene('bg.c1', '#ffd84a')), mode === 'gradient' && h('div', {}, color('시작 색', bindScene('bg.c1', '#ffd84a')), color('끝 색', bindScene('bg.c2', '#ff5f8f')), slider('방향', bindScene('bg.angle', 0), { min: 0, max: 360, step: 1, unit: '°' })),
      mode === 'image' && h('div', {}, row(btn('팬 키트에서 고르기', () => fankitModal('bg', (a) => { bindScene('bg.url').set(a.url); commit(); }), { icon: 'search' }), btn('내 이미지', async () => { const [f] = await pickFile('image/*'); if (f) { bindScene('bg.url').set(await storeFile(f)); commit(); } }, { icon: 'up' })), slider('어둡게', bindScene('bg.dim', 0), { min: 0, max: 0.9, scale: 100, unit: '%' }), slider('이미지 확대', bindScene('bg.zoom', 1), { min: 1, max: 3, scale: 100, unit: '%' })), mode === 'green' && note('편집 프로그램에서 초록을 빼고 쓸 때 고릅니다. 깨끗하게 빼려면 효과의 화면 필터에서 비네팅과 빛 번짐을 0으로 두세요.')),
    section('테마', h('div.themes', {}, Object.entries(THEMES).map(([k, t]) => h('button', { type: 'button', 'aria-pressed': String(c.theme === k), onclick: () => { change(() => { const o = (scene().o.scene = { ...scene().o.scene, theme: k }); for (const q of Object.keys(o)) if (q.startsWith('palette.')) delete o[q]; }, { panel: true }); commit(); } }, h('i', { style: { background: `linear-gradient(transparent 62%, ${t.ground[0]} 0), radial-gradient(circle at 50% 45%, ${t.glow} 0 8%, ${t.rays[1]} 22%, ${t.rays[0]} 60%, ${t.sky})` } }), THEME_KO[k])))),
    section('빛', toggle('빛줄기', { ...bindScene('st.rays', () => mode === 'stage') }), slider('빛줄기 개수', bindScene('st.rayN', 11), { min: 3, max: 30, step: 1 }), slider('회전 속도', bindScene('st.spin', 1), { min: -5, max: 5, step: 0.1, scale: 100, unit: '%' }), slider('가운데 빛', bindScene('st.glow', 1), { min: 0, max: 3, scale: 100, unit: '%' }), slider('무대 조명', bindScene('st.light', 1), { min: 0.2, max: 2, scale: 100, unit: '%' })),
    fold('pal', '색 직접 정하기', false, pal('ray1', '빛줄기 1', T.rays[0]), pal('ray2', '빛줄기 2', T.rays[1]), pal('glow', '가운데 빛', T.glow), pal('sky', '하늘', T.sky), pal('ground1', '바닥 1', T.ground[0]), pal('ground2', '바닥 2', T.ground[1]), pal('grass', '풀', T.grass), pal('wall', '벽', T.wall), pal('wood', '나무', T.wood), pal('cap', '장식', T.cap), pal('frame', '발판 테두리', T.frame), pal('pad', '발판 빛', T.pad)),
    fold('set', '무대 구성', false, toggle('바닥', bindScene('st.ground', mode === 'stage')), toggle('벽과 장식', bindScene('st.set', mode === 'stage')), toggle('빛나는 발판', bindScene('st.frame', true)), slider('풀 양', bindScene('st.grass', 1), { min: 0, max: 3, scale: 100, unit: '%' }), slider('안개', bindScene('st.fog', 1), { min: 0.2, max: 2.5, scale: 100, unit: '%' })),
    row(all),
  ];
}

// ---- sound ------------------------------------------------------------------------------------------------------------
const hear = (src) => audition(src).catch((e) => toast(e.message, 'bad'));
const soundLine = (title, src, add) => h('div.line', {}, iconBtn('play', `${title} 듣기`, () => hear(src), { class: 's', size: 14 }), h('button.nm', { type: 'button', title: `${title} ${app.swap ? '교체' : '추가'}`, onclick: add }, title), iconBtn(app.swap ? 'swap' : 'plus', `${title} ${app.swap ? '교체' : '추가'}`, add, { size: 18 }));
function soundTab() {
  const A = app.P.audio, dB = { min: -20, max: 10, step: 0.5, unit: 'dB', digits: 1 }, top = seg('', { get: () => st.snd, set: (v) => { st.snd = v; setTimeout(() => renderLibrary(true), 0); } }, [['fx', '효과음'], ['fk', '팬 키트'], ['music', '음악'], ['mix', '음량']]), setMusic = (m) => { change((P) => { P.audio.music = m; }, { panel: true }); commit(); toast(m ? `배경음악 ‘${m.name}’ 추가` : '배경음악 삭제', '', UNDO); };
  if (st.snd === 'fk') return [section('', top), fankit('audio', (a) => soundLine(a.title, a.url, () => useItem({ sect: 'sfx', x: { src: a.url, title: a.title } })))];
  if (st.snd === 'music') return [section('', top, A.music ? h('div.ctl', {}, h('div.item', {}, icon('sound', 18), h('span', { style: { flex: 1 } }, A.music.name), iconBtn('trash', '배경음악 삭제', () => setMusic(null), { class: 'del' })), slider('음악 크기', bindP('audio.music.gain', -17), { min: -40, max: 0, step: 0.5, unit: 'dB', digits: 1 }), slider('시작 지점', bindP('audio.music.start', 0), { min: 0, max: 180, step: 0.1, unit: '초', digits: 1 })) : h('button.drop', { type: 'button', onclick: async () => { const [f] = await pickFile('audio/*'); if (f) setMusic({ src: await storeFile(f), name: f.name, gain: -17, start: 0 }); } }, icon('up', 22), '음악 파일 올리기', h('small', {}, 'MP3, WAV, M4A')), row(btn('팬 키트에서 찾기', () => fankitModal('audio', (a) => setMusic({ src: a.src, name: a.title, gain: -17, start: 0 })), { icon: 'search', class: 'soft' })), note('음성이 나올 때 음악은 자동으로 작아집니다.'))];
  if (st.snd === 'mix') return [section('', top, toggle('캐릭터 음성', bindP('audio.voice', true)), slider('음성 크기', bindP('audio.voiceGain', 0), dB), toggle('자동 효과음', bindP('audio.sfx', true), '등장과 효과에 맞춰 넣습니다'), slider('효과음 크기', bindP('audio.sfxGain', 0), dB), slider('말할 때 튀는 정도', bindP('audio.bounce', 1), { min: 0, max: 3, scale: 100, unit: '%' }), app.story.warn.length > 0 && note(app.story.warn.join('. ')))];
  return [section('', top, note('재생 위치에 들어갑니다. 캐릭터 음성은 캐릭터를 누르면 고를 수 있습니다.'), h('div', {}, SFX.map((n) => soundLine(SFX_KO[n] || n, 'sfx:' + n, () => useItem({ sect: 'sfx', x: { name: n, title: SFX_KO[n] || n } }))), row(btn('내 소리 파일', async () => { for (const f of await pickFile('audio/*', true)) useItem({ sect: 'sfx', x: { src: await storeFile(f), title: f.name.replace(/\.\w+$/, '') } }); }, { icon: 'up', class: 'soft' }))))];
}

// ---- render ---------------------------------------------------------------------------------------------------------------
const VIEW = { tpl: tplTab, char: charTab, image: imageTab, text: textTab, font: fontTab, fx: fxTab, bg: bgTab, sound: soundTab }; let shown = '';
const legal = () => h('p.legal', { lang: 'en' }, 'This material is unofficial and is not endorsed by Supercell. For more information see Supercell\'s Fan Content Policy: ', h('a', { href: 'https://www.supercell.com/fan-content-policy', target: '_blank', rel: 'noopener' }, 'www.supercell.com/fan-content-policy'), '.');
// Search results and picture grids are rebuilt only when they would look different, so scroll and typing survive edits elsewhere.
const keyOf = () => { const L = app.lib, w = app.swap ? app.swap.k + app.i : ''; return L === 'char' ? 'char' + w : L === 'image' ? `image${st.img}${w}` : L === 'tpl' ? `tpl${st.tpl}${st.tpl === 'swap' ? scene().t : ''}` : L === 'text' ? 'text' + app.P.font : L === 'fx' && app.fxTab !== 'filter' ? 'fx' + w : L === 'sound' && ['fx', 'fk'].includes(st.snd) ? `sound${st.snd}${w}` : null; };
export function renderLibrary(force) {
  if (!app.story) return; const p = $('#lib'), k = keyOf(), id = app.lib + (app.lib === 'fx' ? app.fxTab : ''); if (!force && k && k === shown) return; const sc = p.querySelector('.scroll'), y = p.dataset.id === id ? sc?.scrollTop || 0 : 0; shown = k; p.dataset.id = id; const nm = LIB.find(([q]) => q === app.lib)[1];
  p.replaceChildren(h('div.phead', {}, h('h2', {}, nm)), ...(app.swap ? [h('div.swapbar', { role: 'status' }, icon('swap', 18), h('span', {}, `‘${labelOf(app.swap.sect, find(app.swap) || {})}’ 대신 넣을 것을 고르세요`), iconBtn('x', '교체 취소', () => { app.swap = null; app.sheet = 'insp'; renderAll(); }, { class: 's' }))] : []), h('div.scroll', {}, ...VIEW[app.lib]().flat().filter(Boolean), legal())); p.querySelector('.scroll').scrollTop = y;
}
export const refreshFiles = () => { if (app.lib === 'image' && st.img === 'mine') renderLibrary(true); };
export function loadExtraFonts() { for (const f of fonts) if (!f.user && !f.ready) ensureFont(f.id).then(() => { if (app.lib === 'font') renderLibrary(true); }).catch(() => {}); }
export const openTemplates = () => { st.tpl = 'add'; app.lib = 'tpl'; app.libOpen = true; app.sheet = 'lib'; app.swap = null; shown = ''; renderAll(); };