// Which sounds of the Motion Bro pack go where. Only their names are here: the files belong to whoever has the pack and stay in that browser (pack.js).
//
// A key is "place:name", and the closest place wins:
//   fx.coins   a burst flying apart         fall.coins  one of its pieces touching the floor
//   mat.wood   what a prop is made of       bot         a brawler made of metal       out.whip  how a scene ends
//   versus     the template                 heavy       the room the scene is set in
// A plain "name" is used when nothing closer is listed.
//
// Each has a few takes, used in turn so that a repeated movement does not repeat its sound. "A + B" plays two files as one:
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
  clunk: ['KF UI Click 3 p.03 l.25 + DA Book Drop 4 + DA Coin 2 g-5 r.7 l.2 + KF UI Click 9 g-7 r.6 l.1', 'KF UI Click 2 p.03 l.25 + DA Book Drop 2 + DA Coin 1 g-5 r.65 l.2 + KF UI Click 9 g-7 r.65 l.1'],
  boom: ['KF Epic Hit 1 p.03 l.9 + AMZA Kick 6 g-3 l.6', 'KF Epic Hit 2 p.03 l1 + SCH Impact 1 g-1 p.03 l.6', 'AMZA Impact 5 p.03 l1 + AMZA Kick 7 g-3 p.03', 'AMZA Impact 4 p.03 l1 + AMZA Kick 6 g-3 r.9'],
  stamp: [`AMZA Kick 6 r1.1 l.3 + ${BOOK(0, 2)}`, `KF Cyber Impact 11 p.03 l.3 + ${BOOK(0, 4)}`, `AMZA Kick 2 r1.2 l.25 + ${BOOK(0, 5)}`],
  hit: ['AMZA Kick 6 r1.15 l.4 + KF Cyber Impact 5 p.03 l.35', 'SCH Impact 1 g3 r1.15 p.03 l.4 + KF Cyber Impact 5 p.03 l.3 + DA Book Drop 6 r1.1', 'AMZA Kick 1 r1.2 p.03 l.35 + KF Cyber Impact 10 g-2 p.03 l.35 + SCH Impact 1 g2 r1.25 p.03 l.25'],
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
  flash: ['VGT Flash 7 p.03 l.25 + VGT Flash 1 g-2 p.03 l.05', 'VGT Flash 7 r1.15 p.03 l.25 + VGT Flash 6 g-4 p.03 l.12'], dark: ['KF Downer 2 p.05 l1 + KF UI Click 2 g-1 p.03 l.15 + SCH Click 4 g-6 r.8 l.1 + KF Whoosh Soft 1 r.7 p.05 l.7 + SCH Whoosh 1 g-6 r.65 p.05 l.7'], rumble: ['KF Epic Hit 5 p.03 l.8 + VGT Noise 3 g-4 r.6 p.05 l.7 + DA Keyboard 2 g-8 l.5'],
  crackle: ['DA Paper Crumple 2 g-3 r1.35 p.05 l.8 + SCH Click 4 g-2 @.06 + SCH Click 5 g-3 @.19 + SCH Click 2 g-2 r.8 @.33 + SCH Click 3 g-4 @.47', 'DA Paper Crumple 1 g-3 r1.2 p.05 l.7 + SCH Click 3 g-2 @.04 + SCH Click 2 g-3 r.8 @.15 + SCH Click 5 g-2 @.29 + SCH Click 4 g-4 @.44'],
  // paper
  paper: ['DA Paper Turn 1 p.15 l.25', 'DA Paper Turn 3 p.15 l.1', 'DA Paper Turn 2 p.15 l.1 + DA Paper Turn 6 g-3 l.2', 'DA Paper Turn 5 p.12 l.2'],
  tear: ['DA Paper Tear 2 p.3 l.35', 'DA Paper Tear 4 p.17 l.3', 'DA Paper Tear 1 p.2 l.16 + DA Paper Tear 6 g-3 p.3 l.25'],

  // ---- the same movement in another place --------------------------------------------------------------
  // paper style: everything is card, paper and pencil
  'paper:whoosh': ['DA Paper Turn 1 p.4 l.3', 'DA Whoosh 2 p.2 l.2 + DA Paper Turn 7 g-2 p.3 l.2'], 'paper:swoosh': ['DA Paper Turn 3 p.2 l.08', 'DA Paper Turn 2 p.15 l.08', 'DA Paper Turn 5 p.12 l.15'], 'paper:land': ['DA Book Drop 2', 'DA Book Drop 5', 'DA Book Drop 4'], 'paper:tap': ['DA Paper Turn 4', 'DA Paper Turn 6 l.12', 'DA Book Drop 6 r1.3'],
  'paper:stamp': ['DA Book Drop 2 g1 + DA Paper Turn 4 g-5 r.9 l.08 + AMZA Kick 2 g-5 r1.3 l.2', 'DA Book Drop 5 g3 + DA Book Drop 1 g0 + AMZA Kick 3 g-9 r1.3 l.2'], 'paper:slide': ['DA Pencil 5 p.15 l.4', 'DA Pencil 8 p.3 l.12'], 'paper:creak': ['DA Pencil 4 p.05 l.3', 'DA Pencil 7 p.1 l.3'], 'paper:tick': ['DA Pencil 2 l.08', 'DA Pencil 2 r1.35 l.08'], 'paper:party': ['DA Paper Tear 2 p.05 l.3 + DA Paper Crumple 2 p.1 l.7 @.15 + DA Paper Turn 1 g-3 p.1 l.3 @.4'],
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
  'tier:boom': ['KF Cinematic Hit 8 p.12 l1.4 + AMZA Kick 6 l.6 + SCH Impact 1 g-2 p.08 l.6', 'KF Cinematic Hit 5 p.12 l1.4 + AMZA Kick 7 g-1 p.05 l.6 + SCH Impact 5 g-3 p.05 l.4', 'KF Epic Hit 2 p.12 l1.3 + AMZA Kick 6 g-1 l.6 + SCH Impact 5 g-3 p.05 l.4'], 'tier:whoosh': ['KF Whoosh Dramatic 6 p.4 l.4 + SCH Whoosh 5 g-2 p.1 l.35', 'KF Whoosh Soft 6 p.4 l.4 + DA Whoosh Big 1 g-3 p.3 l.2'], 'tier:swoosh': ['DA Whoosh Big 3 r1.2 p.25 l.2', 'DA Whoosh Big 6 r1.2 p.25 l.2'], 'tier:land': [`KF Epic Hit 7 p.05 l.4 + AMZA Kick 6 g-2 l.4 + ${BOOK(-3, 2)}`], 'tier:stamp': ['KF Epic Hit 2 p.1 l.6 + AMZA Kick 6 g-1 l.4', 'SCH Impact 5 p.08 l.4 + AMZA Kick 1 g-1 p.06 l.4 + SCH Impact 1 g1 r1.1 p.03 l.35 + DA Book Drop 5'],
  'tier:number': ['KF Epic Hit 7 g-1 @.16 l.4 + AMZA Kick 6 g-1 @.16 l.4 + SCH Button 4 g-3 @.155 l.3 + DA Whoosh 2 g-6 p.12 l.08 @.05'], 'tier:riser': ['KF Transforming 1 r1.4 p1.1 l.05 + SCH Cyber Rise 7 g1 r.65 p.8 l.1'], 'tier:hit': ['KF Epic Hit 2 p.1 l.7 + AMZA Kick 6 g-1 l.4 + KF Cyber Impact 5 g-1 p.08 l.35'],


  // ---- effects: the moment they fly apart ------------------------------------------------------------------
  // stone, wood, metal: heavy at first, then the grit
  'fx.rocks:thud': ['KF Epic Hit 7 p.03 l.25 + DA Book Drop 4 g-2 r.8 + DA Keyboard 3 g-5 l.3 @.02 + DA Paper Crumple 1 g-5 p.04 l.4', 'KF Cyber Impact 12 p.03 l.3 + DA Book Drop 2 g-2 r.75 + DA Keyboard 4 g-6 l.3 @.03 + DA Paper Crumple 3 g-7 r.8 p.04 l.5'],
  'fx.debris:thud': ['KF Cyber Impact 14 p.03 l.25 + DA Book Drop 5 g-1 r.9 @.03 + DA Keyboard 1 g-6 l.2 @.06 + DA Paper Crumple 2 g-7 p.04 l.4', 'KF Cyber Impact 5 p.03 l.25 + DA Book Drop 3 g-1 r.85 @.02 + DA Keyboard 4 g-6 l.3 @.05 + DA Paper Crumple 1 g-7 p.04 l.35'],
  'fx.sticks:tap': ['DA Book Drop 1 r1.5 + KF UI Click 9 g-5 r1.1 l.06 + DA Book Drop 3 g-1 r1.7 @.05 + DA Book Drop 6 g-2 r1.6 @.1 + DA Digital Click 6 g-7 r1.3 @.15 + SCH Whoosh 7 g-9 p.05 l.15'],
  'fx.bolts:coin': ['DA Coin 2 r.75 l.3 + KF Cyber Impact 12 g-3 p.03 l.15 + DA Coin 1 g-1 r.85 @.04 l.25 + KF UI Click 1 g-7 @.07 + DA Coin 2 g-3 @.11 l.3', 'DA Coin 1 r.7 l.3 + KF UI Click 3 g-2 p.03 l.15 + DA Coin 2 g-1 r.9 @.05 l.25 + DA Digital Click 4 g-6 @.08 + DA Coin 1 g-3 r1.1 @.13 l.3'],
  'fx.spikes:swoosh': ['SCH Whoosh Fast 2 r1.3 p.05 l.1 + SCH Whoosh 7 g-2 r1.5 p.04 l.12 @.04 + DA Whoosh 2 g-2 r1.7 p.05 l.12 @.08 + DA Coin 5 g-14 r2 l.1 @.02', 'SCH Whoosh 7 r1.35 p.05 l.12 + SCH Whoosh Fast 2 g-1 r1.5 p.04 l.1 @.05 + SCH Whoosh 5 g-4 r1.7 p.04 l.15 @.09 + DA Coin 1 g-14 r2 l.1 @.02'],
  // coins, gems and glass
  'fx.coins:coin': ['DA Coin 1 l.4 + DA Coin 2 g-1 r1.1 @.035 l.4 + DA Coin 3 g-2 @.08 l.5 + DA Coin 1 g-2 r1.2 @.13 l.3 + DA Coin 5 g-4 r.9 @.18 l.6', 'DA Coin 2 l.4 + DA Coin 1 g-1 r1.15 @.04 l.4 + DA Coin 5 g-3 @.08 l.6 + DA Coin 2 g-2 r1.25 @.12 l.3 + DA Coin 3 g-3 r.9 @.17 l.5'],
  'fx.gems:sparkle': ['DA Bells 4 r.95 l.3 + DA Bells 2 g-2 r1.4 @.05 l.1 + DA Chimes 2 g-1 p.06 l.6 @.08 + SCH Button 4 g-8 r1.5 @.02 l.3', 'DA Bells 4 r1.15 l.3 + DA Bells 3 g-4 r.85 @.05 l.3 + DA Chimes 2 g-1 r1.2 p.06 l.6 @.09 + SCH Button 3 g-9 r1.5 @.02 l.3'],
  'fx.crystals:sparkle': ['DA Bells 2 r1.15 l.15 + DA Coin 5 g-3 r1.15 l.6 + DA Bells 3 g-5 r.9 @.05 l.3 + DA Chimes 2 g-5 p.06 l.5 @.1', 'DA Bells 4 r1.25 l.25 + DA Coin 3 g-3 r1.2 l.6 + DA Bells 2 g-4 r1.5 @.06 l.1 + DA Chimes 2 g-6 r1.15 p.06 l.5 @.12'],
  'fx.stars:sparkle': ['SCH Button 4 g-2 r1.33 l.25 + DA Chimes 2 p.06 l.6 @.04 + DA Bells 2 g-6 r1.9 @.07 l.08', 'SCH Button 4 g-2 r1.5 l.25 + DA Chimes 1 g1 r1.2 p.06 l.8 @.04 + DA Bells 2 g-6 r1.7 @.08 l.08'],
  // paper, leaves and wings
  'fx.petals:paper': ['DA Paper Turn 1 r1.15 p.05 l.3 + SCH Whoosh 2 g-4 r1.4 p.05 l.45 + DA Paper Turn 5 g-4 r1.3 p.04 l.12 @.09 + DA Chimes 2 g-11 p.05 l.5 @.12', 'DA Paper Turn 7 r1.2 p.05 l.25 + KF Whoosh Soft 6 g-3 r1.3 p.05 l.45 + DA Paper Turn 1 g-4 r1.4 p.04 l.25 @.1 + DA Chimes 1 g-12 r1.2 p.05 l.7 @.12'],
  'fx.leaves:paper': ['DA Paper Crumple 2 r1.15 p.04 l.5 + DA Paper Turn 5 g-2 r1.2 p.04 l.15 @.06 + DA Paper Turn 1 g-4 r1.3 p.04 l.3 @.13', 'DA Paper Crumple 3 r1.1 p.04 l.5 + DA Paper Turn 8 g-3 r1.2 p.04 l.6 + DA Paper Turn 5 g-3 r1.35 p.04 l.15 @.07 + DA Paper Turn 7 g-4 r1.3 p.04 l.25 @.14'],
  'fx.cards:paper': ['DA Paper Turn 6 r1.5 l.05 + DA Paper Turn 4 r1.5 @.045 l.05 + DA Paper Turn 6 g-1 r1.6 @.09 l.05 + DA Paper Turn 4 g-1 r1.65 @.13 l.05 + DA Paper Turn 6 g-2 r1.75 @.17 l.05 + DA Paper Turn 4 g-3 r1.8 @.21 l.08 + SCH Whoosh 7 g-8 r1.2 p.05 l.3'],
  'fx.scraps:paper': ['DA Paper Tear 2 p.04 l.3 + DA Paper Crumple 2 g-2 p.06 l.6 @.1 + DA Paper Turn 1 g-4 p.06 l.25 @.28', 'DA Paper Tear 4 p.04 l.3 + DA Paper Crumple 3 g-4 p.06 l.7 @.1 + DA Paper Turn 7 g-4 p.06 l.25 @.25'],
  'fx.bats:swoosh': ['DA Paper Turn 3 r.75 p.04 l.06 + DA Paper Turn 2 g-1 r.8 p.04 l.06 @.09 + DA Paper Turn 3 g-2 r.85 p.04 l.06 @.17 + DA Paper Turn 2 g-4 r.9 p.04 l.06 @.25 + DA Paper Turn 3 g-6 p.04 l.06 @.33 + SCH Whoosh 5 g-6 r.9 p.05 l.4', 'DA Paper Turn 5 r.8 p.04 l.06 + DA Paper Turn 4 g1 r.75 p.04 l.06 @.08 + DA Paper Turn 5 g-2 r.9 p.04 l.06 @.16 + DA Paper Turn 4 g-3 r.85 p.04 l.06 @.24 + DA Paper Turn 5 g-6 r1.05 p.04 l.06 @.32 + SCH Whoosh 7 g-6 r.8 p.05 l.35'],
  // round and playful
  'fx.bubbles:pop': ['DA Pop 4 r.9 + DA Pop 7 g-3 r1.1 @.06 + DA Pop 5 g-2 r1.5 @.11 + DA Pop 2 g-3 r1.7 @.17 + DA Pop 7 g-5 r1.55 @.24 + DA Pop 5 g-6 r2.1 @.33 + DA Pop 2 g-8 r2.2 @.45', 'DA Pop 2 r.85 + DA Pop 5 g-2 r1.3 @.05 + DA Pop 7 g-4 r1.25 @.12 + DA Pop 4 g-3 r1.6 @.18 + DA Pop 5 g-5 r1.9 @.26 + DA Pop 7 g-7 r1.8 @.36 + DA Pop 5 g-9 r2.4 @.49'],
  'fx.popcorns:pop': ['DA Pop 3 + DA Pop 1 g-1 r1.15 @.05 + DA Pop 6 g-1 r1.4 @.09 + DA Pop 3 g-2 r1.2 @.15 + DA Paper Crumple 2 g-9 r1.3 p.05 l.4 + DA Pop 1 g-3 r1.35 @.22 + DA Pop 6 g-4 r1.5 @.31 + DA Pop 3 g-6 r1.3 @.43'],
  'fx.hearts:pop': ['DA Pop 4 r.85 + DA Pop 5 g-1 r1.12 @.1 + SCH Button 1 g-8 r.78 @.1 l.3', 'DA Pop 5 r.9 + DA Pop 5 g-1 r1.2 @.1 + SCH Button 3 g-9 r.7 @.1 l.3'],
  'fx.candies:bells': ['DA Pop 3 r1.25 + DA Pop 6 g-1 r1.7 @.045 + DA Bells 2 g-5 r1.1 @.05 l.1 + DA Pop 3 g-2 r1.6 @.09 + DA Pop 6 g-3 r2 @.14 + DA Bells 2 g-7 r1.5 @.15 l.12'],
  'fx.notes:sparkle': ['DA Pop 7 g1 + DA Pop 7 r1.26 @.07 + DA Pop 7 r1.5 @.14 + DA Pop 7 r2 @.21 + SCH Button 4 g-5 r1.69 @.21 l.4', 'SCH Button 1 g-1 l.25 + SCH Button 1 g-1 r1.2 @.08 l.25 + SCH Button 1 r1.5 @.16 l.3 + SCH Button 1 g-3 r2 @.24 l.4', 'DA Pop 7 g1 r1.5 + DA Pop 7 r1.26 @.07 + DA Pop 7 r1.5 @.14 + DA Pop 7 r1.89 @.21 + SCH Button 4 g-5 r1.6 @.21 l.4'],
  'fx.pixels:coin': ['KF UI Click 10 p.03 l.06 + KF UI Click 10 g-1 r1.335 @.06 p.03 l.06 + KF UI Click 10 r1.5 @.12 p.03 l.06 + KF UI Click 10 g-1 r2 @.18 p.03 l.17', 'DA Digital Click 8 l.05 + DA Digital Click 8 g-1 r1.26 @.055 l.05 + DA Digital Click 8 r1.5 @.11 l.05 + DA Digital Click 8 g-1 r1.89 @.165 l.15'],
  // water, snow and ice
  'fx.splash:spray': ['SCH Whoosh 4 p.04 l.35 + DA Pop 4 g-2 r.75 @.01 + DA Pop 5 g-4 r1.4 @.08 + DA Pop 2 g-5 r1.6 @.14 + DA Pop 5 g-7 r1.9 @.21', 'SCH Whoosh 6 r1.2 p.04 l.35 + DA Pop 2 g-2 r.7 @.01 + DA Pop 7 g-5 r1.2 @.07 + DA Pop 5 g-5 r1.6 @.15 + DA Pop 7 g-8 r1.6 @.23'],
  'fx.snowballs:land': ['DA Paper Crumple 2 r.85 p.03 l.16 + AMZA Kick 3 g-3 l.25 + DA Paper Crumple 3 g-3 r.8 p.03 l.14 @.07 + DA Paper Crumple 1 g-5 r.9 p.03 l.12 @.14'],
  'fx.freeze:spray': ['DA Paper Crumple 3 r1.4 p.08 l.45 + DA Coin 5 g-3 r1.5 @.03 l.6 + DA Chimes 2 g-2 r1.2 p.1 l.5 @.12 + SCH Stretch 4 g-6 r1.6 p.1 l.3 @.05'],
  // fire and light
  'fx.explosion:boom': ['KF Cinematic Hit 5 p.03 l1.2 + SCH Impact 1 p.03 l.7 + VGT Noise 3 g-8 p.03 l.5 + DA Paper Crumple 3 g-10 p.03 l.7', 'KF Epic Hit 1 p.03 l1 + SCH Impact 1 g-1 r.9 p.03 l.7 + VGT Noise 3 g-8 r.9 p.03 l.5 + DA Paper Crumple 1 g-10 p.03 l.6'],
  'fx.sparks:zap': ['VGT Roughly 1 p.02 l.25 + KF UI Glitch 1 g-6 p.03 l.15', 'VGT Bad Signal 3 p.03 l.1 + VGT Roughly 1 g-3 r1.15 @.04 l.25'],
  'fx.slash:dash': ['SCH Whoosh Fast 2 p.08 l.15 + DA Coin 5 g-5 r1.7 l.35 + DA Coin 3 g-8 r1.9 l.3 @.02', 'SCH Whoosh Fast 2 r1.25 p.06 l.12 + SCH Whoosh Fast 6 g-3 p.05 l.15 + DA Coin 1 g-5 r1.8 l.35', 'SCH Whoosh 7 r1.2 p.08 l.2 + DA Coin 2 g-5 r1.6 l.4 + DA Coin 5 g-8 r2 l.4 @.03'],
  'fx.speedlines:swoosh': ['DA Whoosh 2 r1.25 p.08 l.35 + SCH Whoosh Fast 2 g-1 r1.1 p.08 l.15 + SCH Whoosh 5 g-4 r1.3 @.16 p.08 l.35', 'SCH Whoosh 5 r1.1 p.08 l.4 + SCH Whoosh Fast 6 g-1 p.05 l.15 + DA Whoosh 3 g-3 r1.2 @.16 p.08 l.2'],
  'fx.zoom:swoosh': ['SCH Whoosh Fast 6 p.05 l.15 + SCH Whoosh 7 g-2 p.07 l.15', 'SCH Whoosh Fast 2 p.07 l.12 + SCH Whoosh Fast 5 g-2 p.07 l.12'],
  // the heavy switch of a stage lamp
  'fx.spotlight:tick': ['KF UI Click 2 p.03 l.3 + SCH Click 4 g-2 r.8 l.1 + KF UI Click 9 g-6 r.6 l.1 + KF UI Click 3 g-2 r.7 p.03 l.3 @.05 + SCH Click 3 g-5 r.7 @.05 + AMZA Kick 2 g-6 l.2'],
  // air: what a hit pushes away
  'fx.smoke:spray': ['SCH Whoosh 6 r.85 p.05 l.45 + KF Whoosh Soft 1 g-4 r1.2 p.05 l.3', 'SCH Whoosh 5 r.8 p.05 l.45 + KF Whoosh Soft 6 g-4 r1.1 p.05 l.3'], 'fx.shockwave:spray': ['SCH Subdrop 1 p.03 l.5 + KF Whoosh Soft 6 g-1 r1.2 p.05 l.5 + SCH Whoosh 6 g-5 p.05 l.4'],
  'fx.cloud:swoosh': ['KF Whoosh Soft 6 r1.3 p.18 l.2 + SCH Whoosh 1 g-4 r1.1 p.18 l.2'], 'fx.cloud:spray': ['KF Whoosh Soft 6 p.12 l.7 + SCH Whoosh 1 g-3 r.85 p.12 l.6'], 'fx.cloudring:spray': ['KF Whoosh Soft 3 r1.2 p.12 l.25 + SCH Whoosh 5 g-5 r.9 p.1 l.35'], 'fx.cloudfloor:spray': ['KF Whoosh Soft 6 r.85 p.15 l.6', 'KF Whoosh Soft 1 r.9 p.15 l.3 + SCH Whoosh 1 g-5 r.8 p.15 l.5'],

  // ---- their pieces touching the floor: short and dry ----------------------------------------------------------
  'fall.rocks:tap': ['DA Book Drop 6 r.85 + DA Keyboard 5 g-2 r1.3 l.08 + DA Paper Crumple 1 g-6 r.9 p.01 l.05', 'DA Book Drop 1 r1.1 + DA Digital Click 4 g-4 r.8 l.05', 'DA Book Drop 6 r1.05 + DA Keyboard 6 g-2 r1.2 l.08', 'DA Book Drop 4 r1.25 + DA Keyboard 7 g-2 r1.2 l.07'],
  'fall.debris:tap': ['DA Book Drop 6', 'DA Book Drop 4 r1.35', 'DA Book Drop 1 r1.25', 'DA Keyboard 5 r1.1 l.06 + DA Book Drop 3 g-2 r1.4'], 'fall.sticks:tap': ['KF UI Click 9 r1.1 l.07 + DA Book Drop 6 g-2 r1.4', 'DA Digital Click 6 r1.2 + DA Book Drop 3 g-3 r1.5', 'KF UI Click 9 r1.25 l.07 + DA Book Drop 1 g-2 r1.5'],
  'fall.bolts:coin': ['DA Coin 2 r1.05 l.15', 'DA Coin 1 r.95 l.15', 'DA Coin 2 r.85 l.15', 'DA Coin 1 r1.2 l.12'], 'fall.coins:coin': ['DA Coin 1 r1.1 l.2', 'DA Coin 2 r1.2 l.2', 'DA Coin 1 r.95 l.2', 'DA Coin 2 r1.35 l.15', 'DA Coin 1 r1.25 l.2'], 'fall.bells:coin': ['DA Bells 4 r1.1 l.2 + DA Bells 2 g-4 @.02 l.1', 'DA Bells 2 l.1 + DA Bells 3 g-6 r.7 @.02 l.15', 'DA Bells 4 r.9 l.2 + DA Bells 2 g-4 r1.2 @.02 l.1'],
  'fall.gems:coin': ['DA Bells 4 r.9 l.12', 'DA Bells 2 r1.25 l.08', 'DA Bells 4 r1.2 l.12', 'DA Bells 3 r.75 l.12'], 'fall.crystals:coin': ['DA Bells 2 r1.4 l.08', 'DA Bells 3 r.8 l.12', 'DA Bells 2 r1.7 l.08', 'DA Bells 4 r1.1 l.1'],
  'fall.snowballs:step': ['DA Paper Crumple 2 p.02 l.07 + AMZA Kick 3 g-8 l.1', 'DA Paper Crumple 3 r.9 p.02 l.07 + AMZA Kick 3 g-8 l.1', 'DA Paper Crumple 1 r.85 p.02 l.07 + AMZA Kick 3 g-8 l.1'], 'fall.candies:tap': ['DA Pop 3 r1.5', 'DA Pop 6 r1.9', 'DA Pop 1 r1.7', 'DA Pop 3 r1.9'],
  'fall.popcorns:tick': ['DA Pop 6 r2.2 l.04', 'DA Pop 1 r2.3 l.04', 'DA Pop 3 r2.2 l.04'], 'fall.pixels:tick': ['DA Digital Click 3 l.06', 'DA Digital Click 10 l.06', 'DA Digital Click 2 r1.3 l.05'], 'fall.splash:tick': ['DA Pop 5 r1.8 l.04', 'DA Pop 2 r2 l.04', 'DA Pop 7 r1.6 l.04'],

  // ---- props: what they are made of ---------------------------------------------------------------------------
  'mat.wood:land': ['DA Book Drop 4 r.8 + KF UI Click 9 g-6 r.7 l.1 + AMZA Kick 2 g-2 l.25', 'DA Book Drop 1 r.75 + DA Digital Click 6 g-7 r.7 + AMZA Kick 4 g-3 r1.4 l.25', 'DA Book Drop 2 r.85 + KF UI Click 9 g-7 r.6 l.1 + AMZA Kick 3 g-3 l.25'], 'mat.wood:tap': ['DA Book Drop 6 + KF UI Click 9 g-7 r.9 l.06', 'DA Book Drop 1 r1.15 + DA Digital Click 6 g-6 r.85', 'DA Book Drop 3 r1.1 + KF UI Click 9 g-4 r.8 l.06'],
  'mat.metal:land': ['KF Cyber Impact 12 p.03 l.3 + DA Coin 2 g-5 r.5 l.5 + DA Book Drop 2 g-3', 'KF Cyber Impact 11 p.03 l.3 + DA Coin 1 g-5 r.5 l.5 + DA Book Drop 5 g-3'], 'mat.metal:tap': ['DA Coin 2 g-2 r.65 l.2 + DA Book Drop 6', 'DA Coin 1 g-2 r.6 l.2 + DA Book Drop 1 r1.2'],
  'mat.stone:land': ['KF Epic Hit 7 p.03 l.3 + DA Book Drop 2 g-1 r.75 + DA Paper Crumple 1 g-9 p.03 l.25', 'KF Hit Signal 2 l.3 + DA Book Drop 5 g-1 r.75 + DA Paper Crumple 3 g-11 p.03 l.25'], 'mat.stone:tap': ['DA Book Drop 6 r.8 + DA Keyboard 5 g-3 r1.2 l.08 + DA Digital Click 4 g-9 r.7 l.04', 'DA Book Drop 1 r.95 + DA Keyboard 7 g-3 r1.1 l.08'],
  'mat.glass:land': ['DA Bells 2 g-2 r.85 l.15 + DA Coin 5 g-7 r1.2 l.4 + DA Book Drop 6 + AMZA Kick 3 g-6 l.15', 'DA Bells 4 g-2 r.75 l.25 + DA Coin 3 g-8 r1.1 l.4 + DA Book Drop 1 + AMZA Kick 3 g-6 l.15'], 'mat.glass:tap': ['DA Bells 2 g-2 r1.15 l.1 + DA Book Drop 6 g-2 r1.3', 'DA Bells 4 g-3 r.95 l.12 + DA Book Drop 1 g-2 r1.4'],
  'mat.soft:land': ['DA Paper Turn 8 r.9 p.03 l.25 + AMZA Kick 3 g-2 l.2 + DA Pop 4 g-8 r.6', 'DA Paper Crumple 2 g-3 p.03 l.15 + AMZA Kick 2 g-2 l.2 + DA Pop 4 g-8 r.55'], 'mat.soft:tap': ['DA Pop 4 r.65 + DA Paper Turn 4 g-6', 'DA Pop 2 r.65 + DA Paper Turn 8 g-7 p.03 l.1'],
  'mat.rubber:land': ['DA Pop 4 r.55 + AMZA Kick 3 g-1 l.2 + DA Book Drop 6 g-5', 'DA Pop 2 r.55 + AMZA Kick 4 g-1 r1.5 l.2 + DA Book Drop 3 g-5'], 'mat.rubber:tap': ['DA Pop 4 r.8', 'DA Pop 2 r.8', 'DA Pop 8 r.7'],
  'mat.coin:land': ['DA Coin 3 l.6 + DA Coin 1 g-2 r.9 @.03 l.4 + DA Book Drop 6', 'DA Coin 5 l.6 + DA Coin 2 g-2 r.9 @.03 l.4 + DA Book Drop 1'], 'mat.coin:tap': ['DA Coin 1 l.2', 'DA Coin 2 r1.1 l.2'],
  // the far page of the pop-up book swinging up
  'mat.book:paper': ['DA Paper Turn 1 g-1 r.75 p.2 l.3 + DA Paper Turn 7 r.75 @.12 p.2 l.3 + DA Pencil 4 g-10 r.7 p.05 l.25'],
  // robots: metal feet, a little rattle
  'bot:land': ['KF Cyber Impact 12 p.03 l.35 + DA Coin 2 g-9 r.45 l.4 + DA Book Drop 2 g-2', 'KF Cyber Impact 11 p.03 l.35 + DA Coin 1 g-9 r.45 l.4 + DA Book Drop 5 g-2', 'KF Cyber Impact 13 p.03 l.3 + DA Keyboard 6 g-5 l.2 + DA Book Drop 4 g-2'], 'bot:thud': ['KF Epic Hit 9 p.03 l.6 + KF Cyber Impact 5 p.03 l.35 + DA Coin 2 g-10 r.4 l.5 + DA Book Drop 2 g-3', 'KF Hit Signal 1 l.5 + KF Cyber Impact 10 p.03 l.35 + DA Coin 1 g-10 r.4 l.5 + DA Book Drop 5 g-3'],
  'bot:step': ['DA Keyboard 5 r.9 l.1 + DA Book Drop 6 g-3', 'DA Keyboard 6 r.9 l.1 + DA Book Drop 1 g-3 r1.2', 'DA Keyboard 7 r.9 l.1 + DA Book Drop 3 g-3 r1.2'], 'bot:tap': ['DA Keyboard 5 l.1 + DA Digital Click 7 g-6', 'DA Keyboard 6 l.1 + DA Digital Click 2 g-6'],
  // a speech bubble when its line is spoken: a lip smack in front of the voice
  'bubble:pop': ['DA Pop 3 r1.1', 'DA Pop 1 r1.2', 'DA Pop 2 r1.3', 'DA Pop 3 r1.3'],
  // a sign that hops: one note higher with each step
  'hop:tap': ['DA Pop 5 + DA Book Drop 6 g-8', 'DA Pop 5 r1.12 + DA Book Drop 6 g-8', 'DA Pop 5 r1.26 + DA Book Drop 6 g-8', 'DA Pop 5 r1.5 + DA Book Drop 6 g-8', 'DA Pop 5 r1.68 + DA Book Drop 6 g-8'],

  // ---- the way a scene ends -------------------------------------------------------------------------------------
  'out.whip:swoosh': ['SCH Whoosh Fast 2 p.15 l.14 + SCH Whoosh 7 g-2 r1.1 p.08 l.18 + DA Whoosh 3 g-2 p.16 l.12', 'SCH Whoosh 5 r1.4 p.1 l.2 + SCH Whoosh Fast 6 g-2 p.05 l.15 + DA Whoosh 2 g-2 r1.2 p.16 l.12'], 'out.wipe:swoosh': ['DA Whoosh 2 p.17 l.18 + DA Paper Turn 7 g-6 p.15 l.12', 'DA Whoosh 3 p.17 l.15 + SCH Whoosh 1 g-4 r1.4 p.17 l.2'],
  'out.zoomflash:swoosh': ['DA Whoosh 3 r1.1 p.2 l.08 + VGT Flash 7 g-1 p.06 l.3 @.04 + AMZA Kick 2 g-4 l.2 @.04'], 'out.iris:swoosh': ['DA Whoosh 3 r.8 p.17 l.15 + DA Pop 4 g-4 r.7 @.17'], 'out.sheet:paper': ['DA Paper Turn 1 p.12 l.35 + DA Paper Turn 7 g-2 r.85 p.12 l.3 + DA Whoosh 2 g-5 p.12 l.2', 'DA Paper Turn 5 g-1 r.8 p.12 l.25 + DA Paper Turn 1 g-1 r.9 p.12 l.35 + DA Whoosh 3 g-5 p.12 l.15'],

  // ---- the template's own subject ------------------------------------------------------------------------
  // a blade: quick air with a bright metal edge, and the cut itself is a tear
  'slash:dash': ['SCH Whoosh Fast 2 p.15 l.15 + DA Coin 5 g-5 r1.7 l.35 + DA Coin 3 g-8 r1.9 l.3 @.02', 'SCH Whoosh Fast 6 p.15 l.15 + DA Coin 1 g-5 r1.8 l.35 + SCH Whoosh Fast 5 g-3 p.15', 'SCH Whoosh 7 r1.2 p.12 l.2 + DA Coin 2 g-5 r1.6 l.4 + DA Coin 5 g-8 r2 l.4 @.03'],
  'slash:boom': ['KF Cyber Impact 5 p.03 l.5 + AMZA Kick 6 l.5 + DA Paper Tear 2 g-3 p.03 l.35 + DA Coin 5 g-9 r1.4 l.8'],
  // two sides running into each other
  'versus:hit': ['KF Epic Hit 2 p.03 l.9 + SCH Impact 1 r1.1 p.03 l.5 + KF Cyber Impact 5 g1 p.03 l.4 + DA Coin 5 g-9 r.8 l.8'], 'versus:charge': ['KF Whoosh Dramatic 6 p.46 l.06 + DA Whoosh Big 6 g-2 p.46 l.06'],
  // clouds and wind: soft, no metal
  'cloud:boom': ['KF Epic Hit 2 g-1 p.03 l.7 + AMZA Kick 6 g-3 l.5 + SCH Whoosh 5 g-2 p.03 l.5', 'KF Epic Hit 1 g-2 p.03 l.9 + SCH Whoosh 5 p.03 l.5'],
  // the explosion the ground shakes from
  'blast:boom': ['KF Cinematic Hit 5 p.03 l1.4 + SCH Impact 1 p.03 l.8 + KF Epic Hit 1 g-1 p.03 l1 + DA Paper Crumple 3 g-9 p.03 l.7'],
  // something hidden: quiet and close
  'tease:swoosh': ['KF Whoosh Soft 6 r1.2 p.17 l.2', 'KF Whoosh Soft 3 r1.2 p.17 l.2', 'DA Whoosh 3 r.9 p.17 l.2'],
  // the countdown of the quiz: a dry clock, not a bubble
  'voicequiz:pop': ['KF UI Click 9 r.9 l.1 + AMZA Kick 2 g-4 r1.4 l.18 + SCH Button 2 g-6 l.12'],

  'tier:thunder': ['KF Cinematic Hit 5 p.1 l1.5 + SCH Impact 4 p.1 l1.5 + VGT TV 5 g-6 p.03 l.2'],
};
// Lettering: one small tuned sound per letter, up the scale. [file, its own pitch in Hz]
export const TUNED = { marimba: ['DA Pop 7', 1119], kalimba: ['DA Pop 5', 721], steel: ['SCH Button 1', 1043], glass: ['DA Bells 2', 1189], chip: ['KF UI Click 10', 873], pluck: ['DA Pop 8', 756], vibes: ['SCH Button 4', 1324] }, SCALE = [0, 2, 4, 7, 9, 12, 14, 16];
// The clicks of a spring being wound.
export const CRANK = ['DA Digital Click 2', 'DA Digital Click 7', 'KF UI Click 6'];

