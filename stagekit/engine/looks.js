// A "look" decides how the same project is staged: set, lettering, layout, rhythm and scene changes. 'map' is the original game-map stage.
import { enterDur } from './motion.js';
export const LOOKS = {
  map: { ko: '게임 맵', note: '빛줄기와 입체 글자가 있는 3D 맵', step: 0, font: '', post: {} },
  paper: { ko: '종이 극장', note: '오려 붙인 종이 무대. 끊어지는 스톱모션', step: 12, font: 'BlackHanSans', post: { vignette: 0.12, bloom: 0, saturation: 1.04, grain: 0.05, shake: 0.35 } },
};
export const LOOK_KEYS = Object.keys(LOOKS);
// Colour worlds. base: backdrop, l: three layers from light to dark, ink: lettering, pop: accent, paper: sheet.
export const TONES = {
  lemon: { ko: '레몬', h: 47, base: '#ffd23f', l: ['#ffe58a', '#f9b410', '#ee8a00'], ink: '#1c1810', pop: '#e5381f', paper: '#fffdf4' },
  coral: { ko: '코랄', h: 8, base: '#ff705a', l: ['#ffa08d', '#ea4b37', '#b82f22'], ink: '#231010', pop: '#ffe14d', paper: '#fff9f2' },
  pink: { ko: '핑크', h: 338, base: '#ffb0cb', l: ['#ffd3e2', '#f57fa9', '#cf4a7d'], ink: '#2d0e1c', pop: '#128a63', paper: '#fffafc' },
  mint: { ko: '민트', h: 156, base: '#86dfb9', l: ['#baf0d8', '#46c595', '#189670'], ink: '#0c2a20', pop: '#ff5630', paper: '#fbfffc' },
  green: { ko: '풀색', h: 76, base: '#b3cf4a', l: ['#d6e78e', '#86a823', '#5b7a10'], ink: '#1b2307', pop: '#f2492a', paper: '#fdfff3' },
  sky: { ko: '하늘', h: 202, base: '#7ccaf6', l: ['#b2e1fb', '#3fa6e2', '#1c76b6'], ink: '#0b2334', pop: '#ffd23f', paper: '#fafdff' },
  cream: { ko: '크림', h: null, base: '#efe2c8', l: ['#faf3e2', '#d8c29a', '#b3976a'], ink: '#2a2017', pop: '#e5452b', paper: '#fffdf6' },
  ink: { ko: '먹', h: null, base: '#202027', l: ['#33333d', '#464652', '#141418'], ink: '#f6f1e6', pop: '#ffd23f', paper: '#f6f1e6', dark: true },
};
const hue = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), M = Math.max(r, g, b), d = M - Math.min(r, g, b); if (!d) return 0; const h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return (h * 60 + 360) % 360; }, gap = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
// The backdrop furthest from the character's own two colours, so every character stands out and gets its own world.
export function autoTone(cols) { if (!cols) return 'lemon'; const [a, b] = cols.map(hue); return Object.entries(TONES).filter(([, t]) => t.h !== null).map(([k, t]) => [Math.min(130, gap(t.h, a)) + 0.45 * gap(t.h, b), k]).sort((x, y) => y[0] - x[0])[0][1]; }

const flat = (c) => [c, c];
// A layer can ask for a paper strip behind it, or for the colour that reads on the darkest layer.
export const tune = (b, x, T) => ({ ...b, ...(x.strip && !b.plate ? { plate: T.dark ? '#f6f1e6' : T.paper, fill: flat(T.dark ? '#17171b' : T.ink) } : {}), ...(x.ink === 'paper' ? { fill: flat(T.paper) } : {}) });
// How each kind of lettering is drawn in a look. Same fields as STYLES in text.js, plus plate and shadow.
export function textBase(look, style, T, onPlain) {
  const font = LOOKS[look].font, ink = onPlain ? '#1c1810' : T.ink, pap = T.dark ? '#f6f1e6' : T.paper, dark = T.dark ? '#17171b' : T.ink;
  if (look === 'paper') {
    const cut = { font, layers: 4, depth: '#cbbfa8', stroke: 0.15, strokeColor: '#fffdf6', shadow: 0.42, fit: true }, strip = { font, layers: 0, stroke: 0, plate: pap, shadow: 0.34, fill: flat(dark) };
    return { number: { ...cut, at: [-0.76, 1.32, -0.62], size: 2.35, max: 1.5, fill: flat(T.pop), rz: 0.035 }, name: { ...strip, at: [-0.36, 3.62, 0.35], size: 0.62, max: 1.7, rz: -0.035 }, title: { ...strip, at: [0, 3.55, 0.3], size: 0.5, max: 2.35, rz: 0.012 }, big: { ...cut, at: [0, 1.9, 0.9], size: 1.1, max: 2.35, fill: flat(T.pop), rz: 0.03 }, vs: { ...cut, at: [0, 1.5, 0.6], size: 1.1, max: 1.3, fill: flat(T.pop), rz: -0.05 }, bubble: { font, at: [0, 0, 0], size: 0.36, max: 2, fill: flat(dark), plate: pap, shadow: 0.34, stroke: 0, layers: 0, rz: 0 }, stat: { ...cut, at: [0, 3.2, -0.6], size: 0.78, max: 2.6, fill: flat(T.pop), rz: 0 } }[style];
  }
}
export const captionBase = (look, T) => ({ font: LOOKS.paper.font, stroke: 0, color: T.dark ? '#17171b' : T.ink, hl: T.dark ? '#c93a12' : T.pop === '#ffe14d' || T.pop === '#ffd23f' ? '#d43a1c' : T.pop, plate: T.paper });
export const actorBase = () => ({ outline: 0.042, outlineColor: '#fffdf6', soft: 0.4, stand: '#e9dfca' });

