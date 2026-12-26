// Ready-made scenes. Each takes the author's params and returns a raw scene; anything in the raw format can be added on top.
import { normSay } from './voices.js';
// Voice timing belongs to the template; the author may replace the line, the mood or switch it off with "say".
const say = (p, t, mood, max) => (p.say === false ? { say: false } : p.say === undefined ? { say: [{ t, mood, max }], sayAuto: true, voiceSkin: p.voiceSkin } : { say: (Array.isArray(p.say) ? p.say : [p.say]).map((v) => ({ t, ...normSay(v) })), voiceSkin: p.voiceSkin });
const rankMood = (p) => (p.rank === 1 ? 'lead' : 'start');
const act = (p, extra = {}) => ({ id: p.id || 'main', brawler: p.brawler, height: p.height ?? 2.45, play: p.play || [{ t: 0, clip: p.clip || 'win', from: p.from ?? 0, speed: p.speed ?? 1, loop: p.loop }], ...extra });
const shift = (a, t) => { a.play = a.play.map((q, i) => (i === 0 && q.t === 0 ? { ...q, t } : q)); return a; };
const nameText = (p, t) => (p.name === false ? [] : [{ style: 'name', text: p.name ?? '@name', color: p.nameColor, enter: { t, type: 'stamp' } }]);
const rankText = (p, t, extra = {}) => (p.rank === undefined ? [] : [{ style: 'number', text: String(p.rank), enter: { t, type: 'zoom' }, ...extra }]);
const REVEAL_CAM = (t) => [{ t: 0, shot: 'ground' }, { t, dur: 0.45, shot: 'hero', ease: 'out' }];

