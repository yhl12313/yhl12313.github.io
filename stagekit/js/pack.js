// The Motion Bro sound pack, for people who have it. Its licence does not allow the files to be published, so none of them are in this
// repository or on the site: the owner drops the ZIP in once and it stays in that browser. What is here is only which sound goes where.
// Without the pack the built-in sounds of sfx.js play instead.
import { db } from './store.js';
import { synth, SR } from './sfx.js';

const NAME = /^(AMZA|DA|KF|SCH|VGT) - .+ - \d+$/, dec = new OfflineAudioContext(2, 1, SR);
let files = null, state = null; const raw = new Map(), made = new Map();
export const packReady = () => (state ??= db.get('kv', 'pack:motionbro').then((v) => { files = v?.files || null; return !!files; }));
export const hasPack = () => !!files;
export const packFiles = () => (files ? Object.keys(files).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })) : []);
export async function installPack(entries) {
  const F = {}; for (const { name, blob } of entries) { const n = name.split('/').pop().replace(/\.\w+$/, ''); if (NAME.test(n)) F[n] = blob; } const n = Object.keys(F).length; if (n < 100) throw new Error('Motion Bro Sound Fx 압축 파일이 아닙니다');
  await db.set('kv', 'pack:motionbro', { at: Date.now(), files: F }); files = F; state = Promise.resolve(true); raw.clear(); made.clear(); return n;
}
export async function removePack() { await db.del('kv', 'pack:motionbro'); files = null; state = Promise.resolve(false); raw.clear(); made.clear(); }
export async function packBytes(n) { await packReady(); if (!files?.[n]) throw new Error('이 브라우저에 효과음 팩이 없습니다'); return files[n].arrayBuffer(); }

