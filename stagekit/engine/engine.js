// Renderer: builds scenes on demand, draws any moment of the timeline, and answers "what is under this pixel".
import * as THREE from 'three';
import { clamp, E, ease, lerp, lerp3, hash } from './util.js';
import { xform, spring } from './motion.js';
import { makeKit, buildStage } from './stage.js';
import * as helpers from './stage.js';
import { buildPaperStage } from './papercraft.js';
import { PROPS } from './props.js';
import { buildActor, quality } from './actors.js';
import { buildText, drawCaptions } from './text.js';
import { buildFx, screenFx } from './fx.js';
import { dress, floorTex } from './dress.js';
import { worldOf } from './worlds.js';

export const SHOTS = { hero: [[0, 1.4, 7.4], [0, 1.68, 0], 40], medium: [[0, 1.6, 5.4], [0, 1.6, 0], 40], close: [[0, 1.85, 3.7], [0, 1.8, 0], 40], face: [[0, 1.95, 2.6], [0, 1.9, 0], 40], wide: [[0, 2.9, 10.4], [0, 1.5, 0], 42], top: [[-1.6, 7.6, 8.2], [0, 0, -0.6], 40], low: [[0.6, 0.45, 6.1], [0, 1.9, 0], 42], prop: [[1.5, 2.05, 5.0], [0.15, 0.95, -0.4], 38], duo: [[0, 1.5, 8.6], [0, 1.75, 0], 40], left: [[-3.6, 1.7, 6.2], [0, 1.45, 0], 40], right: [[3.6, 1.7, 6.2], [0, 1.45, 0], 40], ground: [[0, 2.7, 5.6], [0, 0.2, -1], 40] };
export const LOOK = { exposure: 1, contrast: 1, saturation: 1.1, temp: 0, vignette: 0.42, bloom: 0.42, grain: 0, chroma: 0, pixel: 0, halftone: 0, scan: 0, poster: 0, shake: 1, motion: 0.5 };
const texCache = new Map();
export const resolver = { url: async (u) => u }; // the app turns "file:id" into an object URL
export function loadTexture(url) {
  if (!texCache.has(url)) texCache.set(url, resolver.url(url).then((u) => { if (!u) throw new Error('이미지 없음'); return new THREE.TextureLoader().setCrossOrigin('anonymous').loadAsync(u); }).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.shared = true; return t; }).catch((e) => { texCache.delete(url); throw e; }));
  return texCache.get(url);
}
const vs = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const sm = (uniforms, fragmentShader, o = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: vs, fragmentShader, depthTest: false, depthWrite: false, ...o });
const POST = `varying vec2 vUv;uniform sampler2D t,b,o;uniform float fl,wh,ir,sh,bk,ln,tm,asp,sat,vg,bm,ex,ct,tp,gr,ca,px,ht,sc,po;uniform vec3 fc,cc;uniform vec2 res;uniform float cv,cd,ce;
vec3 enc(vec3 c){c=clamp(c,0.,1.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));} float h(float n){return fract(sin(n)*43758.5);} float h2(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 pick(vec2 u){ vec2 q=(u-.5)*ca*.03; return vec3(texture2D(t,u+q).r,texture2D(t,u).g,texture2D(t,u-q).b); }
void main(){ vec2 u=vUv; float un=min(res.x,res.y*.8)/1080.; if(px>0.){vec2 g=res/(px*un);u=(floor(u*g)+.5)/g;} vec3 c; if(abs(sh)>.001){c=vec3(0.);for(int i=0;i<14;i++){vec2 q=u+vec2(sh*1.1+(float(i)/13.-.5)*abs(sh)*.45,0.);q.x=1.-abs(1.-mod(q.x+2.,2.));c+=texture2D(t,q).rgb;}c/=14.;}else c=pick(u);
c+=texture2D(b,u).rgb*bm; c*=ex; vec2 d=u-.5; float L=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(L),c,sat); c=max(c,0.); c*=1.-vg*smoothstep(.32,.98,length(d*vec2(1.05,1.12)));
if(ln>0.){float a=atan(d.y,d.x*asp);float k=floor(a*26.);float s=step(.62,h(k+floor(tm*18.)*7.))*smoothstep(.30,.62,length(d)*(.8+.5*h(k*3.1+floor(tm*18.))));c=mix(c,vec3(1.),s*ln*.75);}
c=mix(c,fc,fl*.35)+c*fl*1.6; c=c*(1.+wh*3.)+vec3(1.,.96,.9)*wh*.14; c*=1.-bk; float r=length(vec2(d.x*asp,d.y)); c*=ir>=1.?1.:smoothstep(ir*.62+.004,ir*.62-.004,r);
vec3 e=enc(c); e=(e-.5)*ct+.5; e+=vec3(tp,tp*.12,-tp)*.12; if(po>1.)e=mix(e,floor(e*po+.5)/po,1.); if(ht>0.){vec2 p=vUv*res/(9.*un);p=mat2(.7071,-.7071,.7071,.7071)*p;float l=dot(e,vec3(.299,.587,.114));float q=length(fract(p)-.5);e=mix(e,mix(e*.55,min(e*1.15,1.),smoothstep(-.09,.09,sqrt(l)*.72-q)),ht);}
if(sc>0.)e*=1.-sc*.5*(.5+.5*sin(vUv.y*res.y/(3.*un)*3.14159)); if(gr>0.)e+=(h2(floor(vUv*res/(1.6*un))+fract(tm)*91.7)-.5)*gr*.35; e=clamp(e,0.,1.);
if(cd!=0.){ float n=ce>.5?(sin(vUv.x*9.+1.)*.012+sin(vUv.x*31.)*.007+(h(floor(vUv.x*90.))-.5)*.012):(vUv.x-.5)*.34; float k=(cv+n-vUv.y)*cd; float rim=ce>.5?.016+.008*sin(vUv.x*47.):0.; vec3 pc=cc*(ce>.5?.975+.05*h2(floor(vUv*res/(2.*un))):1.); if(ce>.5)e*=1.-.35*smoothstep(-.05,0.,k+rim)*step(k+rim,0.); e=mix(e,vec3(1.,.992,.965),step(0.,k+rim)*step(k,0.)*ce); e=mix(e,pc,step(0.,k)); }
vec4 q=texture2D(o,vUv); e=e*(1.-q.a)+q.rgb; e+=(h(dot(vUv,vec2(12.9,78.2))+tm)-.5)/255.; gl_FragColor=vec4(e,1.); }`;

