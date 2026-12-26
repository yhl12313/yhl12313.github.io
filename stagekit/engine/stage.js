import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng, clamp, lerp, E } from './util.js';

export const THEMES = {
  purple: { sky: '#120a2b', rays: ['#4a17b8', '#8f35ff'], glow: '#e9b6ff', ground: ['#5b3a63', '#6b4670'], grass: '#57a5cf', wall: '#b79be6', wood: '#a8562a', cap: '#e0203c', frame: '#f08a3a', pad: '#7a12ff', sun: '#ffe9ff', amb: '#8a6bd0' },
  snow: { sky: '#1a1440', rays: ['#3b6fe0', '#74b8ff'], glow: '#ffffff', ground: ['#b9e6f5', '#d5f3fb'], grass: '#e4f4ff', wall: '#9fd4f2', wood: '#b9c3d6', cap: '#7fd0f0', frame: '#8fc7ee', pad: '#36b5ff', sun: '#ffffff', amb: '#9fc4ff', snow: true },
  desert: { sky: '#3a1838', rays: ['#e0762a', '#ffb347'], glow: '#fff0c0', ground: ['#d9a566', '#e4b679'], grass: '#8fb04a', wall: '#c97b46', wood: '#9a5a2c', cap: '#4fae57', frame: '#b5482c', pad: '#ffb020', sun: '#fff0d0', amb: '#c98f7a', decor: 'cactus' },
  forest: { sky: '#0e2a3c', rays: ['#1f9a6d', '#5fd68c'], glow: '#f0ffd0', ground: ['#5f9a4a', '#6cab54'], grass: '#3f9e46', wall: '#8d9aa8', wood: '#8a5228', cap: '#e8452f', frame: '#c98a3c', pad: '#7dff5a', sun: '#fff8dc', amb: '#7fb8a0' },
  lava: { sky: '#1c0710', rays: ['#a3141c', '#ff5a1f'], glow: '#ffe08a', ground: ['#3c2530', '#4a2d36'], grass: '#7a2230', wall: '#5b3a46', wood: '#3f2a2a', cap: '#ff6a1a', frame: '#7a3038', pad: '#ff5a10', sun: '#ffd9b0', amb: '#a0505a' },
  neon: { sky: '#050b26', rays: ['#0c2f9c', '#12a5d8'], glow: '#a8fbff', ground: ['#1b2350', '#243069'], grass: '#1fd0b0', wall: '#4a53b8', wood: '#5a3fb0', cap: '#ff3fb0', frame: '#17c3e6', pad: '#ff2fb8', sun: '#dff4ff', amb: '#6a78d8' },
  candy: { sky: '#4a1550', rays: ['#ff5fa8', '#ff9fd0'], glow: '#fffbe0', ground: ['#f6b6d4', '#fccbe1'], grass: '#7fe0c0', wall: '#ffd86b', wood: '#c97a4a', cap: '#ff5f8f', frame: '#ff8f4a', pad: '#ff4fa0', sun: '#ffffff', amb: '#ffb0d8' },
  gold: { sky: '#2a1405', rays: ['#c47a10', '#ffc02e'], glow: '#fffbd0', ground: ['#6b4423', '#7b5130'], grass: '#d8a62e', wall: '#e0b050', wood: '#8a5228', cap: '#e0203c', frame: '#ffcf4a', pad: '#ffd21a', sun: '#fff2c8', amb: '#c89a5a' },
  dark: { sky: '#050508', rays: ['#24242f', '#3a3a4a'], glow: '#b8b8d0', ground: ['#22222b', '#2a2a34'], grass: '#3a4454', wall: '#474757', wood: '#40342e', cap: '#7a2230', frame: '#55505e', pad: '#8a1fff', sun: '#d8dcff', amb: '#5a5a78' },
};

