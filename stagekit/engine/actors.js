// Official character frames on a camera-facing plane, with outline, silhouette, hit-flash and a real cast shadow.
import * as THREE from 'three';
import { clamp, lerp, xform, E, talkLevel } from './util.js';

const cache = new Map(); // clip uid + frame -> Promise<ImageBitmap>, small LRU so long clips do not fill memory
export const quality = { maxH: 0 }; // preview decodes large frames smaller; 0 = full size
export function bitmap(clip, f) {
  const small = quality.maxH && clip.height > quality.maxH * 1.3, key = `${clip.uid}/${f}/${small ? quality.maxH : 0}`;
  if (cache.has(key)) { const v = cache.get(key); cache.delete(key); cache.set(key, v); return v; }
  const p = createImageBitmap(clip.blobs[f], { imageOrientation: 'flipY', premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none', ...(small ? { resizeHeight: quality.maxH, resizeWidth: Math.max(1, Math.round((clip.width * quality.maxH) / clip.height)), resizeQuality: 'medium' } : {}) });
  cache.set(key, p); if (cache.size > 120) cache.delete(cache.keys().next().value);
  return p;
}
const PADDING = 0.12;
const frag = `varying vec2 vUv; uniform sampler2D map; uniform vec2 px,so; uniform float ow,gw,op,white,fill,sr,sk; uniform vec3 oc,gc,fc,tint,sc;
vec4 T(vec2 u){vec2 i=step(vec2(0.),u)*step(u,vec2(1.));return texture2D(map,u)*i.x*i.y;}
float soft(vec2 u){float a=T(u).a;for(int i=0;i<12;i++){float t=float(i)*.5236;vec2 d=vec2(cos(t),sin(t))*px*sr;a+=T(u+d).a+T(u+d*.5).a;}return a/25.;}
vec3 lin(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
float ring(float w){float a=0.;for(int i=0;i<20;i++){float t=float(i)*.31416;vec2 d=vec2(cos(t),sin(t))*px*w;a=max(a,T(vUv+d).a);a=max(a,T(vUv+d*.55).a);}return a;}
void main(){ vec4 s=T(vUv); vec3 c=s.a>.001?s.rgb/s.a:vec3(0.); c=lin(clamp(c,0.,1.))*tint; c=mix(c,fc,fill); c=mix(c,vec3(1.),white);
 float o=ow>0.?smoothstep(.25,.75,ring(ow)):0.; float g=gw>0.?ring(ow+gw):0.; float a=max(max(s.a,o),g*.95); float sa=sk>0.?(sr>0.?soft(vUv-so):T(vUv-so).a)*sk:0.,A=a+sa*(1.-a); if(A*op<.02)discard;
 vec3 under=mix(gc,oc,o); vec3 col=mix(under,c,s.a); gl_FragColor=vec4((col*a+sc*sa*(1.-a))/A,A*op); }`;

export function buildActor(kit, a, clips) {
  const root = new THREE.Group(), flip = new THREE.Group(); root.add(flip);
  const bs = a.base || {}, U = { so: { value: new THREE.Vector2() }, sr: { value: 0 }, sk: { value: bs.soft ?? (bs.hard ? 1 : 0) }, sc: { value: new THREE.Color(bs.hard || '#1a1208') }, map: { value: null }, px: { value: new THREE.Vector2() }, ow: { value: 7 }, gw: { value: 0 }, op: { value: 1 }, white: { value: 0 }, fill: { value: 0 }, oc: { value: new THREE.Color(a.outlineColor || bs.outlineColor || '#0d0716') }, gc: { value: new THREE.Color(a.glow || '#fff') }, fc: { value: new THREE.Color(a.fillColor || '#07040f') }, tint: { value: new THREE.Color(a.tint || '#fff') } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: U, vertexShader: `varying vec2 vUv;void main(){vUv=uv*${(1 + 2 * PADDING).toFixed(3)}-${PADDING.toFixed(3)};gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: frag, transparent: true, side: THREE.DoubleSide }));
  m.renderOrder = 3; flip.add(m); const cast = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); cast.castShadow = a.shadow !== false; flip.add(cast);
  if (bs.stand && a.stand !== false) { const w = (a.height ?? 2.4) * 0.36, b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, 0.42), new THREE.MeshStandardMaterial({ color: bs.stand, roughness: 1 })); b.position.y = 0.035; b.castShadow = b.receiveShadow = true; flip.add(b); }
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaTest: 0.5, side: THREE.DoubleSide }); cast.customDepthMaterial = depth;
  const blobTex = (() => { const c = new OffscreenCanvas(128, 128), g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, 'rgba(10,2,20,.62)'); r.addColorStop(1, 'rgba(10,2,20,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.42), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.02; blob.renderOrder = 1; blob.visible = a.shadow !== false; root.add(blob);
  const texs = new Map();
  const H = a.height ?? 2.4; let shown = null;

  // Which clip segment and frame is on screen at time t.
  function pick(t) {
    let seg = a.play[0]; for (const p of a.play) if (t >= p.t) seg = p;
    const c = clips[seg.clip]; if (!c) return null; const sp = seg.speed ?? 1, from = Math.min(seg.from ?? 0, Math.max(0, c.duration - 0.04)), to = Math.min(seg.to ?? c.duration, c.duration); let ct = from + Math.max(0, t - seg.t) * sp;
    if (ct >= to) { if (seg.loop) ct = from + ((ct - from) % Math.max(0.03, to - from)); else ct = to - 1e-3; }
    return { c, f: clamp(Math.floor(ct * c.fps + 1e-4), 0, c.frames - 1) };
  }
  const urlOf = (t) => { const q = pick(t); return q && `${q.c.uid}/${q.f}/${quality.maxH}`; };
  const vis = (t) => xform(a, t).vis;
  return {
    root, spec: a,
    async load(t) {
      if (!vis(t)) return; const u = urlOf(t); if (!u || texs.has(u)) return; const q = pick(t), b = await bitmap(q.c, q.f); if (texs.has(u)) return;
      const tx = new THREE.Texture(b); tx.flipY = false; tx.colorSpace = THREE.NoColorSpace; tx.generateMipmaps = true; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.anisotropy = 8; tx.needsUpdate = true; texs.set(u, tx);
      if (texs.size > 40) for (const [k, x] of texs) if (k !== u && x !== shown) { x.dispose(); texs.delete(k); break; }
    },
    update(t, camera, ft = t) {
      // ft: pose time. Motion blur moves the body between sub-samples but never blends two drawings.
      const x = xform(a, t), q = pick(ft) || pick(t); root.visible = x.vis && !!q; if (!root.visible) return;
      const tx = texs.get(urlOf(ft)) || texs.get(urlOf(t)); if (tx && tx !== shown) { shown = tx; U.map.value = tx; depth.map = tx; } if (!shown) { root.visible = false; return; }
      const { c } = q; const k = H / c.refHeight, w = c.width * k, h = c.height * k; m.scale.set(w * (1 + 2 * PADDING), h * (1 + 2 * PADDING), 1); cast.scale.set(w, h, 1); m.position.set((c.width / 2 - c.anchorX) * k, h / 2 - (c.height - c.footY) * k, 0); cast.position.copy(m.position);
      let br = 0; if (c.frames === 1) br = Math.sin(t * 5.2 + a.seed) * 0.022; // stills breathe so they never look frozen
      root.position.set(x.p[0], 0, x.p[2]); flip.position.y = x.p[1]; const f = a.flip ? -1 : 1; const tk = talkLevel(a.talk, t) * (c.frames === 1 ? 0.09 : 0.06); flip.scale.set(x.sx * f * (1 - br * 0.6 - tk * 0.45), x.sy * (1 + br + tk), 1);
      const yaw = Math.atan2(camera.position.x - x.p[0], camera.position.z - x.p[2]) * 0.85; flip.rotation.set(x.rx, yaw + x.ry, x.rz + (a.rz ?? 0) + (a.boil ? Math.sin(Math.floor(t * 6 + 1e-3) * 12.9898 + a.seed) * 0.007 : 0) + (c.frames === 1 ? Math.sin(t * 2.6 + a.seed) * 0.012 : 0), 'YXZ');
      U.px.value.set(1 / c.width, 1 / c.height); U.ow.value = (a.outline ?? bs.outline ?? 0.026) / k; if (bs.soft) { U.so.value.set((0.055 * f) / k / c.width, -0.07 / k / c.height); U.sr.value = 0.06 / k; } else if (bs.hard) U.so.value.set((0.1 * f) / k / c.width, -0.06 / k / c.height); U.op.value = x.op; U.white.value = x.white;
      let sil = a.silhouette === true ? 1 : 0; if (typeof a.silhouette === 'number') sil = t < a.silhouette ? 1 : 1 - E.out(clamp((t - a.silhouette) / 0.18)); U.fill.value = sil; U.gw.value = a.glow && sil > 0.02 ? (0.05 * sil) / k : a.glow && !a.silhouette ? 0.045 / k : 0;
      const up = clamp(x.p[1] / 4); blob.scale.setScalar(H * 0.72 * lerp(1, 0.45, up) * x.sx); blob.material.opacity = (1 - up * 0.8) * x.op;
    },
    dispose() { for (const x of texs.values()) x.dispose(); blobTex.dispose(); },
    box(t) { const x = xform(a, t); if (!x.vis) return null; const W = H * 0.34; return { x: x.p[0], y: x.p[1], z: x.p[2], w: W * x.sx, h: H * x.sy }; },
  };
}