function cameraAt(sc, t) {
  const K = sc.camera, at = (k) => { const s = SHOTS[k.shot] || SHOTS.hero; const x = k.x ?? 0; return { pos: k.pos || [s[0][0] + x, s[0][1], s[0][2]], look: k.look || [s[1][0] + x, s[1][1], s[1][2]], fov: k.fov || s[2], roll: k.roll || 0 }; };
  let i = 0; while (i < K.length - 1 && t >= K[i + 1].t) i++; const a = at(K[i]); let r = a; const t0 = K[i].t;
  if (K[i].dur && i > 0) { const p = at(K[i - 1]), u = ease(K[i].ease || 'inOut')(clamp((t - t0) / K[i].dur)); r = { pos: lerp3(p.pos, a.pos, u), look: lerp3(p.look, a.look, u), fov: lerp(p.fov, a.fov, u), roll: lerp(p.roll, a.roll, u) }; }
  const drift = clamp((t - t0) / Math.max(1, sc.duration - t0)) * (sc.drift === false ? 0 : sc.drift ?? 0.045), m = sc.cam || {}, z = 1 / (m.zoom ?? 1); r = { ...r, pos: lerp3(r.pos, r.look, drift) };
  // User framing on top of the template's camera move: closer or further, up or down, around, tilt.
  let v = [r.pos[0] - r.look[0], r.pos[1] - r.look[1], r.pos[2] - r.look[2]].map((q) => q * z); const a1 = ((m.orbit ?? 0) * Math.PI) / 180, cs = Math.cos(a1), sn = Math.sin(a1); v = [v[0] * cs + v[2] * sn, v[1], v[2] * cs - v[0] * sn];
  const L = [r.look[0] + (m.x ?? 0), r.look[1] + (m.y ?? 0), r.look[2]]; return { pos: [L[0] + v[0], Math.max(0.15, L[1] + v[1]), L[2] + v[2]], look: L, fov: r.fov, roll: r.roll + ((m.roll ?? 0) * Math.PI) / 180 };
}