// Material factory. Every surface shares the freeze uniforms, so ice can sweep across the whole set.
export function makeKit() {
  const U = { uFz: { value: new THREE.Vector4(0, 0, -1, 0) }, uIce: { value: new THREE.Color('#c9f6ff') } };
  const outlineMat = new THREE.MeshBasicMaterial({ color: '#150a24', side: THREE.BackSide });
  outlineMat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal) * 0.028;'); };
  function mat(color, o = {}) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.72, metalness: 0, map: o.map || null, emissive: o.emissive || '#000', emissiveIntensity: o.ei ?? 1, side: o.side ?? THREE.FrontSide, transparent: !!o.transparent, opacity: o.opacity ?? 1 });
    if (o.noFreeze) return m;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, { uC1: { value: new THREE.Color(o.checker?.[0] || '#000') }, uC2: { value: new THREE.Color(o.checker?.[1] || '#000') }, uPad: { value: new THREE.Color(o.pad || '#000') } });
      s.vertexShader = 'varying vec3 vBW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 bw=vec4(transformed,1.0);\n#ifdef USE_INSTANCING\nbw=instanceMatrix*bw;\n#endif\nvBW=(modelMatrix*bw).xyz;');
      s.fragmentShader = 'varying vec3 vBW;uniform vec4 uFz;uniform vec3 uIce,uC1,uC2,uPad;\nfloat bh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat bn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(bh(i),bh(i+vec2(1,0)),f.x),mix(bh(i+vec2(0,1)),bh(i+vec2(1,1)),f.x),f.y);}\n' +
        s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + (o.checker && !o.map ? `
          vec2 ck=floor(vBW.xz/1.25); float cc=mod(ck.x+ck.y,2.); diffuseColor.rgb=mix(uC1,uC2,cc)*(0.94+0.12*bn(vBW.xz*3.));` : '') + `
          if(uFz.z>0.){ float bd=length(vBW.xz-uFz.xy)+(bn(vBW.xz*1.3)-.5)*1.6+(bn(vBW.xz*4.)-.5)*.4; float bk=smoothstep(uFz.z,uFz.z-.25,bd);
            vec3 ice=uIce;` + (o.checker ? `
            vec2 g=vBW.xz*.62; vec2 gi=floor(g),gf=fract(g); float d1=9.,d2=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 n=vec2(float(x),float(y));vec2 o2=vec2(bh(gi+n),bh(gi+n+7.3));float dd=length(n+o2-gf);if(dd<d1){d2=d1;d1=dd;}else if(dd<d2)d2=dd;}
            ice=mix(vec3(.93,1.,1.),mix(vec3(.38,.80,.90),vec3(.60,.92,.97),bn(g*2.)),smoothstep(.02,.07,d2-d1));` : `
            ice=mix(ice,diffuseColor.rgb*1.1,.18);`) + `
            float rim=smoothstep(uFz.z-.7,uFz.z-.2,bd); diffuseColor.rgb=mix(diffuseColor.rgb,mix(ice,vec3(1.),rim*.8),bk); }`);
    };
    m.customProgramCacheKey = () => 'bv' + (o.checker ? 1 : 0) + (o.map ? 1 : 0);
    return m;
  }
  function mesh(geo, material, { outline = true, shadow = true } = {}) {
    const m = new THREE.Mesh(geo, material); m.castShadow = shadow; m.receiveShadow = true;
    if (outline) { const h = new THREE.Mesh(geo, outlineMat); h.userData.outline = true; m.add(h); }
    return m;
  }
  const box = (w, h, d, c, o = {}) => mesh(new RoundedBoxGeometry(w, h, d, 4, o.r ?? Math.min(w, h, d) * 0.16), typeof c === 'string' ? mat(c, o) : c, o);
  const cyl = (r1, r2, h, c, o = {}) => mesh(new THREE.CylinderGeometry(r1, r2, h, o.seg ?? 28), typeof c === 'string' ? mat(c, o) : c, o);
  const ball = (r, c, o = {}) => mesh(new THREE.SphereGeometry(r, 28, 20), typeof c === 'string' ? mat(c, o) : c, o);
  const cone = (r, h, c, o = {}) => mesh(new THREE.ConeGeometry(r, h, o.seg ?? 20), typeof c === 'string' ? mat(c, o) : c, o);
  return { U, mat, mesh, box, cyl, ball, cone, outlineMat };
}