// Seconds from the cue to the loudest moment. A fall or a charge dies just before the contact, so the hit starts from near silence. Contacts are 0: the peak of the file lands on the frame of the touch.
const PEAK = { whoosh: 0.26, swoosh: 0.17, fall: 0.36, dash: 0.15, slide: 0.12, skid: 0.16, roll: 0.3, spin: 0.25, creak: 0.12, tension: 0.68, inhale: 0.76, riser: 0.98, charge: 0.4, swirl: 1.1, spray: 0.18, paper: 0.12, tear: 0.24, crack: 0.35, sparkle: 0.15,
  'fx.cloud:swoosh': 0.18, 'fx.cloud:spray': 0.12, 'fx.cloudring:spray': 0.12, 'fx.cloudfloor:spray': 0.15, 'fx.freeze:spray': 0.08, 'fx.slash:dash': 0.08, 'fx.speedlines:swoosh': 0.08, 'fx.zoom:swoosh': 0.07, 'out.zoomflash:swoosh': 0.2, 'mat.book:paper': 0.2 };
// A burst leaves at full speed, so its sound starts on the frame.
export const peakOf = (key, name) => PEAK[key] ?? (/^(fx|fall)\./.test(key) ? 0 : PEAK[name] ?? 0);

// ---- where a sound is ------------------------------------------------------------------------------------
const DIGI = ['arcade', 'space', 'city', 'cinema'], HEAVY = ['mine', 'workshop', 'volcano', 'castle', 'arena', 'ring', 'egypt'], TIER = ['bronze', 'silver', 'gold', 'diamond', 'mythic', 'legendary', 'masters', 'pro'], PAPER = ['popup', 'tear', 'lineup', 'split', 'ladder'];
const room = (world, look, tpl) => (look === 'paper' || PAPER.includes(tpl) ? 'paper' : TIER.includes(world) ? 'tier' : DIGI.includes(world) ? 'digi' : world === 'snow' ? 'ice' : HEAVY.includes(world) ? 'heavy' : '');
const MADE_OF = Object.fromEntries(Object.entries({
  'mat.wood': 'jackbox crate barrel sign podium block tnt dynamite wheel deadtree coffin log clapper bamboo blossom chest palm drum maracas skull bigtree saloon mineshaft ship torii swamphut fiesta',
  'mat.metal': 'minecart pickaxe lantern gear toolbox anchor dumbbell hydrant streetlight trash can trophy bomb shield boltsign brazier chevron mic torch rocket ringropes',
  'mat.stone': 'rock tombstone grave stonelantern column urn pot crater coral meteor rockarch crypt castle pyramid volcano lighthouse seabed',
  'mat.glass': 'gem star crystal orb potion iceblock lollipop candycane portal igloo',
  'mat.soft': 'hay cactus pumpkin snowman bush shroom flower beehive donut heart cloudlet pine candles umbrella banner bigshroom greenhouse cakecastle bigtop',
  'mat.rubber': 'tire sportball cone balloons', 'mat.coin': 'coin goldpile', 'mat.book': 'popbook',
  paper: 'giftbox books popcorn tearsheet chart panel', digi: 'cabinet pixel speaker camera tv ufo arcadegate concert cinema scoreboard cityblock garage',
}).flatMap(([m, l]) => l.split(' ').map((t) => [t, m])));
const BOTS = ['barley', 'tick', '8bit', 'rico', 'darryl', 'carl', 'stu', 'nani', 'larry', 'lawrie', 'sprout', 'lou', 'rt', 'surge', 'ash', 'bolt'];
// What makes the sound. In paper style everybody and everything is cut from card, so only effects keep their own.
export const madeOf = (o) => (o.brawler ? (BOTS.includes(o.brawler) ? 'bot' : '') : MADE_OF[o.type] || '');
export const placeOf = (world, look, tpl = '', el = '') => { const r = room(world, look, tpl), own = r === 'paper' && !/^(fx|fall|out|hop|bubble|mat\.book)/.test(el) ? '' : el; return `${own} ${tpl} ${r}`.trim().replace(/ +/g, ' '); };
// place can name several, the closest first: 'mat.wood versus heavy'. Wood that stops skidding or is stamped down sounds like wood set down.
const LIKE = { clunk: 'land', stamp: 'land', thud: 'land', slap: 'land' };
export const keyOf = (name, place = '') => { for (const p of String(place).split(' ')) { if (p && R[`${p}:${name}`]) return `${p}:${name}`; if (p.startsWith('mat.') && LIKE[name] && R[`${p}:${LIKE[name]}`]) return `${p}:${LIKE[name]}`; } return R[name] ? name : null; };
export const RECIPES = R;