// ---- which sound for what -------------------------------------------------------------------------------
// Each name has a few takes, used in turn so that a repeated movement does not repeat its sound. "A + B" plays two files as one:
// deep hits get a wooden or papery top, because a phone speaker does not play what is below 150 Hz.
// g = dB, r = speed and pitch, @ = seconds later, p = how much of the run-up before the peak is kept, l = how long it rings after the peak.
const BOOK = (g, i = 2) => `DA Book Drop ${i} g${g}`;
const R = {
  // travelling: the loudest moment sits where the movement is fastest
  whoosh: ['SCH Whoosh 2 p.3 l.35', 'KF Whoosh Soft 6 p.3 l.3', 'SCH Whoosh 5 p.2 l.35 + DA Whoosh 1 g-6', 'DA Whoosh 2 p.3 l.25 + KF Whoosh Soft 3 g-6 p.25 l.3'],
  swoosh: ['DA Whoosh 2 r1.15 p.18 l.18', 'SCH Whoosh 7 p.12 l.2', 'DA Whoosh 3 p.18 l.18', 'SCH Whoosh Fast 2 p.18 l.15', 'SCH Whoosh 4 r1.1 p.1 l.2'],
  fall: ['DA Whoosh Big 3 p.42 l.06', 'DA Whoosh Big 6 p.42 l.06', 'KF Whoosh Soft 6 r1.2 p.42 l.06'],
  dash: ['SCH Whoosh Fast 2 p.18 l.15 + SCH Whoosh Fast 5 g-3 p.15', 'DA Whoosh 2 r1.35 p.15 l.15 + SCH Whoosh Fast 6 g-3', 'SCH Whoosh 7 r1.2 p.1 l.18 + SCH Whoosh Fast 4 g-3'],
  slide: ['SCH Whoosh 6 p.1 l.4', 'SCH Whoosh 5 r.85 p.1 l.4'],
  skid: ['SCH Stretch 1 p.16 l.6', 'SCH Stretch 4 p.16 l.55', 'SCH Stretch 2 r1.2 p.16 l.6'],
  roll: ['DA Whoosh Big 3 r.85 p.3 l.6 + DA Pencil 8 g-8 p.3', 'DA Whoosh Big 6 r.8 p.3 l.6 + DA Keyboard 2 g-6'],
  spin: ['SCH Whoosh 1 p.3 l.45', 'SCH Whoosh 8 r1.3 p.3 l.45', 'DA Whoosh 2 r.8 p.25 l.3 + DA Whoosh 3 g-4 @.24 p.15'],
  step: ['DA Book Drop 1 r1.15', 'DA Book Drop 4 r1.1', 'DA Book Drop 6', 'DA Book Drop 3 r1.2', 'DA Book Drop 5 r1.15'],
  // gathering strength
  creak: ['DA Pencil 4 p.1 l.3', 'DA Pencil 7 r.7 p.1 l.3', 'SCH Stretch 2 r1.5 p.2 l.25'],
  tension: ['SCH Stretch 2 p.7 l.1', 'SCH Stretch 4 r.85 p.7 l.1', 'KF Whoosh Soft 5 r1.5 p.7 l.1 + SCH Stretch 1 g-6 p.4 l.1'],
  inhale: ['KF Whoosh Soft 5 r1.3 p.8 l.14', 'SCH Whoosh 8 p.6 l.16', 'KF Whoosh Soft 1 p.75 l.14'],
  riser: ['KF Transforming 1 r1.4 p1 l.05 + KF Whoosh Soft 5 g-2 r1.2 p1 l.08 + SCH Whoosh 8 g1 r.8 p.8 l.08', 'KF Transforming 6 r1.3 p1 l.06 + SCH Cyber Rise 7 g0 r.7 p.7 l.08'],
  charge: ['DA Whoosh Big 6 p.46 l.06 + KF Transforming Element 5 g-3 p.27 l.1', 'DA Whoosh Big 3 p.46 l.06 + KF Transforming Element 6 g-3 p.25 l.1'],
  crank: ['seq'], heartbeat: ['AMZA Kick 3 l.2 + DA Book Drop 1 g-9 r.8 + AMZA Kick 3 g-3 r.92 @.22 l.25 + DA Book Drop 3 g-12 r.75 @.22'],
  // touching down
  land: [`AMZA Kick 2 l.35 + ${BOOK(-2, 2)}`, `AMZA Kick 4 r1.2 l.35 + ${BOOK(-2, 5)}`, `AMZA Kick 3 l.35 + ${BOOK(-2, 4)}`, `AMZA Kick 8 p.03 l.4 + ${BOOK(-3, 3)}`],
  thud: [`KF Hit Signal 1 l.7 + AMZA Kick 6 g-3 l.5 + ${BOOK(-3, 2)}`, `KF Epic Hit 6 p.03 l.8 + AMZA Kick 6 g-2 r.9 l.5 + ${BOOK(-3, 5)}`, `KF Epic Hit 9 p.03 l.8 + SCH Impact 1 g-2 p.03 l.5 + ${BOOK(-4, 4)}`],
  tap: ['DA Book Drop 6 r1.2', 'DA Pop 3', 'DA Book Drop 1 r1.5', 'DA Pop 6', 'DA Book Drop 3 r1.6'],
  clunk: ['KF UI Click 3 p.03 l.25 + DA Book Drop 4 + DA Coin 2 g-9 r.7 l.2', 'KF UI Click 2 p.03 l.25 + DA Book Drop 2 + DA Coin 1 g-9 r.65 l.2'],
  boom: ['KF Epic Hit 1 p.03 l.9 + AMZA Kick 6 g-3 l.6', 'KF Epic Hit 2 p.03 l1 + SCH Impact 1 g-1 p.03 l.6', 'AMZA Impact 5 p.03 l1 + AMZA Kick 7 g-3 p.03', 'AMZA Impact 4 p.03 l1 + AMZA Kick 6 g-3 r.9'],
  stamp: [`AMZA Kick 6 r1.1 l.3 + ${BOOK(0, 2)}`, `KF Cyber Impact 11 p.03 l.3 + ${BOOK(0, 4)}`, `AMZA Kick 2 r1.2 l.25 + ${BOOK(0, 5)}`],
  hit: ['AMZA Kick 6 r1.15 l.4 + KF Cyber Impact 5 p.03 l.35', 'SCH Impact 1 r1.15 p.03 l.4 + KF Cyber Impact 7 p.03 l.3 + DA Book Drop 2 g2', 'AMZA Kick 1 r1.2 p.03 l.35 + KF Cyber Impact 10 g-1 p.03 l.35'],
  slap: ['DA Book Drop 4 r1.1 + DA Paper Turn 3 g-4 p.05 l.08', 'DA Book Drop 1 + DA Paper Turn 2 g-4 p.05 l.08', 'DA Book Drop 6 + DA Paper Turn 6 g-3 l.12'],
  pop: ['DA Pop 5', 'DA Pop 7', 'DA Pop 2', 'DA Pop 4', 'DA Pop 8', 'DA Pop 1'],
  boing: ['DA Pop 4 g2 + SCH Whoosh Fast 1 g-1 p.08 l.14 @.03 + DA Pop 5 g-5 r.75 @.13 + DA Pop 5 g-8 r.95 @.23 + DA Pop 5 g-11 r1.15 @.31 + DA Pop 5 g-14 r1.3 @.37'],
  talk: ['DA Pop 8', 'DA Pop 9', 'DA Pop 6'],
  // showing something
  number: ['SCH Button 1 g-5 r.75 + SCH Button 1 g-4 @.07 + SCH Button 4 g-2 r1.19 @.155 l.3 + AMZA Kick 2 g-1 @.16 l.3 + DA Book Drop 2 g-4 @.16', 'SCH Button 3 g-5 r.75 + SCH Button 3 g-4 @.07 + SCH Button 5 g-2 r1.5 @.155 l.3 + AMZA Kick 4 g-1 r1.3 @.16 l.3 + DA Book Drop 5 g-4 @.16'],
  party: ['DA Pop 4 g2 + DA Paper Tear 2 g-3 p.05 l.25 @.02 + DA Paper Crumple 2 g-2 p.1 l.6 @.2 + DA Chimes 2 g-5 p.2 l.6 @.25', 'DA Pop 5 g2 + DA Paper Tear 1 g-3 p.05 l.2 @.02 + DA Paper Crumple 3 g-3 p.1 l.7 @.2 + DA Chimes 1 g-6 p.3 l.7 @.3'],
  bells: ['DA Bells 4 + DA Bells 2 g-3 @.09 + DA Bells 3 g-3 @.2 + DA Bells 1 g-6 r1.4 @.32', 'DA Bells 2 + DA Bells 4 g-3 r1.1 @.1 + DA Bells 3 g-4 r.9 @.24'],
  sparkle: ['DA Chimes 2 p.25 l.5', 'DA Chimes 1 r1.1 p.3 l1', 'DA Bells 4 g-3 r1.3 + DA Chimes 2 g-1 r1.15 p.2 l.5 @.12'],
  coin: ['DA Coin 1', 'DA Coin 2', 'DA Coin 3 l.5', 'DA Coin 5 l.6'], tick: ['SCH Click 2', 'SCH Click 4', 'SCH Click 5', 'SCH Click 3', 'SCH Click 1'],
  correct: ['SCH Button 6 r.75 + SCH Button 6 g1 r.94 @.09 + SCH Button 6 g2 r1.5 @.2 l.45 + DA Chimes 2 g-9 p.05 l.5 @.24'], wrong: ['SCH Button 10 r.8 + SCH Button 10 g1 r.6 @.17 l.4 + VGT Roughly 3 g-6 r.8 @.17'],
  // the elements
  crack: ['DA Coin 4 g-3 p.35 l.05 + DA Paper Crumple 1 p.35 l.12', 'VGT Roughly 2 g-3 p.08 l.2 + DA Paper Crumple 3 p.25 l.2'],
  ice: ['KF Cyber Impact 5 g1 p.06 l.35 + DA Coin 5 g2 l.8 + DA Coin 3 g1 l.7 @.05 + DA Paper Crumple 1 g-2 p.04 l.5 @.03 + DA Chimes 2 g-3 p.1 l.5 @.2'],
  spray: ['SCH Whoosh 6 p.12 l.7', 'SCH Whoosh 1 p.3 l.55', 'SCH Whoosh 4 p.08 l.5'],
  swirl: ['SCH Cyber Rise 2 r.85 p.95 l.9 + SCH Whoosh 8 g-2 p.6 l.6', 'KF Whoosh Soft 5 p1.1 l.7 + SCH Whoosh 1 g-1 r.7 p.6 l.6'],
  thunder: ['SCH Impact 4 p.1 l1.5 + KF Epic Hit 1 g1 p.08 l1 + VGT TV 5 g-6 p.03 l.2', 'KF Cinematic Hit 5 p.1 l1.5 + SCH Impact 1 p.05 l.8 + VGT TV 3 g-6 p.03 l.2'],
  zap: ['VGT Bad Signal 4 l.25', 'SCH Glitch 9 r1.2 p.1 l.3', 'KF UI Glitch 1 l.3', 'VGT Bad Signal 1 p.15 l.25'],
  // paper
  paper: ['DA Paper Turn 1 p.15 l.25', 'DA Paper Turn 3 p.15 l.1', 'DA Paper Turn 2 p.15 l.1 + DA Paper Turn 6 g-3 l.2', 'DA Paper Turn 5 p.12 l.2'],
  tear: ['DA Paper Tear 2 p.3 l.35', 'DA Paper Tear 4 p.17 l.3', 'DA Paper Tear 1 p.2 l.16 + DA Paper Tear 6 g-3 p.3 l.25'],

  // ---- the same movement in another place --------------------------------------------------------------
  // paper style: everything is card, paper and pencil
  'paper:whoosh': ['DA Paper Turn 1 p.4 l.3', 'DA Whoosh 2 p.2 l.2 + DA Paper Turn 7 g-2 p.3 l.2'], 'paper:swoosh': ['DA Paper Turn 3 p.2 l.08', 'DA Paper Turn 2 p.15 l.08', 'DA Paper Turn 5 p.12 l.15'], 'paper:land': ['DA Book Drop 2', 'DA Book Drop 5', 'DA Book Drop 4'], 'paper:tap': ['DA Paper Turn 4', 'DA Paper Turn 6 l.12', 'DA Book Drop 6 r1.3'],
  'paper:stamp': ['DA Book Drop 2 g1 + AMZA Kick 2 g-5 r1.3 l.2', 'DA Book Drop 5 g3 + DA Book Drop 1 g0 + AMZA Kick 3 g-9 r1.3 l.2'], 'paper:slide': ['DA Pencil 5 p.15 l.4', 'DA Pencil 8 p.3 l.12'], 'paper:creak': ['DA Pencil 4 p.05 l.3', 'DA Pencil 7 p.1 l.3'], 'paper:tick': ['DA Pencil 2 l.08', 'DA Pencil 3 l.08'], 'paper:party': ['DA Paper Tear 2 p.05 l.3 + DA Paper Crumple 2 p.1 l.7 @.15 + DA Paper Turn 1 g-3 p.1 l.3 @.4'],
  'paper:number': ['DA Pencil 6 g-3 p.2 l.1 + DA Book Drop 2 @.16 + AMZA Kick 2 g-4 r1.3 l.2 @.16'],
  // screens, machines, space
  'digi:whoosh': ['DA Whoosh Digital 1 p.2 l.35', 'DA Whoosh Digital 5 p.3 l.15 + SCH Whoosh 5 g-3 p.1 l.3'], 'digi:swoosh': ['DA Whoosh Digital 5 p.2 l.15', 'VGT Digital TV 7 r1.2 p.15 l.2', 'SCH Whoosh 7 p.1 l.18'], 'digi:tap': ['KF UI Click 9', 'KF UI Click 5 l.18', 'DA Digital Click 6', 'DA Digital Click 7'], 'digi:tick': ['DA Digital Click 3', 'DA Digital Click 10 l.1', 'DA Digital Click 1 p.05 l.1'], 'digi:step': ['DA Digital Click 2', 'DA Digital Click 7', 'KF UI Click 6 l.12'],
  'digi:land': [`KF Cyber Impact 12 p.03 l.35 + KF UI Click 3 l.2 + ${BOOK(-5, 2)}`, `KF Cyber Impact 11 p.03 l.35 + KF UI Click 2 g-1 p.03 l.15 + ${BOOK(-5, 5)}`], 'digi:hit': ['KF Cyber Impact 7 p.03 l.35 + AMZA Kick 6 g-1 r1.2 l.3 + SCH Glitch 3 g-6 p.03 l.15', 'KF Cyber Impact 4 p.03 l.45 + AMZA Kick 6 g-1 l.3'], 'digi:stamp': ['KF Cyber Impact 5 p.03 l.3 + DA Digital Click 5 g-2', 'KF Cyber Impact 10 p.03 l.35 + DA Digital Click 8 g-2'],
  'digi:pop': ['KF UI Click 10 p.05 l.12', 'DA Digital Click 5', 'DA Digital Click 8'], 'digi:riser': ['SCH Cyber Rise 7 r.7 p.6 l.1 + KF Transforming 1 g-1 r1.4 p1 l.05', 'SCH Cyber Rise 2 r.9 p.85 l.08 + KF Transforming 6 g-1 r1.3 p1 l.06'], 'digi:number': ['KF UI Click 10 g-3 r.8 p.05 l.1 + DA Digital Click 8 g-2 @.08 + SCH Button 4 r1.2 @.155 l.3 + KF Cyber Impact 12 g1 p.05 l.35 @.16'], 'digi:spin': ['VGT Digital TV 1 p.3 l.35', 'DA Whoosh Digital 1 r.9 p.2 l.4'],
  // snow and ice
  'ice:tap': ['DA Coin 2 r1.4 l.1 + DA Book Drop 6 g-2', 'DA Bells 2 r1.3 l.1 + DA Book Drop 6 g-2 r1.2'], 'ice:land': ['AMZA Kick 3 l.35 + DA Paper Crumple 2 g-1 p.03 l.25', 'AMZA Kick 2 l.35 + DA Paper Crumple 3 g1 p.03 l.25'], 'ice:step': ['DA Paper Crumple 2 r1.2 p.02 l.1', 'DA Paper Crumple 1 r1.1 p.02 l.1', 'DA Paper Crumple 3 r1.2 p.02 l.1'], 'ice:skid': ['SCH Stretch 4 r1.2 p.16 l.6 + DA Coin 4 g-8 r.8 p.4 l.1', 'SCH Stretch 1 r1.2 p.16 l.6'],
  // stone, iron and the ring: heavier
  'heavy:land': [`KF Epic Hit 7 p.03 l.4 + AMZA Kick 6 g-3 l.35 + ${BOOK(-2, 2)}`, `KF Hit Signal 2 l.45 + AMZA Kick 1 g-1 p.03 l.35 + ${BOOK(-2, 5)}`], 'heavy:boom': ['KF Cinematic Hit 5 p.03 l1.2 + SCH Impact 1 p.03 l.6 + VGT Flash 2 g-3', 'KF Epic Hit 1 p.03 l1 + AMZA Impact 5 p.03 l1', 'KF Cinematic Hit 8 p.03 l1.2 + AMZA Kick 6 l.6'], 'heavy:stamp': ['SCH Impact 5 p.03 l.4 + AMZA Kick 6 g-1 l.3 + DA Book Drop 2', 'KF Epic Hit 7 l.35 + SCH Impact 1 p.03 l.3 + DA Book Drop 5'],
  // ranked tiers: the big trailer sounds
  'tier:boom': ['KF Cinematic Hit 8 p.12 l1.4 + AMZA Kick 6 l.6 + SCH Impact 1 g-2 p.08 l.6', 'KF Cinematic Hit 5 p.12 l1.4 + AMZA Kick 7 g-1 p.05 l.6 + SCH Impact 5 g-3 p.05 l.4', 'KF Epic Hit 2 p.12 l1.3 + AMZA Kick 6 g-1 l.6 + SCH Impact 5 g-3 p.05 l.4'], 'tier:whoosh': ['KF Whoosh Dramatic 6 p.4 l.4 + SCH Whoosh 5 g-2 p.1 l.35', 'KF Whoosh Soft 6 p.4 l.4 + DA Whoosh Big 1 g-3 p.3 l.2'], 'tier:swoosh': ['DA Whoosh Big 3 r1.2 p.25 l.2', 'DA Whoosh Big 6 r1.2 p.25 l.2'], 'tier:land': [`KF Epic Hit 7 p.05 l.4 + AMZA Kick 6 g-2 l.4 + ${BOOK(-3, 2)}`], 'tier:stamp': ['KF Epic Hit 2 p.1 l.6 + AMZA Kick 6 g-1 l.4', 'SCH Impact 5 p.08 l.4 + AMZA Kick 1 g-1 p.06 l.4 + DA Book Drop 5'],
  'tier:number': ['KF Epic Hit 7 g-1 @.16 l.4 + AMZA Kick 6 g-1 @.16 l.4 + SCH Button 4 g-3 @.155 l.3 + DA Whoosh 2 g-6 p.12 l.08 @.05'], 'tier:riser': ['KF Transforming 1 r1.4 p1.1 l.05 + SCH Cyber Rise 7 g1 r.65 p.8 l.1'], 'tier:hit': ['KF Epic Hit 2 p.1 l.7 + AMZA Kick 6 g-1 l.4 + KF Cyber Impact 5 g-1 p.08 l.35'],

  // ---- the template's own subject ------------------------------------------------------------------------
  // a blade: quick air with a bright metal edge, and the cut itself is a tear
  'slash:dash': ['SCH Whoosh Fast 2 p.15 l.15 + DA Coin 5 g-5 r1.7 l.35 + DA Coin 3 g-8 r1.9 l.3 @.02', 'SCH Whoosh Fast 6 p.15 l.15 + DA Coin 1 g-5 r1.8 l.35 + SCH Whoosh Fast 5 g-3 p.15', 'SCH Whoosh 7 r1.2 p.12 l.2 + DA Coin 2 g-5 r1.6 l.4 + DA Coin 5 g-8 r2 l.4 @.03'],
  'slash:boom': ['KF Cyber Impact 5 p.03 l.5 + AMZA Kick 6 l.5 + DA Paper Tear 2 g-3 p.03 l.35 + DA Coin 5 g-9 r1.4 l.8'],
  // two sides running into each other
  'versus:hit': ['KF Epic Hit 2 p.03 l.9 + SCH Impact 1 r1.1 p.03 l.5 + KF Cyber Impact 5 g1 p.03 l.4 + DA Coin 5 g-9 r.8 l.8'], 'versus:charge': ['KF Whoosh Dramatic 6 p.46 l.06 + DA Whoosh Big 6 g-2 p.46 l.06'],
  // a spotlight: a heavy switch, then a low hum of light
  'spot:tick': ['KF UI Click 2 p.03 l.3 + KF UI Click 3 g-2 r.7 p.03 l.3 @.05 + AMZA Kick 2 g-6 l.2'], 'spot:sparkle': ['DA Chimes 1 r1.1 p.3 l1.2 + DA Bells 4 g-8 r1.3 @.05'],
  // clouds and wind: soft, no metal
  'cloud:boom': ['KF Epic Hit 2 g-1 p.03 l.7 + AMZA Kick 6 g-3 l.5 + SCH Whoosh 5 g-2 p.03 l.5', 'KF Epic Hit 1 g-2 p.03 l.9 + SCH Whoosh 5 p.03 l.5'], 'cloud:pop': ['DA Pop 4 r.8', 'DA Pop 6 r.85'],
  // the explosion the ground shakes from
  'blast:boom': ['KF Cinematic Hit 5 p.03 l1.4 + SCH Impact 1 p.03 l.8 + KF Epic Hit 1 g-1 p.03 l1 + DA Paper Crumple 3 g-9 p.03 l.7'],
  // something hidden: quiet and close
  'tease:swoosh': ['KF Whoosh Soft 6 r1.2 p.17 l.2', 'KF Whoosh Soft 3 r1.2 p.17 l.2', 'DA Whoosh 3 r.9 p.17 l.2'], 'tease:sparkle': ['DA Chimes 1 r.8 p.3 l1.2'],
  // the box: wood
  'jackbox:land': ['AMZA Kick 2 l.35 + DA Book Drop 2 g1 r.8 + DA Book Drop 5 g-1 r.75 @.03'],

  'tier:thunder': ['KF Cinematic Hit 5 p.1 l1.5 + SCH Impact 4 p.1 l1.5 + VGT TV 5 g-6 p.03 l.2'],
};
// Lettering: one small tuned sound per letter, up the scale. [file, its own pitch in Hz]
const TUNED = { marimba: ['DA Pop 7', 1119], kalimba: ['DA Pop 5', 721], steel: ['SCH Button 1', 1043], glass: ['DA Bells 2', 1189], chip: ['KF UI Click 10', 873], pluck: ['DA Pop 8', 756], vibes: ['SCH Button 4', 1324] }, SCALE = [0, 2, 4, 7, 9, 12, 14, 16];
// Seconds from the cue to the loudest moment. A fall or a charge dies just before the contact, so the hit starts from near silence. Contacts are 0: the peak of the file lands on the frame of the touch.
const PEAK = { whoosh: 0.26, swoosh: 0.17, fall: 0.36, dash: 0.15, slide: 0.12, skid: 0.16, roll: 0.3, spin: 0.25, creak: 0.12, tension: 0.68, inhale: 0.76, riser: 0.98, charge: 0.4, swirl: 1.1, spray: 0.18, paper: 0.12, tear: 0.24, crack: 0.35, sparkle: 0.15 };
const DIGI = ['arcade', 'space', 'city', 'cinema'], HEAVY = ['mine', 'workshop', 'volcano', 'castle', 'arena', 'ring', 'egypt'], TIER = ['bronze', 'silver', 'gold', 'diamond', 'mythic', 'legendary', 'masters', 'pro'];
const PAPER = ['popup', 'tear', 'lineup', 'split', 'ladder'];
export const placeOf = (world, look, tpl = '') => `${tpl} ${room(world, look, tpl)}`.trim();
const room = (world, look, tpl) => (look === 'paper' || PAPER.includes(tpl) ? 'paper' : TIER.includes(world) ? 'tier' : DIGI.includes(world) ? 'digi' : world === 'snow' ? 'ice' : HEAVY.includes(world) ? 'heavy' : '');
// place can name several, the closest first: 'versus heavy'
const keyOf = (name, place = '') => { for (const p of String(place).split(' ')) if (p && R[`${p}:${name}`]) return `${p}:${name}`; return R[name] ? name : null; };
export const recipe = (name, place = '') => R[keyOf(name, place)] || null;
export const RECIPES = R;