export function canvasTex(w, h, draw) {
  const c = new OffscreenCanvas(w, h); const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

const bgFrag = `varying vec2 vUv; uniform vec3 sky,ra,rb,gl,b1,b2; uniform vec2 c; uniform float amt,rot,asp,dark,mode,ang,rayN,rayK,imgA,dim,zoomI; uniform sampler2D img;
void main(){ vec2 d=vUv-c; d.x*=asp; float r=length(d); float a=atan(d.y,d.x)+rot; float s=smoothstep(-.12,.12,sin(a*rayN));
 vec3 lit=mix(ra,rb,s*(.55+.45*smoothstep(.75,.0,r))); lit=mix(lit,sky,smoothstep(.35,1.15,r)*.72); lit+=gl*(exp(-r*r*46.)*.95+exp(-r*7.)*.42)*rayK;
 vec3 base=mix(sky*1.7,sky*.55,smoothstep(.3,1.,vUv.y)); if(mode>.5&&mode<1.5){vec2 q=vUv-.5;base=mix(b1,b2,clamp(dot(q,vec2(sin(ang),-cos(ang)))/(abs(sin(ang))+abs(cos(ang)))+.5,0.,1.));} else if(mode>1.5){vec2 q=vUv-.5;if(imgA>asp)q.x*=asp/imgA;else q.y*=imgA/asp;q/=zoomI;base=texture2D(img,q+.5).rgb*(1.-dim);} vec3 col=mode>.5?mix(base,mix(base,rb,s*smoothstep(1.1,.0,r)*.75)+gl*exp(-r*7.)*.4*rayK,amt):mix(base,lit,amt); gl_FragColor=vec4(col*(1.-dark),1.); }`;

export function buildStage(kit, sc, seed) {
  const ST = { rayN: 11, spin: 1, glow: 1, light: 1, set: true, ground: true, grass: 1, fog: 1, ...(sc.st || {}) };
  const plain = (sc.look && sc.look !== 'map') || sc._t === 'blank', T = { ...THEMES[sc.theme || 'purple'], ...(plain ? { sun: '#ffffff', amb: '#d6d2cd', sky: sc.bg?.c1 || '#ffffff' } : {}), ...(sc.palette || {}) }, R = rng(seed), g = new THREE.Group(), { mat, box, cyl, ball } = kit;
  const col = (c) => new THREE.Color(c);
  const bgU = { sky: { value: col(T.sky) }, ra: { value: col(T.rays[0]) }, rb: { value: col(T.rays[1]) }, gl: { value: col(T.glow) }, c: { value: new THREE.Vector2(0.5, 0.62) }, amt: { value: 0 }, rot: { value: 0 }, asp: { value: 9 / 16 }, dark: { value: 0 }, mode: { value: 0 }, b1: { value: col('#000') }, b2: { value: col('#000') }, ang: { value: 0 }, rayN: { value: ST.rayN }, rayK: { value: ST.glow }, img: { value: null }, imgA: { value: 1 }, dim: { value: 0 }, zoomI: { value: 1 } };
  const BG = sc.bg || { mode: 'stage' }, flat = BG.mode !== 'stage'; if (BG.mode === 'solid' || BG.mode === 'gradient') { bgU.mode.value = 1; bgU.b1.value = col(BG.c1); bgU.b2.value = col(BG.mode === 'solid' ? BG.c1 : BG.c2); bgU.ang.value = ((BG.angle ?? 0) * Math.PI) / 180; } else if (BG.mode === 'image' && sc.bgTex) { bgU.mode.value = 2; bgU.img.value = sc.bgTex; bgU.imgA.value = sc.bgTex.image.width / sc.bgTex.image.height; bgU.dim.value = BG.dim ?? 0; bgU.zoomI.value = BG.zoom ?? 1; }
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: bgU, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: bgFrag, depthTest: false, depthWrite: false, fog: false }));
  bg.frustumCulled = false; bg.renderOrder = -1000; g.add(bg);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 60), mat('#fff', { checker: T.ground, rough: 0.95, map: sc.floorMap || null })); ground.rotation.x = -Math.PI / 2; ground.position.z = -12; ground.receiveShadow = true; ground.visible = ST.ground; g.add(ground);

  if (plain && flat && !BG.key && !ST.ground) { const m = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), new THREE.ShadowMaterial({ opacity: 0.16 })); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; g.add(m); }

  // Grass: instanced blades in rows.
  const patches = sc.set === 'open' ? [[-11, 11, -7.6, -6.4]] : [[-9, 9, -5.4, -4.2], [-7.5, -3.6, 1.2, 3.2], [3.8, 7.5, -2.2, 0.2], [4.4, 9, 4.4, 6]];
  const blades = []; for (const [xa, xb, za, zb] of patches) { const n = Math.round((xb - xa) * (zb - za) * 34 * (ST.ground && !flat ? ST.grass : 0)); for (let i = 0; i < n; i++) blades.push([lerp(xa, xb, R()), lerp(za, zb, R()), 0.5 + R() * 0.55, R() * 6.3, (R() - 0.5) * 0.3, R()]); }
  const bgeo = new THREE.ConeGeometry(0.095, 1, 4); bgeo.translate(0, 0.5, 0); const gm = new THREE.InstancedMesh(bgeo, mat('#ffffff', { rough: 0.9 }), Math.max(1, blades.length)); const M = new THREE.Object3D(), C = new THREE.Color();
  gm.visible = blades.length > 0; gm.frustumCulled = false; gm.castShadow = false; gm.receiveShadow = true; g.add(gm);
  blades.forEach((b, i) => gm.setColorAt(i, C.set(T.grass).multiplyScalar(0.72 + b[5] * 0.5)));
  const wave = (t) => { blades.forEach((b, i) => { M.position.set(b[0], 0, b[1]); M.rotation.set(b[4], b[3], b[4] + Math.sin(t * 2.1 + b[0] * 0.9 + b[1]) * 0.07); M.scale.set(1, b[2], 1); M.updateMatrix(); gm.setMatrixAt(i, M.matrix); }); gm.instanceMatrix.needsUpdate = true; };

  const put = (o, x, z, s = 1, ry = 0) => { o.position.x += x; o.position.z += z; o.scale.multiplyScalar(s); o.rotation.y = ry; g.add(o); return o; };
  const stump = (r, h) => { const s = cyl(r, r * 1.06, h, T.wood); s.position.y = h / 2; const top = cyl(r * 0.86, r * 0.86, 0.02, new THREE.Color(T.wood).lerp(new THREE.Color('#ffd9a8'), 0.45).getStyle(), { outline: false }); top.position.y = h / 2 + 0.005; s.add(top); return s; };
  const shroom = () => { const q = new THREE.Group(); const st = cyl(0.13, 0.17, 0.34, '#fff1e2'); st.position.y = 0.17; const cap = ball(0.36, T.cap); cap.scale.y = 0.72; cap.position.y = 0.44; q.add(st, cap); for (const [x, y, z] of [[0.12, 0.63, 0.2], [-0.16, 0.58, 0.22], [0.02, 0.5, 0.34]]) { const d = ball(0.055, '#fff', { outline: false }); d.position.set(x, y, z); q.add(d); } return q; };
  const cactus = () => { const q = new THREE.Group(); const b = cyl(0.2, 0.22, 1.2, T.cap); b.position.y = 0.6; const a = cyl(0.11, 0.11, 0.5, T.cap); a.position.set(0.32, 0.8, 0); const a2 = ball(0.2, T.cap); a2.position.y = 1.2; const l = cyl(0.1, 0.1, 0.3, T.cap); l.rotation.z = 1.57; l.position.set(0.22, 0.58, 0); q.add(b, a2, a, l); return q; };
  if (sc.set !== 'open' && ST.set && !sc.world) {
    for (const [x, h, r] of [[-1.75, 0.95, 0.27], [-0.85, 0.5, 0.13], [0.55, 0.52, 0.13], [1.6, 0.9, 0.29], [-4.4, 0.8, 0.26]]) put(stump(r, h), x, -3.7);
    const dec = T.decor === 'cactus' ? cactus : shroom; put(dec(), 2.75, -2.6, 1.05); put(dec(), -3.0, 0.6, 1); put(dec(), -2.75, -3.2, 0.8);
    for (const [x, z] of [[3.1, -4.6], [4.15, -4.6], [5.2, -4.6], [-3.7, -4.9], [-4.75, -4.9], [-3.4, 3.6], [-4.45, 3.6], [4.4, 1.4], [4.4, 2.45]]) { const b = box(1, 0.72, 1, T.wall, { r: 0.13 }); b.position.y = 0.36; put(b, x, z); }
    for (const [x, z, r] of [[2.6, 5.4, 0.3], [3.2, 4.6, 0.16], [2.1, 6.1, 0.16]]) put(stump(r, r * 2.4), x, z);
  }
  let pad = null;
  if (sc.frame) {
    const f = new THREE.Group(); const [px, , pz] = sc.frame.at || [0, 0, -1.1];
    for (const [x, z, w, d] of [[0, 0.72, 1.5, 0.3], [0, -0.72, 1.5, 0.3], [0.86, 0, 0.3, 1.3], [-0.86, 0, 0.3, 1.3]]) { const b = box(w, 0.26, d, T.frame, { r: 0.09, outline: false }); b.position.set(x, 0.13, z); f.add(b); }
    for (const x of [-0.92, 0.92]) for (const z of [-0.78, 0.78]) { const b = box(0.44, 0.42, 0.44, new THREE.Color(T.frame).offsetHSL(0, 0, 0.09).getStyle(), { r: 0.08, outline: false }); b.position.set(x, 0.21, z); f.add(b); }
    pad = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.2), new THREE.MeshBasicMaterial({ color: T.pad })); pad.rotation.x = -Math.PI / 2; pad.position.y = 0.03; f.add(pad);
    const L = new THREE.PointLight(T.pad, 26, 6, 1.7); L.position.set(0, 0.8, 0.9); f.add(L); f.position.set(px, 0, pz); g.add(f);
  }
  const sun = new THREE.DirectionalLight(T.sun, 2.5); sun.position.set(-4.5, 9, 7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 9, bottom: -6, near: 1, far: 28 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4;
  const hemi = new THREE.HemisphereLight(T.sun, T.amb, 1.35); g.add(sun, sun.target, hemi);
  const spot = new THREE.SpotLight('#fff6df', 0, 22, 0.26, 0.35, 0.6); spot.position.set(0, 10, 4); spot.target.position.set(0, 0, 0); g.add(spot, spot.target);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(2.1, 11, 40, 1, true), new THREE.MeshBasicMaterial({ color: '#fff3cf', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); cone.position.y = 5.4; g.add(cone);
  const fog = new THREE.Fog(T.sky, 13 / Math.max(0.2, ST.fog), 30 / Math.max(0.2, ST.fog));
  const raysAt = (t) => { let v = sc.rays === false ? 0 : sc.rays === true || sc.rays === undefined ? 1 : 0; for (const e of sc.events) if (e.type === 'rays') { const u = clamp((t - e.t) / (e.dur ?? 0.6)); if (t >= e.t) v = lerp(v, e.on === false ? 0 : 1, E.soft(u)); } return v; };
  const darkAt = (t) => { let v = 0; for (const e of sc.events) if (e.type === 'dark' && t >= e.t) v = lerp(v, e.level ?? 0.85, E.sineInOut(clamp((t - e.t) / (e.dur ?? 0.25)))); return v; };
  return { group: g, fog, T, bgU,
    update(t, camera) {
      wave(t); const am = raysAt(t), dk = darkAt(t); bgU.amt.value = am; bgU.rot.value = t * 0.32 * ST.spin; bgU.dark.value = dk * 0.92;
      const v = new THREE.Vector3(0, 3.1, -14).project(camera); bgU.c.value.set(v.x / 2 + 0.5, v.y / 2 + 0.5); bgU.asp.value = camera.aspect;
      let sp = 0, sx = 0; for (const e of sc.events) if (e.type === 'spotlight' && t >= e.t && (e.end === undefined || t < e.end)) { sp = E.sineInOut(clamp((t - e.t) / 0.24)); sx = e.at?.[0] ?? 0; const S = e.sweep; spot.angle = S ? 0.13 : 0.26; cone.scale.set(S ? 0.52 : 1, 1, S ? 0.52 : 1); if (S) { const n = S.length - 1, v = clamp((t - e.t) / (e.dur ?? 1)) * n, i = Math.min(n - 1, Math.floor(v)); sx += lerp(S[i], S[i + 1], E.sineInOut(v - i)); } }
      spot.intensity = sp * 260; spot.position.x = sx; spot.target.position.x = sx; cone.position.x = sx; cone.material.opacity = sp * 0.13;
      sun.intensity = 2.5 * ST.light * (1 - dk) * lerp(0.82, 1, am); hemi.intensity = 1.35 * ST.light * (1 - dk * 0.93) * lerp(0.86, 1, am); fog.color.set(T.sky).lerp(new THREE.Color(T.rays[0]), am * 0.55).multiplyScalar(1 - dk * 0.9);
      if (pad) pad.material.color.set(T.pad).multiplyScalar(1 + 0.25 * Math.sin(t * 5));
      let fz = -1; for (const e of sc.events) if (e.type === 'freeze' && t >= e.t) { fz = 15 * E.sineInOut(clamp((t - e.t) / (e.dur ?? 1.4))) + 0.3; kit.U.uFz.value.set(e.at?.[0] ?? 0, e.at?.[2] ?? -1, fz, 1); }
      if (fz < 0) kit.U.uFz.value.z = T.snow && sc.set !== 'x' ? -1 : -1;
    } };
}
