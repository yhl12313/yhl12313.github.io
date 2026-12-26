// Keyboard. One table for all shortcuts, so the help sheet and the behaviour cannot drift apart.
import { app, $, undo, redo, seek, select, remove, togglePlay, goScene, renderAll, saveNow } from './app.js';
import { h, modal, toast } from './ui.js';
import { copyItem, pasteItem, duplicate, hide, order, nudge, startSwap, useItem, copyScene, pasteScene } from './ops.js';
import { dupScene, delScene } from './inspector.js';

// A Hangul layout reports jamo, and some keyboards send no code at all. All of them have to reach the same command.
const JAMO = { ㅂ: 'q', ㅈ: 'w', ㄷ: 'e', ㄱ: 'r', ㅅ: 't', ㅛ: 'y', ㅕ: 'u', ㅑ: 'i', ㅐ: 'o', ㅔ: 'p', ㅁ: 'a', ㄴ: 's', ㅇ: 'd', ㄹ: 'f', ㅎ: 'g', ㅗ: 'h', ㅓ: 'j', ㅏ: 'k', ㅣ: 'l', ㅋ: 'z', ㅌ: 'x', ㅊ: 'c', ㅍ: 'v', ㅠ: 'b', ㅜ: 'n', ㅡ: 'm', ㅃ: 'q', ㅉ: 'w', ㄸ: 'e', ㄲ: 'r', ㅆ: 't' };
const nameOf = (e) => { const k = e.key || ''; if (/^[a-z]$/i.test(k)) return k.toLowerCase(); if (JAMO[k]) return JAMO[k]; if (/^Key[A-Z]$/.test(e.code)) return e.code[3].toLowerCase(); return { Space: ' ', BracketLeft: '[', BracketRight: ']', Comma: ',', Period: '.', Slash: '/' }[e.code] || k; };

const FIELD = (t) => t?.tagName === 'TEXTAREA' || t?.isContentEditable || (t?.tagName === 'INPUT' && !['range', 'checkbox', 'color', 'radio', 'button'].includes(t.type));
const free = () => !app.busy && !document.querySelector('dialog[open], .menu');
let field = null, before = '', pointer = false, away = true, pasted = 0;
// Typing that is not finished yet belongs to the box. Once the box is as it was, undo belongs to the video.
const typingIn = (t) => FIELD(t) && !(t === field && t.value === before);

function drop(cut) { const s = app.sel; if (s) { if (cut) copyItem(s, true); remove(s.sect, s.k); } else if (app.clipPick) { if (cut) copyScene(true); delScene(); } else return false; return true; }
function paste(files) {
  if (files?.length && (away || !app.clip)) return false; if (!app.clip) return false; away = false; if (app.clip.scene) pasteScene(); else pasteItem(); return true;
}

export const HELP = [
  ['편집', [['Ctrl C', '복사 (소스나 장면)'], ['Ctrl X', '잘라내기'], ['Ctrl V', '붙여넣기'], ['Ctrl D', '복제'], ['Delete', '삭제'], ['Ctrl Z', '되돌리기'], ['Ctrl Shift Z', '다시 실행 (Ctrl Y)'], ['Ctrl S', '내 작업에 보관']]],
  ['고른 소스', [['← ↑ ↓ →', '조금씩 옮기기 (Shift는 크게)'], ['[ ]', '뒤로, 앞으로'], ['H', '숨기기'], ['R', '교체'], ['Esc', '선택 풀기']]],
  ['재생과 이동', [['Space', '재생, 정지'], ['← →', '고른 것이 없으면 한 프레임씩 (Shift는 1초)'], [', .', '한 프레임씩'], ['PageUp PageDown', '이전, 다음 장면'], ['Home End', '처음, 끝'], ['?', '이 표 보기']]],
];
const mac = /Mac|iPhone|iPad/.test(navigator.platform || '');
export const helpModal = () => modal('단축키', HELP.map(([t, L]) => h('div.keys', {}, h('h4', {}, t), h('dl', {}, L.map(([k, d]) => [h('dt', {}, k.split(' ').map((q) => h('kbd', {}, mac ? q.replace('Ctrl', '⌘') : q))), h('dd', {}, d)])))));