export function createEngine(canvas) {
  let W = 0, H = 0, story = null, clips = {}, look = {}, rt, acc, bl, ov, ovg, ovT; const built = new Map(); // scene index -> {key, scene}
  const R = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); R.setPixelRatio(1); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.NoToneMapping; R.outputColorSpace = THREE.LinearSRGBColorSpace;
  const qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; qs.add(quad);
  const pass = (mat, target) => { quad.material = mat; R.setRenderTarget(target); R.render(qs, qc); };
  const matAdd = sm({ t: { value: null }, k: { value: 1 } }, 'varying vec2 vUv;uniform sampler2D t;uniform float k;void main(){gl_FragColor=vec4(min(texture2D(t,vUv).rgb,vec3(6.))*k,1.);}', { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
  const matBright = sm({ t: { value: null } }, 'varying vec2 vUv;uniform sampler2D t;void main(){vec3 c=texture2D(t,vUv).rgb;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.82,1.35,l),1.);}');
  const matBlur = sm({ t: { value: null }, d: { value: new THREE.Vector2() } }, 'varying vec2 vUv;uniform sampler2D t;uniform vec2 d;void main(){vec3 c=vec3(0.);float w=0.;for(int i=-9;i<=9;i++){float g=exp(-float(i*i)/26.);c+=texture2D(t,vUv+d*float(i)).rgb*g;w+=g;}gl_FragColor=vec4(c/w,1.);}');
  const v = (x) => ({ value: x }), matPost = sm({ t: v(null), b: v(null), o: v(null), fl: v(0), fc: v(new THREE.Color()), wh: v(0), ir: v(1), sh: v(0), bk: v(0), ln: v(0), tm: v(0), asp: v(1), res: v(new THREE.Vector2()), sat: v(1), vg: v(0), bm: v(0), ex: v(1), ct: v(1), tp: v(0), gr: v(0), ca: v(0), px: v(0), ht: v(0), sc: v(0), po: v(0), cc: v(new THREE.Color()), cv: v(0), cd: v(0), ce: v(0) }, POST);

  function resize(w, h) {
    if (w === W && h === H) return; W = w; H = h; R.setSize(W, H, false); for (const x of [rt, acc, ...(bl || []), ovT]) x?.dispose();
    const o = { type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace }; rt = new THREE.WebGLRenderTarget(W, H, { ...o, samples: 4 }); acc = new THREE.WebGLRenderTarget(W, H, o); bl = [0, 1].map(() => new THREE.WebGLRenderTarget(W >> 2, H >> 2, o));
    ov = new OffscreenCanvas(W, H); ovg = ov.getContext('2d'); ovT = new THREE.CanvasTexture(ov); ovT.colorSpace = THREE.NoColorSpace; ovT.generateMipmaps = false; ovT.minFilter = THREE.LinearFilter; ovT.premultiplyAlpha = true;
    const u = matPost.uniforms; u.t.value = acc.texture; u.b.value = bl[0].texture; u.o.value = ovT; u.asp.value = W / H; u.res.value.set(W, H);
  }

  async function build(sc, idx) {
    sc = { ...sc }; if (sc.bg?.mode === 'image' && sc.bg.url) sc.bgTex = await loadTexture(sc.bg.url).catch(() => null);
    if (sc.world && sc.look !== 'paper') sc.floorMap = floorTex(worldOf(sc.world, sc.worldFor), sc.palette?.ground);
    const kit = makeKit(), seed = (story.seed + idx * 7919) >>> 0, scene = new THREE.Scene(), stage = (sc.bg?.mode === 'stage' && sc.look === 'paper' ? buildPaperStage : buildStage)(kit, sc, seed), hold = (t) => (sc.step ? Math.floor(t * sc.step + 1e-3) / sc.step : t); scene.add(stage.group); scene.fog = stage.fog; const decor = sc.world ? dress(kit, sc, stage, seed) : [];
    const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 80), actors = {}, props = [];
    for (const a of sc.actors) { a.seed = hash(a.id) % 100; a.boil = !!sc.step; const x = buildActor(kit, a, clips); actors[a.id] = x; scene.add(x.root); }
    for (const p of sc.props) {
      const G = new THREE.Group(), o = new THREE.Group(); o.add(G); scene.add(o); const f = PROPS[p.type]; if (!f) continue; let tex = null; if (p.type === 'image') { tex = p.url ? await loadTexture(p.url).catch(() => null) : null; if (!tex) continue; }
      const up = f({ THREE, kit, G, spec: p, tex, helpers, sc }); if (p.type === 'iceblock') G.traverse((m) => { if (m.isMesh) m.renderOrder = p.front ? 4 : 1; }); props.push({ p, o, G, up });
    }
    const texts = sc.texts.map((s) => buildText(s)); texts.forEach((t) => scene.add(t.root)); const fx = buildFx(kit, sc, seed); scene.add(fx.group);
    return { sc, scene, cam, stage, actors, props, texts, async load(t) { t = hold(t); await Promise.all(Object.values(actors).map((a) => a.load(t))); },
      update(t, ft = t) {
        const sc = this.sc, c = cameraAt(sc, t), s = screenFx(sc, t), sk = look.shake ?? sc.post?.shake ?? LOOK.shake; s.shake = s.shake.map((x) => x * sk); let zf = 1 - s.zoom; const end = sc.duration - t; const tr = { white: 0, iris: 1, shift: 0, black: 0, cd: 0, cv: 0, ce: 0, cc: '#fff' }; for (const [on, u, d, c] of [[sc.out, 1 - end / 0.2, 1, sc.cover], [sc.in, t / 0.22, -1, sc.inCover]]) if ((on === 'sheet' || on === 'wipe') && u >= 0 && u < 1) Object.assign(tr, { cd: d, cv: -0.2 + 1.4 * (d > 0 ? E.inOut(u) : E.in(u)), ce: on === 'sheet' ? 1 : 0, cc: c || '#e5381f' });
        if (sc.out === 'zoomflash' && end < 0.24) { const u = E.in(1 - end / 0.24); zf *= 1 - 0.42 * u; tr.white = 0.55 * u; } if (sc.in === 'zoomflash') tr.white = Math.max(tr.white, 0.55 * E.sineIn(clamp(1 - t / 0.18)));
        // Glide: the camera leans back, runs off sideways, and brakes into the next scene from the other side. Every other cut goes the other way.
        let gx = 0, gr = 0; const side = (n) => (n % 2 ? -1 : 1); if (sc.out === 'glide' && end < 0.34) { const u = 1 - end / 0.34, k = u * u * (1.5 * u - 0.5), d = side(idx); gx = d * 5.2 * k; gr = -d * 0.05 * k; tr.shift = d * 0.3 * E.in(u); } if (sc.in === 'glide' && t < 0.62) { const u = t / 0.62, k = 1 - spring(u * 1.25, 0.75) * 0.999, d = side(idx - 1); gx = -d * 5.2 * k * (1 - E.in(u)); gr = d * 0.05 * k * (1 - u); tr.shift = -d * 0.3 * (1 - u) ** 4; } c.pos = [c.pos[0] + gx, c.pos[1], c.pos[2]]; c.look = [c.look[0] + gx, c.look[1], c.look[2]]; c.roll += gr;
        if (sc.out === 'whip' && end < 0.2) tr.shift = E.in(1 - end / 0.2); if (sc.in === 'whip' && t < 0.26) tr.shift = -(1 - E.out(t / 0.26)); if (sc.out === 'iris' && end < 0.35) tr.iris = E.inOut(end / 0.35); if (sc.in === 'iris' && t < 0.3) tr.iris = E.out(t / 0.3); if (sc.out === 'fade' && end < 0.3) tr.black = E.sineInOut(1 - end / 0.3); if (sc.in === 'fade' && t < 0.3) tr.black = E.sineInOut(1 - t / 0.3);
        // Wide frames keep the subject's height; the stage was composed for 9:16.
        cam.aspect = W / H; cam.fov = c.fov * zf; cam.position.set(c.pos[0] + s.shake[0], c.pos[1] + s.shake[1], c.pos[2]); cam.up.set(0, 1, 0); cam.lookAt(c.look[0] + s.shake[0] * 0.4, c.look[1] + s.shake[1] * 0.4, c.look[2]); cam.rotateZ(c.roll + s.shake[2]); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
        // Paper look: everything on stage is held for whole poses, only the camera glides.
        t = hold(t); ft = hold(ft); stage.update(t, cam); for (const u of decor) u(t, cam); for (const a of Object.values(actors)) a.update(t, cam, ft);
        for (const { p, o, G, up } of props) { const x = xform(p, t); o.visible = x.vis; G.visible = true; if (!x.vis) continue; const k = p.scale ?? 1; o.position.set(...x.p); o.rotation.set((p.rx ?? 0) + x.rx, (p.ry ?? 0) + x.ry, (p.rz ?? 0) + x.rz); o.scale.set(k * x.sx, k * x.sy, k * x.sx); up?.(t, p, cam); }
        for (const q of texts) q.update(t, cam, actors); fx.update(t, cam); this.screen = { ...s, ...tr };
      },
      dispose() {
        const M = new Set(), T = new Set(), G = new Set(); scene.traverse((o) => { if (o.geometry) G.add(o.geometry); for (const m of [].concat(o.material || [])) { M.add(m); for (const k of ['map']) if (m[k]) T.add(m[k]); } o.customDepthMaterial && M.add(o.customDepthMaterial); if (o.isLight) o.dispose?.(); if (o.isInstancedMesh) o.dispose(); });
        G.forEach((g) => g.dispose()); M.forEach((m) => m.dispose()); T.forEach((t) => { if (!t.userData.shared) t.dispose(); }); Object.values(actors).forEach((a) => a.dispose());
      } };
  }
  const keyOf = (s) => JSON.stringify(s, (k, x) => (k === 'talk' || k === 'env' || k === 'start' || k === 'camera' || k === 'cam' || k === 'captions' || k === 'drift' || k === 'in' || k === 'inCover' || k === 'sfx' ? undefined : x)) + '|' + fontRev;
  let fontRev = 0, keep = 3;
  async function get(i) {
    const s = story.scenes[i], k = keyOf(s); let b = built.get(i);
    if (b?.key === k) { built.delete(i); built.set(i, b); if (b.src !== s) { b.src = s; b.x.sc = { ...b.x.sc, camera: s.camera, cam: s.cam, captions: s.captions, drift: s.drift, in: s.in, inCover: s.inCover, start: s.start }; s.actors.forEach((a) => { const q = b.x.actors[a.id]; if (q) q.spec.talk = a.talk; }); s.props.forEach((p, n) => { const q = b.x.props.find((z) => z.p._k === p._k); if (q) q.p.env = p.env; }); } return b.x; }
    const x = await build(s, i); x.stale = b?.x; built.delete(i); built.set(i, { key: k, x, src: s });
    while (built.size > keep) { const [j, q] = built.entries().next().value; q.x.dispose(); built.delete(j); } return x;
  }
  const where = (T) => { const S = story.scenes; let i = 0; while (i < S.length - 1 && T >= S[i + 1].start - 1e-6) i++; return [i, clamp(T - S[i].start, 0, S[i].duration)]; };

  let last = null;
  async function draw(T, sub = 1) {
    if (!story?.scenes.length) return; const fr = 1 / story.fps, [i, t0] = where(T), s0 = await get(i), lk = { ...LOOK, ...(s0.sc.post || {}), ...look }; await s0.load(t0); for (const a of Object.values(s0.actors)) a.load(Math.min(t0 + 0.05, s0.sc.duration)).catch(() => {}); // look ahead one drawing
    R.setRenderTarget(acc); R.setClearColor(0, 1); R.clear();
    for (let k = 0; k < sub; k++) { const t = clamp(t0 + (sub > 1 ? (k / sub - 0.5) * fr * lk.motion : 0), 0, s0.sc.duration); if (k) await s0.load(t); s0.update(t, t0); R.autoClear = true; R.setRenderTarget(rt); R.render(s0.scene, s0.cam); matAdd.uniforms.t.value = rt.texture; matAdd.uniforms.k.value = 1 / sub; R.autoClear = false; pass(matAdd, acc); }
    R.autoClear = true; matBright.uniforms.t.value = acc.texture; pass(matBright, bl[0]); for (let k = 1; k < 3; k++) { matBlur.uniforms.t.value = bl[0].texture; matBlur.uniforms.d.value.set((k * 4) / W, 0); pass(matBlur, bl[1]); matBlur.uniforms.t.value = bl[1].texture; matBlur.uniforms.d.value.set(0, (k * 4) / H); pass(matBlur, bl[0]); }
    if (sub > 1) s0.update(t0); const x = s0.screen, u = matPost.uniforms; u.fl.value = x.flash; u.fc.value.set(x.flashColor); u.wh.value = x.white; u.ir.value = x.iris; u.sh.value = x.shift; u.bk.value = x.black; u.ln.value = x.lines; u.tm.value = t0; u.cd.value = x.cd; u.cv.value = x.cv; u.ce.value = x.ce; u.cc.value.set(x.cc).convertLinearToSRGB();
    u.sat.value = lk.saturation; u.vg.value = lk.vignette; u.bm.value = lk.bloom; u.ex.value = lk.exposure; u.ct.value = lk.contrast; u.tp.value = lk.temp; u.gr.value = lk.grain; u.ca.value = lk.chroma; u.px.value = lk.pixel; u.ht.value = lk.halftone; u.sc.value = lk.scan; u.po.value = lk.poster;
    const caps = drawCaptions(ovg, W, H, s0.sc.captions, t0); ovT.needsUpdate = true; pass(matPost, null); if (s0.stale) { s0.stale.dispose(); s0.stale = null; } last = { x: s0, i, t: t0, caps };
  }
  // Things drawn in the last frame, as output-pixel boxes, front first.
  function hits() {
    if (!last) return []; const { x, t, caps } = last, P = (q) => { const p = q.clone().project(x.cam); return [(p.x / 2 + 0.5) * W, (0.5 - p.y / 2) * H]; }, rect = (pts) => { const a = pts.map((p) => p[0]), b = pts.map((p) => p[1]); return { x0: Math.min(...a), x1: Math.max(...a), y0: Math.min(...b), y1: Math.max(...b) }; }, out = [];
    for (const c of caps) out.push({ sect: 'captions', k: c.cap._k, x0: c.x0, x1: c.x1, y0: c.y0, y1: c.y1, unit: null });
    const unit = (z) => (2 * Math.tan((x.cam.fov * Math.PI) / 360) * Math.max(0.5, x.cam.position.z - z)) / H;
    for (const q of [...x.texts].reverse()) if (q.root.visible) out.push({ sect: 'texts', k: q.spec._k, on: q.spec.on, pts: q.corners().map(P), ...rect(q.corners().map(P)), unit: unit(q.root.position.z) });
    for (const a of Object.values(x.actors).sort((p, q) => (q.spec.at?.[2] ?? 0) - (p.spec.at?.[2] ?? 0))) { const b = a.box(t); if (!b || !a.root.visible) continue; const V = (dx, dy) => P(new THREE.Vector3(b.x + dx, b.y + dy, b.z)); out.push({ sect: 'actors', k: a.spec._k, ...rect([V(-b.w, 0), V(b.w, b.h)]), unit: unit(b.z) }); }
    for (const { p, o } of x.props) if (o.visible && !['block', 'panel', 'chart', 'ring', 'tearsheet', 'popbook'].includes(p.type)) { const c = o.position, s = (p.scale ?? 1) * (p.type === 'image' ? p.height ?? 1.4 : 1.4), V = (dx, dy) => P(new THREE.Vector3(c.x + dx, c.y + dy, c.z)); out.push({ sect: 'props', k: p._k, ...rect([V(-s * 0.5, 0), V(s * 0.5, s)]), unit: unit(c.z) }); }
    return out;
  }
  return { canvas, resize, draw, hits, where, get size() { return [W, H]; }, setStory(s, l) { story = s; look = { ...(l || {}) }; for (const k of [...built.keys()]) if (k >= s.scenes.length) { built.get(k).x.dispose(); built.delete(k); } }, setClips(c) { clips = c; for (const { x } of built.values()) for (const a of Object.values(x.actors)) a.setClips?.(c); }, fontsChanged() { fontRev++; }, setQuality(h) { quality.maxH = h; }, setKeep(n) { keep = n; }, renderer: R, info: () => { const g = R.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; } };
}