const SOLO = ['blast', 'slash', 'spot', 'drop', 'jackbox', 'freeze', 'cloud', 'lightning', 'stat'], SELF = ['popup', 'tear', 'lineup', 'split', 'ladder', 'blank'];
// Landscape: the figure takes one side, the lettering the other. Runs after the look has staged the scene.
export function spread(sc, t, look) {
  const A = sc.actors[0]; if (!SOLO.includes(t) && t !== 'tear') return; const num = sc.texts.find((x) => x.style === 'number'), nm = sc.texts.find((x) => x.style === 'name'), st = sc.texts.find((x) => x.style === 'stat'), x0 = A.at[0], P = { paper: { x: 1.65, y: 0, h: 3.45, l: -2.25, num: [1.4, -0.62, 2.9, 2.8], nm: [3.5, 0.35, 0.95, 3.8] }, map: { x: 1.5, y: 0, h: 3.05, l: -2.3, num: [3.05, -1.5, 2.3, 3.4], nm: [1.05, 0.9, 1.05, 2.9] } }[look];
  A.at = [P.x, P.y, A.at[2]]; A.height = P.h * (st ? 0.92 : 1); const dx = P.x - x0, mv = (p) => p && [p[0] + dx, ...p.slice(1)]; if (A.enter?.from && A.enter.type === 'jump') A.enter = { ...A.enter, from: mv(A.enter.from) };
  const set = (x, [y, z, size, max]) => x && Object.assign(x, { at: [P.l, y, z], size, max }); set(num, P.num); set(nm, num ? P.nm : [2, P.nm[1], P.nm[2] * 1.35, P.nm[3]]);
  if (st) { set(st, [2.55, -0.6, 1.35, 4]); set(nm, [0.7, 0.9, 0.95, 3.6]); }
  sc.events = sc.events.filter((e) => e.type !== 'cloudring').map((e) => (e.at ? { ...e, at: mv(e.at) } : e)); sc.props = sc.props.map((p) => (p.type === 'tearsheet' ? p : { ...p, at: mv(p.at) }));
  if (sc.frame) sc.frame = { ...sc.frame, at: mv(sc.frame.at) }; if (sc.camera) sc.camera = sc.camera.map((k) => (k.shot === 'prop' ? { ...k, x: P.x } : k.near ? { ...k, pos: mv(k.pos), look: mv(k.look) } : k));
}
// Re-stage a scene made for the game map as paper theatre: fewer flashes, another layout, another order of appearance. Runs before the user's own changes.
export function restage(sc, t) {
  const solo = SOLO.includes(t), A = sc.actors[0], drop = t === 'blast' ? ['flash', 'rays'] : ['flash', 'shockwave', 'smoke', 'rays', 'sparks', 'embers', 'splash', 'shadow']; sc.frame = undefined; sc.rays = false;
  let n = 0; sc.events = sc.events.filter((e) => !drop.includes(e.type)).map((e) => (['debris', 'gems', 'confetti', 'bells', 'stars'].includes(e.type) ? { ...e, type: 'scraps', _was: n++ } : e.type === 'freeze' ? { t: e.t, type: 'snow', count: 60, _k: e._k, _base: e._base } : ['cloud', 'cloudring', 'cloudfloor', 'swirl'].includes(e.type) && !e.colors ? { ...e, colors: ['#fffdf6', '#ffffff', '#d9cfba'] } : e)).filter((e) => !(e._was > 0)); for (const e of sc.events) delete e._was;
  if (['zoomflash', 'whip', 'glide'].includes(sc.out)) sc.out = 'sheet';
  sc.props = sc.props.filter((p) => p.type !== 'iceblock').map((p) => (solo && p.type === 'jackbox' ? { ...p, at: [p.at[0] + 0.42, 0, -0.5] } : p));
  if (SELF.includes(t)) return;
  for (const a of sc.actors) {
    if (a.silhouette) { delete a.outline; delete a.outlineColor; delete a.glow; delete a.glowColor; }
    if (a.enter && ['drop', 'rise', 'pop', 'turn'].includes(a.enter.type)) a.enter = { t: a.enter.t, type: 'flip', dur: 0.42 }; else if (!a.enter && solo) a.enter = { t: 0.3, type: 'flip', dur: 0.42 };
  }
  if (!solo) return;
  // The figure and the number stand side by side.
  const num = sc.texts.find((x) => x.style === 'number'), nm = sc.texts.find((x) => x.style === 'name'), st = sc.texts.find((x) => x.style === 'stat'), at = A.enter ? A.enter.t + Math.max(0, enterDur(A.enter) - 0.45) : 0.4; A.at = [num ? 0.42 : 0.1, 0, 0]; A.height = 2.55;
  for (const x of [num, nm]) if (x) { delete x.at; delete x.size; delete x.max; }
  if (num) num.enter = { t: ['cloud', 'lightning', 'blast', 'slash', 'spot'].includes(t) ? at + 0.55 : 0.08, type: 'flip', dur: 0.4 }; if (nm) nm.enter = { t: at + 0.75, type: 'slap' };
  if (t === 'freeze') { A.at = [0.55, 0, 0]; A.height = 2.15; }
  if (st) { A.height = 2.15; A.at = [0, 0, 0]; if (nm) { nm.strip = true; nm.at = [0.1, 0.5, 1]; } }
  const D = sc.duration; sc.camera = [{ t: 0, pos: [-1.15, 2.15, 7.15], look: [-0.05, 1.68, 0], fov: 40 }, { t: 0.01, dur: D * 0.92, pos: [0.42, 1.55, 7.15], look: [0, 1.68, 0], fov: 40, ease: 'out' }];
}