export function initKeys(takeFiles) {
  addEventListener('focusin', (e) => { if (FIELD(e.target)) { field = e.target; before = field.value; } });
  addEventListener('pointerdown', (e) => {
    pointer = true; const t = e.target; if (t.closest?.('#tl')) { if (!t.closest('.chip, .addclip')) app.clipPick = !!t.closest('.clip'); else app.clipPick = false; } else if (t.closest?.('#view, #layers, #lib')) app.clipPick = false;
  }, true);
  addEventListener('keydown', () => { pointer = false; }, true);
  // A button pressed with the mouse must not keep the keyboard, or Space would press it again instead of playing.
  addEventListener('click', (e) => { const a = document.activeElement; if (e.detail > 0 && a && a !== document.body && !a.closest('dialog, .menu') && (a.matches('button, summary, [role=button], [role=option], input[type=checkbox]'))) a.blur(); });
  addEventListener('change', (e) => { if (pointer && e.target.tagName === 'SELECT' && !e.target.closest('dialog')) e.target.blur(); });
  addEventListener('blur', () => { away = true; });
  addEventListener('keydown', (e) => {
    if (e.isComposing || !free()) return; const T = e.target, k = nameOf(e), c = e.ctrlKey || e.metaKey, s = app.sel, on = () => e.preventDefault(), sel = T.tagName === 'SELECT';
    if (c && k === 's') { on(); saveNow(); return; }
    if (FIELD(T)) { if (k === 'Escape') { on(); T.blur(); $('#frame').focus({ preventScroll: true }); } else if (c && (k === 'z' || k === 'y') && !typingIn(T)) { on(); T.blur(); k === 'y' || e.shiftKey ? redo() : undo(); } return; }
    if (c && e.altKey) return;
    if (c) {
      if (k === 'z') { on(); if (!e.repeat || app.sel || true) e.shiftKey ? redo() : undo(); } else if (k === 'y') { on(); redo(); }
      else if (k === 'c') { on(); s ? copyItem() : copyScene(); } else if (k === 'x') { if (drop(true)) on(); } else if (k === 'd') { on(); s ? duplicate() : dupScene(); }
      else if (k === 'a') on(); // the page itself is not text to be selected
      else if (k === 'v') { const n = pasted; setTimeout(() => { if (pasted === n) paste(); }, 120); } // browsers that send no paste event outside text boxes
      return;
    }
    const press = /^(BUTTON|SUMMARY|A)$/.test(T.tagName) || T.getAttribute?.('role') === 'button';
    if (k === 'Delete' || k === 'Backspace') { if (drop()) on(); return; }
    if (sel) return;
    if (k === ' ') { if (!press && T.type !== 'checkbox') { on(); if (!e.repeat) togglePlay(); } }
    else if (k === ',') seek(app.T - 1 / 30); else if (k === '.') seek(app.T + 1 / 30);
    else if (k === '?' || (k === '/' && e.shiftKey)) { on(); helpModal(); }
    else if (k === 'Escape') { if (app.swap) { app.swap = null; renderAll(); } else if (s) select(null); }
    else if (k === 'Home') { on(); seek(0); } else if (k === 'End') { on(); seek(app.story.duration); }
    else if (k === 'PageUp' || k === 'PageDown') { on(); goScene(app.i + (k === 'PageUp' ? -1 : 1)); app.clipPick = true; }
    else if (/^Arrow/.test(k)) {
      if (T.type === 'range' || T.closest?.('#rail')) return; const q = e.shiftKey ? 0.1 : 0.02, x = k === 'ArrowRight' ? 1 : k === 'ArrowLeft' ? -1 : 0, y = k === 'ArrowUp' ? 1 : k === 'ArrowDown' ? -1 : 0;
      if (s && nudge(x * q, y * q)) on(); else if (!s && x) { on(); seek(app.T + x * (e.shiftKey ? 1 : 1 / 30)); }
    } else if (!s) return; else if (k === 'r') startSwap(); else if (k === 'h') hide(); else if (k === ']') order(1); else if (k === '[') order(-1);
  });
  addEventListener('paste', (e) => {
    if (FIELD(e.target) || !free()) return; pasted++; const L = [...(e.clipboardData?.files || [])], txt = (e.clipboardData?.getData('text/plain') || '').trim(); e.preventDefault(); if (txt === 'STAGEKIT') away = false;
    if (paste(L)) return; if (L.length) return takeFiles(L); if (txt && txt !== 'STAGEKIT' && txt.length <= 200) useItem({ sect: 'texts', x: { style: 'title', text: txt, at: [0, 3.65, 0.9] } }); else if (!app.clip) toast('붙여넣을 것이 없습니다. 먼저 소스나 장면을 고르고 Ctrl+C를 누르세요');
  });
}