export const TEMPLATES = {
  jackbox: { need: ['brawler'], doc: '깜짝 상자에서 튀어나옴. 광대, 장난, 반전 캐릭터', make: (p) => ({
    duration: 3.5, frame: { at: [0, 0, -1.1] }, rays: false, camera: [{ t: 0, shot: 'prop', dur: 0 }, { t: 0.82, dur: 0.3, shot: 'hero', ease: 'out' }],
    props: [{ type: 'jackbox', at: [0, 0.1, -1.1], scale: 1, symbol: p.symbol || '?', open: 0.85, actions: [{ t: 0.66, type: 'stretch', dur: 0.24, amount: 1.1 }, { t: 0.9, type: 'squash' }] }],
    actors: [shift(act(p, { at: [0, 0, 0], enter: { t: 0.85, type: 'jump', from: [0, 1.0, -1.1], height: 1.3, dur: 0.5 }, ...say(p, 1.42, rankMood(p)) }), 0.85)],
    events: [{ t: 0.85, type: 'rays' }, { t: 0.85, type: 'flash', amount: 0.55 }, { t: 0.85, type: 'confetti', at: [0, 1.5, -0.9] }, { t: 0.88, type: 'bells', at: [0, 1.5, -0.8] }, { t: 1.35, type: 'shake', amount: 0.9 }, { t: 1.35, type: 'shockwave' }, { t: 1.35, type: 'smoke', at: [0, 0.2, 0.1] }],
    texts: [...rankText(p, 1.72), ...nameText(p, 2.12)], out: 'zoomflash' }) },
  freeze: { need: ['brawler'], doc: '캔이 떨어져 맵 전체가 얼고 걸어 들어옴. 얼음, 차가움, 음료', make: (p) => ({
    duration: 3.5, frame: { at: [0, 0, -1.1] }, rays: false, camera: [{ t: 0, shot: 'ground' }, { t: 0.55, dur: 0.5, shot: 'hero' }],
    props: [{ type: p.prop || 'can', symbol: p.symbol || '', color: p.propColor, at: [0.1, 0.2, -1], enter: { t: 0, type: 'fly', from: [2.2, 6.5, -0.5], dur: 0.36, spin: 7 }, exit: { t: 0.36, type: 'pop', dur: 0.04 } }, ...(p.rank === undefined ? [] : [{ type: 'iceblock', at: [0, 2.3, -1.5], enter: { t: 1.78, type: 'drop', height: 5, dur: 0.2, squash: 0.12 }, size: [2.1, 1.85, 0.7] }])],
    actors: [act(p, { at: [0, 0, 0], enter: { t: 0.92, type: 'slideL', dist: 3.4, dur: 0.6 }, ...say(p, 1.05, rankMood(p)) })],
    events: [{ t: 0.36, type: 'freeze', at: [0, 0, -1] }, { t: 0.36, type: 'flash', amount: 0.55, color: '#dffaff' }, { t: 0.36, type: 'splash', at: [0, 0.4, -0.9] }, { t: 0.36, type: 'shake', amount: 0.8 }, { t: 1.0, type: 'rays' }, { t: 1.52, type: 'smoke', at: [0, 0.2, 0.1], count: 8 }, { t: 1.98, type: 'shake', amount: 0.7 }],
    texts: [...rankText(p, 1.78, { at: [0, 3.2, -0.85], size: 1.35, max: 1.5, enter: { t: 1.78, type: 'drop', height: 5, dur: 0.2, squash: 0.12 } }), ...nameText(p, 2.28)], out: 'zoomflash' }) },
  cloud: { need: ['brawler'], doc: '구름이 화면을 덮었다가 걷히며 등장. 스프레이, 마법, 연기', make: (p) => ({
    duration: 3.5, frame: { at: [0, 0, -1.1] }, camera: [{ t: 0, shot: 'medium' }, { t: 0.5, dur: 0.6, shot: 'hero', ease: 'out' }],
    actors: [shift(act(p, { at: [0, 0, 0], actions: [{ t: 1.2, type: 'squash', amount: 0.6 }], ...say(p, 1.15, rankMood(p)) }), 0.5)],
    events: [{ t: 0, type: 'cloud', from: 'cover', hold: 0.42, dur: 0.6, colors: p.colors }, { t: 0, type: 'cloudfloor', colors: p.colors }, { t: 1.2, type: 'flash', amount: 0.35 }, { t: 1.2, type: 'shockwave' }, ...(p.rank === undefined ? [] : [{ t: 1.62, type: 'cloudring', colors: p.colors }, { t: 1.95, type: 'shake', amount: 0.6 }])],
    texts: [...rankText(p, 1.72), ...nameText(p, 2.1)], out: 'zoomflash' }) },
  drop: { need: ['brawler'], doc: '하늘에서 떨어져 착지. 강함, 임팩트. 모든 캐릭터에 무난', make: (p) => ({
    duration: 3.2, frame: p.frame === false ? undefined : { at: [0, 0, -1.4] }, rays: false, camera: REVEAL_CAM(0.35),
    actors: [act(p, { at: [0, 0, 0], enter: { t: 0.42, type: 'drop', dur: 0.26 }, ...say(p, 0.82, rankMood(p)) })],
    events: [{ t: 0.68, type: 'rays', dur: 0.12 }, { t: 0.68, type: 'flash', amount: 0.6 }, { t: 0.68, type: 'shake', amount: 1.3 }, { t: 0.68, type: 'debris', at: [0, 0.2, 0.2] }, { t: 0.68, type: 'gems', at: [0, 0.6, 0] }, { t: 0.68, type: 'shockwave' }, { t: 0.68, type: 'smoke', at: [0, 0.2, 0.2] }],
    texts: [...rankText(p, 1.3), ...nameText(p, 1.7)], out: 'zoomflash' }) },
  lightning: { need: ['brawler'], doc: '암전 뒤 번개와 함께 실루엣이 드러남. 전설, 최강, 공포', make: (p) => ({
    duration: 3.4, camera: [{ t: 0, shot: 'low' }, { t: 1.0, dur: 0.35, shot: 'hero', ease: 'out' }], theme: p.theme || 'dark', rays: false,
    actors: [act(p, { at: [0, 0, 0], silhouette: 1.0, glow: p.glow || '#ffe24a', ...say(p, 1.2, rankMood(p)) })],
    events: [{ t: 0, type: 'dark', level: 0.75, dur: 0.01 }, { t: 0.42, type: 'lightning', at: [-1.6, 0, -2.5] }, { t: 1.0, type: 'lightning', at: [0, 0, -0.4] }, { t: 1.0, type: 'dark', level: 0, dur: 0.15 }, { t: 1.0, type: 'rays' }, { t: 1.0, type: 'sparks', at: [0, 0.4, 0.3] }, { t: 1.0, type: 'shockwave' }, { t: 1.0, type: 'embers', at: [0, 0.2, 0] }],
    texts: [...rankText(p, 1.55), ...nameText(p, 1.95)], out: 'zoomflash' }) },
  tease: { need: ['brawlers'], doc: '검은 실루엣이 차례로 떨어지고 물음표가 뜸. 퀴즈, 순위 예고, 도입부', make: (p) => {
    const B = p.brawlers, n = B.length, glow = ['#ff4a7a', '#4ad8ff', '#ffc53a', '#c05aff', '#4affa0', '#ff8a3a'];
    const back = n > 3 ? 2 : 0, spots = []; for (let i = 0; i < back; i++) spots.push([i ? -0.95 : 0.95, 0.95, -1.7, 1.55]); const front = n - back; const xs = front === 1 ? [0] : front === 2 ? [-0.75, 0.75] : front === 3 ? [0.86, -0.86, 0] : [-0.95, 0.95, -0.36, 0.36]; for (let i = 0; i < front; i++) spots.push([xs[i], 0, i === front - 1 && front % 2 ? 0.55 : -0.35, i === front - 1 && front % 2 ? 1.75 : 1.5]);
    const step = 0.17, t0 = 0.24, last = t0 + step * (n - 1);
    return { duration: +(last + 1.35).toFixed(2), frame: { at: [0, 0, -0.75] }, rays: false, camera: [{ t: 0, shot: 'wide', pos: [-1.8, 5.2, 9.4], look: [0, 0.2, -1.2], roll: 0.09 }, { t: 0.02, dur: 0.36, shot: 'hero', ease: 'inOut' }],
      props: back ? [{ type: 'block', size: [2.9, 0.95, 0.9], at: [0, 0, -1.7], enter: { t: 0.12, type: 'rise', height: 1.2, dur: 0.25 } }] : [],
      actors: B.map((b, i) => ({ id: 's' + i, brawler: b, clip: p.clip || 'win', from: p.froms?.[i] ?? 0, speed: 0, at: spots[i].slice(0, 3), height: spots[i][3], silhouette: true, ...(p.hint === i ? say(p, last + 0.35, 'lead') : { say: false }), glow: glow[i % glow.length], enter: { t: +(t0 + i * step).toFixed(2), type: 'drop', dur: 0.15, height: 5 } })),
      events: [{ t: 0.08, type: 'rays' }, ...B.map((_, i) => ({ t: +(t0 + i * step + 0.15).toFixed(2), type: i === n - 1 ? 'flash' : 'shake', amount: i === n - 1 ? 0.5 : 0.35, dur: 0.16 })), { t: last + 0.15, type: 'debris', at: [0, 0.2, 0.9], count: 14 }, { t: last + 0.15, type: 'shake', amount: 1.1 }, { t: last + 0.2, type: 'gems', at: [0, 1.4, 0.2] }],
      texts: [{ style: 'number', text: p.symbol || '?', enter: { t: +(last + 0.24).toFixed(2), type: 'zoom' }, at: [0, 3.4, -1.9] }, ...(p.title ? [{ style: 'name', text: p.title, enter: { t: +(last + 0.42).toFixed(2), type: 'stamp' }, at: [0, 0.4, 1.4], max: 1.7 }] : [])], out: 'zoomflash' }; } },
  versus: { need: ['left', 'right'], doc: '두 브롤러 대결 구도', make: (p) => ({
    duration: 2.8, camera: [{ t: 0, shot: 'duo' }], theme: p.theme || 'lava',
    actors: [act({ ...p.leftOpts, id: 'left', brawler: p.left, height: 1.95 }, { at: [-0.84, 0, 0], enter: { t: 0.05, type: 'fly', from: [-5, 0, 0], dur: 0.3 }, actions: [{ t: 0.36, type: 'squash' }], ...say(p.leftOpts || {}, 0.4, 'lead', 1.05) }), act({ ...p.rightOpts, id: 'right', brawler: p.right, height: 1.95 }, { at: [0.84, 0, 0], flip: p.flipRight ?? true, enter: { t: 0.3, type: 'fly', from: [5, 0, 0], dur: 0.3 }, actions: [{ t: 0.6, type: 'squash' }], ...say(p.rightOpts || {}, 1.5, 'kill', 1.25) })],
    events: [{ t: 0.33, type: 'shake', amount: 0.7 }, { t: 0.33, type: 'smoke', at: [-0.92, 0.2, 0.2] }, { t: 0.58, type: 'shake', amount: 0.7 }, { t: 0.58, type: 'smoke', at: [0.92, 0.2, 0.2] }, { t: 0.95, type: 'flash', amount: 0.6 }, { t: 0.95, type: 'sparks', at: [0, 1.6, 0.6] }, { t: 0.95, type: 'shockwave' }, { t: 0.95, type: 'zoom', amount: 0.1 }],
    texts: [{ style: 'vs', text: 'VS', at: [0, 3.3, 0.4], size: 1.35, max: 1.9, enter: { t: 0.9, type: 'stamp' } }, { style: 'name', text: p.leftName || '@left', at: [-0.78, 0.35, 0.8], size: 0.4, max: 1.05, enter: { t: 0.42, type: 'pop' } }, { style: 'name', text: p.rightName || '@right', at: [0.78, 0.35, 0.8], size: 0.4, max: 1.05, enter: { t: 0.66, type: 'pop' } }], out: 'whip' }) },
  talk: { need: ['left', 'right', 'lines'], doc: '두 캐릭터 대화. lines: [{who:"left|right", text, t?}]', make: (p) => {
    const gap = p.gap ?? 1.25; let t = 0.35; const L = p.lines.map((l) => { const q = { ...l, t: l.t ?? +t.toFixed(2) }; t = q.t + (l.hold ?? gap); return q; }); const dur = +(t + 0.15).toFixed(2);
    return { duration: dur, rays: p.rays ?? true, camera: [{ t: 0, pos: [0, 1.5, 7.3], look: [0, 1.55, 0], fov: 40 }, ...L.slice(1).map((l) => ({ t: l.t, dur: 0.28, pos: [l.who === 'left' ? -0.18 : 0.18, 1.5, 7.1], look: [l.who === 'left' ? -0.12 : 0.12, 1.55, 0], fov: 40, ease: 'out' }))],
      actors: ['left', 'right'].map((s) => act({ ...(p[s + 'Opts'] || {}), id: s, brawler: p[s], height: 2.05 }, { at: [s === 'left' ? -0.72 : 0.72, 0, 0], flip: s === 'right' ? p.flipRight ?? true : false, actions: L.filter((l) => l.who === s).map((l) => ({ t: l.t, type: 'nod', dur: 0.5 })) })),
      texts: L.map((l) => ({ say: l.say, style: 'bubble', on: l.who, side: l.who === 'left' ? 'right' : 'left', dx: 0.02, max: l.max ?? 1.65, text: l.text, enter: { t: l.t, type: 'pop', dur: 0.22 }, exit: { t: l.end ?? +(l.t + (l.hold ?? gap) - 0.06).toFixed(2), type: 'pop', dur: 0.08 } })), events: [], out: 'whip' }; } },
  voicequiz: { need: ['brawler'], doc: '목소리만 듣고 맞히기. 검은 실루엣과 음파, 3초 카운트다운 뒤 정체 공개', make: (p) => {
    const v = p.voiceDur ?? 1.4, t0 = 0.3, c0 = t0 + v + 0.25, st = p.step ?? 0.5, r = +(c0 + st * 3).toFixed(2), again = p.reveal ?? { mood: 'kill', max: 1.7 };
    return { duration: +(r + 2.1).toFixed(2), theme: p.theme || 'neon', rays: true, camera: [{ t: 0, shot: 'hero' }, { t: r, dur: 0.14, shot: 'medium', ease: 'out' }, { t: r + 0.2, dur: 0.4, shot: 'hero', ease: 'inOut' }],
      actors: [act({ ...p, height: p.height ?? 2.1 }, { at: [0, 0, 0], silhouette: r, glow: p.glow || '#4ad8ff', voiceSkin: p.voiceSkin, say: [{ t: t0, ...normSay(p.say ?? 'lead') }, ...(again === false ? [] : [{ t: r + 0.38, ...normSay(again) }])], actions: [{ t: r, type: 'jump', dur: 0.36 }] })],
      props: [{ type: 'wave', of: p.id || 'main', at: [0, 2.72, 0.4], exit: { t: c0, type: 'pop', dur: 0.12 } }],
      events: [{ t: r, type: 'flash', amount: 0.7 }, { t: r, type: 'confetti', at: [0, 1.6, -0.6] }, { t: r, type: 'shockwave' }, { t: r, type: 'shake', amount: 0.8 }],
      texts: [{ style: 'title', text: p.title || '이 목소리, 누구?', at: [0, 3.5, 0], enter: { t: 0, type: 'none' }, exit: { t: +(r - 0.1).toFixed(2), type: 'pop', dur: 0.1 } }, ...[3, 2, 1].map((n, i) => ({ style: 'big', text: String(n), at: [0, 2.68, 0.3], size: 0.75, enter: { t: +(c0 + i * st).toFixed(2), type: 'stamp', dur: 0.1 }, exit: { t: +(c0 + (i + 1) * st - 0.05).toFixed(2), type: 'pop', dur: 0.05 } })), ...nameText(p, r + 0.22)],
      sfx: [{ t: r, name: 'correct', gain: -6 }], out: 'zoomflash' }; } },
  stat: { need: ['brawler', 'value'], doc: '브롤러와 수치 카드(승률, 픽률 등). value 숫자, suffix, label', make: (p) => ({
    duration: 2.8, camera: [{ t: 0, shot: 'medium' }, { t: 0.05, dur: 0.4, shot: 'hero', ease: 'out' }], actors: [act(p, { at: [0, 0, 0], enter: { t: 0, type: 'rise', dur: 0.3 }, ...say(p, 0.95, 'lead', 1.8) })],
    events: [{ t: 0.3, type: 'smoke', at: [0, 0.2, 0.2] }, { t: 1.3, type: 'flash', amount: 0.35 }, { t: 1.3, type: 'stars', at: [0, 3.4, -0.6] }, { t: 1.3, type: 'shake', amount: 0.6 }],
    texts: [{ style: 'stat', text: p.label || '', count: { from: p.fromValue ?? 0, to: p.value, dur: 0.8, delay: 0.1, suffix: p.suffix ?? '%', decimals: p.decimals ?? 0 }, color: p.color, enter: { t: 0.4, type: 'pop' } }, ...nameText(p, 0.7)], out: 'whip' }) },
  ending: { need: ['brawlers', 'title'], doc: '여러 브롤러와 질문으로 마무리. 댓글 유도, 다음 편 예고', make: (p) => {
    const n = p.brawlers.length, w = Math.min(1.15, 2.3 / Math.max(1, n - 1)); return { duration: 2.6, camera: [{ t: 0, shot: 'duo' }], actors: p.brawlers.map((b, i) => ({ id: 'e' + i, brawler: b, clip: p.clip || 'win', from: p.froms?.[i] ?? 0, at: [(i - (n - 1) / 2) * w, 0, i % 2 ? -0.7 : 0], height: n > 3 ? 1.75 : 2.05, enter: { t: +(0.05 + i * 0.1).toFixed(2), type: 'pop' }, ...(i === (p.speaker ?? 0) ? say(p, 0.75, 'lead', 1.7) : { say: false }) })), events: [{ t: 0.55, type: 'confetti', at: [0, 3.2, -0.5], power: 0.8 }, { t: 0.55, type: 'flash', amount: 0.35 }], texts: [{ style: 'title', text: p.title, enter: { t: 0.5, type: 'stamp' }, at: [0, 3.5, 0.2] }], out: 'cut' }; } },
};