// ---- making them ----------------------------------------------------------------------------------------
const fileOf = (s) => { const m = s.match(/^(\w+) (.+) (\d+)$/); return `${m[1]} - ${m[2]} - ${m[3]}`; };
function parse(line) { return line.split(' + ').map((q) => { const w = q.trim().split(' '), o = { g: 0, r: 1, at: 0, p: 0.05, l: 0.5 }; let n = w.length; while (n && /^(g-?[\d.]+|r[\d.]+|p[\d.]+|l[\d.]+|@[\d.]+)$/.test(w[n - 1])) { const t = w[--n]; o[t[0] === '@' ? 'at' : t[0]] = +t.slice(1); } return { f: fileOf(w.slice(0, n).join(' ')), ...o }; }); }
export const filesIn = () => [...new Set([...Object.values(R).flat().filter((x) => x !== 'seq').flatMap((x) => parse(x).map((q) => q.f)), ...Object.values(TUNED).map((t) => fileOf(t[0])), ...CRANK.map(fileOf)])];
const CRANK = ['DA Digital Click 2', 'DA Digital Click 7', 'KF UI Click 6'];
function take(f) {
  if (!raw.has(f)) raw.set(f, packBytes(f).then((b) => dec.decodeAudioData(b)).then((a) => { const L = a.getChannelData(0), R2 = a.numberOfChannels > 1 ? a.getChannelData(1) : L, w = 240, e = []; for (let i = 0; i + w <= L.length; i += w) { let q = 0; for (let j = i; j < i + w; j++) q += L[j] * L[j] + R2[j] * R2[j]; e.push(Math.sqrt(q / w / 2)); } const top = Math.max(...e), pk = e.indexOf(top); let on = e.findIndex((v) => v > top * 0.03); return { L, R: R2, pk: pk * w, on: Math.max(0, on - 1) * w, top }; }).catch((e) => { raw.delete(f); throw e; }));
  return raw.get(f);
}
const loud = (l, r) => { const w = 1920; let m = 0; for (let i = 0; i + 480 <= l.length; i += 480) { let q = 0; const n = Math.min(w, l.length - i); for (let j = i; j < i + n; j++) q += (l[j] * l[j] + r[j] * r[j]) / 2; m = Math.max(m, q / w); } return Math.sqrt(m); };
// Lay the parts so that every peak falls on its moment, then bring the whole to the level the built-in sound of that name has.
async function build(parts, want, level) {
  const P = await Promise.all(parts.map(async (q) => ({ ...q, s: await take(q.f) }))), J = P.map(({ s, r, p, l, at, g }) => { const pre = Math.min(p * SR, (s.pk - s.on) / r), len = Math.min(l * SR, (s.L.length - s.pk) / r - 1); return { s, r, pre: Math.round(pre), len: Math.round(len), at: Math.round((want + at) * SR), k: 10 ** (g / 20) / s.top }; });
  const lead = Math.max(0, ...J.map((j) => j.pre - j.at)), n = Math.max(...J.map((j) => j.at + j.len)) + lead, l = new Float32Array(n), r = new Float32Array(n);
  for (const j of J) { const a = lead + j.at - j.pre, N = j.pre + j.len, fi = Math.max(72, j.pre * 0.45), fo = Math.max(240, j.len * 0.5); for (let i = 0; i < N; i++) { const x = j.s.pk + (i - j.pre) * j.r, m = Math.floor(x), f = x - m, u = Math.min(1, i / fi), v = Math.min(1, (N - i) / fo), k = j.k * u * u * (3 - 2 * u) * v * v * (3 - 2 * v); if (m < 0 || m + 1 >= j.s.L.length) continue; l[a + i] += (j.s.L[m] * (1 - f) + j.s.L[m + 1] * f) * k; r[a + i] += (j.s.R[m] * (1 - f) + j.s.R[m + 1] * f) * k; } }
  const k = level / (loud(l, r) || 1); let top = 0; for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(l[i]), Math.abs(r[i])); const g = Math.min(k, 1.3 / (top || 1)); for (let i = 0; i < n; i++) { l[i] *= g; r[i] *= g; } return { l, r, lead };
}
// The sound for a cue: { l, r, lead }, lead = samples it starts before the cue. null = not in the pack, use the built-in one.
export async function packSound(name, place = '', turn = 0) {
  if (!(await packReady())) return null; let key, parts, want = PEAK[name] || 0;
  if (name.startsWith('note:')) { const [, inst, deg] = name.split(':'), [f, hz] = TUNED[inst] || TUNED.marimba; key = name; parts = [{ f: fileOf(f), g: 0, r: (659.3 * 2 ** (SCALE[+deg] / 12)) / hz, at: 0, p: 0.03, l: 0.3 }]; }
  else { const L = recipe(name, place); if (!L) return null; const i = turn % L.length; key = `${keyOf(name, place)}/${i}`; parts = L[i] === 'seq' ? Array.from({ length: 12 }, (_, k) => ({ f: fileOf(CRANK[k % 3]), g: -6 + k * 0.5, r: 0.85 + k * 0.045, at: 0.98 * (1 - (1 - k / 11) ** 0.62), p: 0.02, l: 0.09 })) : parse(L[i]); }
  if (!made.has(key)) made.set(key, build(parts, want, (() => { const b = synth(name); return loud(b, b); })()).catch((e) => { made.delete(key); console.warn('pack', name, e.message); return null; })); return made.get(key);
}
