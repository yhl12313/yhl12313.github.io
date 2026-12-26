// Turns a Fankit GIF, frame-sequence ZIP or picture into trimmed transparent frames. Runs off the main thread.
const MAXH = 1150, median = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];

// disk: hand back a Blob. The browser moves its parts out of memory as they come, so an original of 800 MB fits.
async function download(url, say, total, signal, disk) {
  const r = await fetch(url, { signal }); if (!r.ok) throw new Error(`다운로드 실패 (${r.status})`); const size = +r.headers.get('content-length') || total || 0; if (!r.body) return disk ? r.blob() : new Uint8Array(await r.arrayBuffer()); const kept = []; let held = 0;
  const rd = r.body.getReader(), parts = []; let n = 0, last = 0; for (;;) { let slow; const { value, done } = await Promise.race([rd.read(), new Promise((_, j) => { slow = setTimeout(() => { rd.cancel().catch(() => {}); j(new Error('다운로드가 멈췄습니다')); }, 45000); })]).finally(() => clearTimeout(slow)); if (done) break; parts.push(value); n += value.length; if (disk && (held += value.length) > 24e6) { kept.push(new Blob(parts)); parts.length = held = 0; } if (performance.now() - last > 120) { last = performance.now(); say({ stage: 'download', done: n, total: size }); } }
  if (disk) { if (total && n < total * 0.9) throw new Error('다운로드가 끊겼습니다'); return new Blob([...kept, ...parts]); }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}

// ---- GIF -------------------------------------------------------------------
function lzw(min, data, out) {
  const clear = 1 << min, eoi = clear + 1, prefix = new Uint16Array(4097), suffix = new Uint8Array(4097), stack = new Uint8Array(4097); for (let i = 0; i < clear; i++) suffix[i] = i;
  let size = min + 1, next = eoi + 1, prev = -1, first = 0, bits = 0, nb = 0, op = 0;
  for (let i = 0; i < data.length; i++) {
    bits |= data[i] << nb; nb += 8;
    while (nb >= size) {
      let c = bits & ((1 << size) - 1); bits >>>= size; nb -= size;
      if (c === clear) { size = min + 1; next = eoi + 1; prev = -1; continue; } if (c === eoi) return;
      if (prev < 0) { out[op++] = suffix[c]; prev = c; first = c; continue; }
      const cur = c; let sp = 0; if (c >= next) { stack[sp++] = first; c = prev; } while (c >= clear) { stack[sp++] = suffix[c]; c = prefix[c]; } first = suffix[c]; stack[sp++] = first; while (sp && op < out.length) out[op++] = stack[--sp];
      if (next < 4096) { prefix[next] = prev; suffix[next] = first; next++; if (next === 1 << size && size < 12) size++; } prev = cur;
    }
  }
}
function* gifFrames(b) {
  const u16 = (o) => b[o] | (b[o + 1] << 8); if (b[0] !== 71 || b[1] !== 73) throw new Error('GIF 형식이 아닙니다'); const W = u16(6), H = u16(8); let p = 13, gct = null; if (b[10] & 128) { const n = 3 << ((b[10] & 7) + 1); gct = b.subarray(13, 13 + n); p += n; }
  const px = new Uint8ClampedArray(W * H * 4); let g = { delay: 4, trans: -1, disp: 0 }; const blocks = () => { const parts = []; let n = 0; while (b[p]) { parts.push(b.subarray(p + 1, p + 1 + b[p])); n += b[p]; p += b[p] + 1; } p++; const o = new Uint8Array(n); let k = 0; for (const q of parts) { o.set(q, k); k += q.length; } return o; };
  while (p < b.length) {
    const t = b[p++]; if (t === 0x3b) break;
    if (t === 0x21) { const l = b[p++]; if (l === 0xf9) { const f = b[p + 1]; g = { delay: u16(p + 2) || 10, trans: f & 1 ? b[p + 4] : -1, disp: (f >> 2) & 7 }; } blocks(); continue; } if (t !== 0x2c) continue;
    const x = u16(p), y = u16(p + 2), w = u16(p + 4), h = u16(p + 6), fl = b[p + 8]; p += 9; let ct = gct; if (fl & 128) { const n = 3 << ((fl & 7) + 1); ct = b.subarray(p, p + n); p += n; } const min = b[p++], idx = new Uint8Array(w * h); lzw(min, blocks(), idx);
    const save = g.disp === 3 ? px.slice() : null, rows = []; if (fl & 64) for (const [s, d] of [[0, 8], [4, 8], [2, 4], [1, 2]]) for (let r = s; r < h; r += d) rows.push(r);
    for (let r = 0; r < h; r++) { const yy = (fl & 64 ? rows[r] : r) + y; if (yy >= H) continue; for (let c = 0; c < w; c++) { const i = idx[r * w + c]; if (i === g.trans || x + c >= W) continue; const o = (yy * W + x + c) * 4; px[o] = ct[i * 3]; px[o + 1] = ct[i * 3 + 1]; px[o + 2] = ct[i * 3 + 2]; px[o + 3] = 255; } }
    yield { px, W, H, delay: g.delay };
    if (save) px.set(save); else if (g.disp === 2) for (let r = y; r < Math.min(H, y + h); r++) px.fill(0, (r * W + x) * 4, (r * W + Math.min(W, x + w)) * 4); g = { delay: 4, trans: -1, disp: 0 };
  }
}

// GIF edges are hard and carry a pale matte: drop the outermost pixel and soften the next one.
function trimEdge(px, W, H) { const o = px.slice(), a = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : px[(y * W + x) * 4 + 3]), cut = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (a(x, y) && !(a(x - 1, y) && a(x + 1, y) && a(x, y - 1) && a(x, y + 1))) { cut[y * W + x] = 1; o[(y * W + x) * 4 + 3] = 0; } for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (o[i * 4 + 3] && (cut[i - 1] || cut[i + 1] || cut[i - W] || cut[i + W])) o[i * 4 + 3] = 170; } return o; }

// ---- ZIP -------------------------------------------------------------------
function zipEntries(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.length); let e = b.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('ZIP 형식이 아닙니다'); const n = v.getUint16(e + 10, true); let p = v.getUint32(e + 16, true); const out = [];
  for (let i = 0; i < n; i++) { const m = v.getUint16(p + 10, true), cs = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true), name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl)), s = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true); out.push({ name, packed: () => ({ raw: b.slice(s, s + cs), zipped: !!m }), async data() { const raw = b.subarray(s, s + cs); if (!m) return raw; return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); } }); p += 46 + nl + xl + cl; }
  return out.filter((x) => !/__MACOSX|\/\.|^\./.test(x.name));
}

// The same list for a ZIP kept as a Blob: only the index is read, and each file when it is needed.
async function zipIndex(blob) {
  const read = async (a, b) => new Uint8Array(await blob.slice(a, b).arrayBuffer()), view = (u) => new DataView(u.buffer), tail = view(await read(Math.max(0, blob.size - 66000), blob.size)); let e = tail.byteLength - 22; while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('ZIP 형식이 아닙니다');
  const end = Math.max(0, blob.size - 66000) + e, len = tail.getUint32(e + 12, true), n = tail.getUint16(e + 10, true), lost = Math.max(0, tail.getUint32(e + 16, true) + len - end), at = tail.getUint32(e + 16, true) - lost, cd = await read(at, at + len), // lost: a file in the Fan Kit whose first bytes are missing (Kaze's defeat)
    v = view(cd), out = []; let p = 0;
  for (let i = 0; i < n; i++) { const m = v.getUint16(p + 10, true), cs = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true) - lost; out.push({ name: new TextDecoder().decode(cd.subarray(p + 46, p + 46 + nl)), gone: lo < 0, async packed() { const h = view(await read(lo, lo + 30)), s = lo + 30 + h.getUint16(26, true) + h.getUint16(28, true); return { raw: await read(s, s + cs), zipped: !!m }; } }); p += 46 + nl + xl + cl; }
  return out.filter((x) => !/__MACOSX|\/\.|^\./.test(x.name));
}

// ---- trim ------------------------------------------------------------------
function bboxOf(d, W, H, k = 1) { let x1 = W, x2 = -1, y1 = H, y2 = -1; for (let y = 0; y < H; y++) for (let x = 0, o = y * W * 4 + 3; x < W; x++, o += 4) if (d[o] > 24) { if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y; } return x2 < 0 ? null : [x1 * k, (x2 + 1) * k - 1, y1 * k, (y2 + 1) * k - 1]; }
// Standing height and feet come from the median box: clips throw objects far above the body.
function plan(all, known, spot) {
  if (!all.length) throw new Error('투명 배경을 찾지 못했습니다'); const tall = all.map((b) => b[3] - b[2]).sort((a, b) => a - b)[Math.floor(all.length * 0.9)], boxes = all.filter((b) => b[3] - b[2] > tall * 0.35); // clips where the character is off screen for a while
  const foot = spot?.foot ?? median(boxes.map((b) => b[3])), ref = spot?.ref || known || median(boxes.map((b) => Math.min(b[3], foot) - b[2] + 1).filter((v) => v > 0).sort((a, b) => a - b).slice(0, Math.ceil(boxes.length * 0.8))), still = boxes.filter((b) => b[3] - b[2] < ref * 1.25), cx = spot?.cx ?? median((still.length ? still : boxes).map((b) => (b[0] + b[1]) / 2));
  const x1 = Math.floor(Math.max(Math.min(...boxes.map((b) => b[0])), cx - ref * 1.4)), x2 = Math.ceil(Math.min(Math.max(...boxes.map((b) => b[1])), cx + ref * 1.4)), y1 = Math.floor(Math.max(Math.min(...boxes.map((b) => b[2])), foot - ref * 1.9)), y2 = Math.ceil(Math.min(Math.max(...boxes.map((b) => b[3])), foot + ref * 0.2));
  const pad = Math.ceil(ref * 0.03) + 1, w = x2 - x1 + 1 + pad * 2, h = y2 - y1 + 1 + pad * 2, k = Math.min(1, MAXH / ref), W = Math.max(2, Math.round((w * k) / 2) * 2), H = Math.max(2, Math.round((h * k) / 2) * 2);
  return { sx: x1 - pad, sy: y1 - pad, w, h, W, H, k, meta: { width: W, height: H, refHeight: +(ref * k).toFixed(1), anchorX: +((cx - x1 + pad) * k).toFixed(1), footY: +((foot - y1 + pad) * k).toFixed(1), lowRes: ref * k < 500 } };
}
async function crop(src, P) { const c = new OffscreenCanvas(P.W, P.H), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, -P.sx * P.k, -P.sy * P.k, src.width * P.k, src.height * P.k); return c.convertToBlob({ type: 'image/webp', quality: 0.95 }); }
async function pool(list, n, fn) { const out = Array(list.length); let i = 0; await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => { while (i < list.length) { const k = i++; out[k] = await fn(list[k], k); } })); return out; }

// ---- same size as the GIF ------------------------------------------------------
// The sequence takes its scale and feet from the GIF it replaces: a rope or a thrown prop can make the two measure differently. Compares the outline of matching frames; null = no clear match.
const CORES = Math.max(3, Math.min(6, (navigator.hardwareConcurrency || 4) >> 1));
const edgesOf = (c) => pool(c.blobs, CORES, async (b) => { const im = await createImageBitmap(b), k = Math.max(1, Math.max(im.width, im.height) / 320), w = Math.max(1, Math.round(im.width / k)), h = Math.max(1, Math.round(im.height / k)), g = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, w, h); const sx = im.width / w, sy = im.height / h; im.close(); const q = bboxOf(g.getImageData(0, 0, w, h).data, w, h); return q && [q[0] * sx, (q[1] + 1) * sx, q[2] * sy, (q[3] + 1) * sy]; });
// The GIF shows either every picture of the sequence, thinned out, or a stretch of it. Thinned out would mean the original runs at up to 60 a second.
const thinned = (sd, frames) => frames / (sd.frames / sd.fps) <= 62;
// long: much longer than the GIF. start: only the first pictures were measured, to see whether the GIF simply begins there.
function sizeFrom(sd, A, B, frames, long, start) {
  let trim = false; const off = (v, j) => trim && Math.abs(v - sd.canvas[j]) < 2.5; // where the picture is cut off by the border of the GIF, its outline says nothing
  const fit = (at, every = 1) => {
    let P = [], r = 0, dx = 0, dy = 0, err = Infinity; A.forEach((a, i) => { const b = i % every ? null : B[at(i)]; if (a && b && a[3] - a[2] > sd.refHeight * 0.3) for (let j = 0; j < 4; j++) if (!off(a[j], j)) P.push([a[j], b[j], j > 1]); });
    for (let n = 0; n < 3 && P.length > 7; n++) {
      const m = [0, 1].map((ax) => { const Q = P.filter((p) => +p[2] === ax), l = Q.length || 1; return [Q.reduce((s, p) => s + p[0], 0) / l, Q.reduce((s, p) => s + p[1], 0) / l]; }); let u = 0, v = 0; for (const [a, b, y] of P) { const [ma, mb] = m[+y]; u += (a - ma) * (b - mb); v += (a - ma) ** 2; }
      r = u / v; dx = m[0][1] - r * m[0][0]; dy = m[1][1] - r * m[1][0]; const e = P.map(([a, b, y]) => Math.abs(b - r * a - (y ? dy : dx))), md = median(e); err = md / r / sd.refHeight; P = P.filter((_, i) => e[i] <= md * 3 + 0.5);
    }
    return { r, dx, dy, err };
  };
  const every = long ? Math.ceil(sd.frames / 120) : 1, find = () => {
    let q = !start && thinned(sd, frames) ? { ...fit((i) => Math.min(frames - 1, Math.floor((i * frames) / sd.frames + 1e-4))), at: -1 } : { err: Infinity };
    for (const rate of long ? [1, 2, 3, 4] : [1]) for (let o = 0; o + (sd.frames - 1) * rate < frames; o++) { const w = fit((i) => o + i * rate, every); if (w.err < q.err) q = { ...w, at: o, rate }; } // Juju's win takes every third picture
    return every > 1 && q.at >= 0 ? { ...q, ...fit((i) => q.at + i * q.rate) } : q;
  };
  let q = find(); if (sd.canvas && (long || q.err >= 0.03)) { trim = true; const w = find(); if (w.err < q.err) q = w; }
  return q.err < (start ? 0.01 : 0.03) && q.r > 0 ? { ref: sd.refHeight * q.r, cx: sd.anchorX * q.r + q.dx, foot: sd.footY * q.r + q.dy, at: q.at, rate: q.rate || 1, err: q.err } : null;
}

// ---- MP4 of an official badge animation ----------------------------------------------------------
// The Fan Kit CDN serves its MOV files as H.264 on black. Read the picture track of the file, sample by sample.
function mp4Track(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.length), u32 = (o) => v.getUint32(o), tag = (o) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);
  const kids = (s, e) => { const L = []; for (let p = s; p + 8 <= e; ) { let n = u32(p), h = 8; if (n === 1) { n = Number(v.getBigUint64(p + 8)); h = 16; } if (!n) n = e - p; if (n < h) break; L.push({ t: tag(p + 4), s: p + h, e: p + n }); p += n; } return L; }, sub = (x, t) => x && kids(x.s, x.e).find((q) => q.t === t);
  const moov = kids(0, b.length).find((x) => x.t === 'moov'); for (const trak of moov ? kids(moov.s, moov.e).filter((x) => x.t === 'trak') : []) {
    const mdia = sub(trak, 'mdia'), hd = sub(mdia, 'hdlr'); if (!hd || tag(hd.s + 8) !== 'vide') continue; const st = sub(sub(mdia, 'minf'), 'stbl'), md = sub(mdia, 'mdhd'), scale = u32(md.s + (b[md.s] ? 20 : 12)), S = (t) => sub(st, t)?.s;
    const e = S('stsd') + 8, avcC = kids(e + 86, e + u32(e)).find((x) => x.t === 'avcC'); if (!avcC) break; const desc = b.slice(avcC.s, avcC.e), z = S('stsz'), n = u32(z + 8), size = (i) => u32(z + 4) || u32(z + 12 + i * 4), co = S('stco') ?? S('co64'), wide = !S('stco'), nc = u32(co + 4), sc = S('stsc'), ns = u32(sc + 4), out = [];
    for (let c = 0, r = 0, i = 0; c < nc && i < n; c++) { while (r + 1 < ns && u32(sc + 8 + (r + 1) * 12) <= c + 1) r++; let at = wide ? Number(v.getBigUint64(co + 8 + c * 8)) : u32(co + 8 + c * 4); for (let k = u32(sc + 12 + r * 12); k-- && i < n; i++) { out.push({ at, n: size(i) }); at += size(i); } }
    const runs = (o, fn) => { if (o === undefined) return; let i = 0; for (let k = 0; k < u32(o + 4); k++) for (let c = u32(o + 8 + k * 8); c-- && i < n; i++) fn(out[i], v.getInt32(o + 12 + k * 8)); }; let t = 0; runs(S('stts'), (x, d) => { x.dts = t; x.d = d; t += d; }); runs(S('ctts'), (x, d) => { x.off = d; });
    const ss = S('stss'), key = ss === undefined ? null : new Set(Array.from({ length: u32(ss + 4) }, (_, i) => u32(ss + 8 + i * 4) - 1)); return { codec: 'avc1.' + [1, 2, 3].map((i) => desc[i].toString(16).padStart(2, '0')).join(''), desc, fps: (n * scale) / t, samples: out.map((x, i) => ({ key: !key || key.has(i), ts: Math.round(((x.dts + (x.off || 0)) / scale) * 1e6), data: b.subarray(x.at, x.at + x.n) })) };
  }
  throw new Error('영상을 읽지 못했습니다');
}
// Black that reaches the border is background. What stays keeps an even black outline, as the badge has in the game; black inside the drawing is left alone.
function matte(px, W, H, R = 8) {
  const N = W * H, out = new Uint8Array(N), q = new Int32Array(N); let n = 0; const go = (i) => { if (!out[i] && px[i * 4] < 30 && px[i * 4 + 1] < 30 && px[i * 4 + 2] < 30) { out[i] = 1; q[n++] = i; } };
  for (let x = 0; x < W; x++) { go(x); go(N - 1 - x); } for (let y = 0; y < H; y++) { go(y * W); go(y * W + W - 1); } for (let k = 0; k < n; k++) { const i = q[k], x = i % W; if (x) go(i - 1); if (x < W - 1) go(i + 1); if (i >= W) go(i - W); if (i < N - W) go(i + W); }
  const D = new Float32Array(N), a = 1, b = 1.4142; for (let i = 0; i < N; i++) D[i] = out[i] ? 99 : 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!D[i]) continue; let d = D[i]; if (x) d = Math.min(d, D[i - 1] + a); if (y) { d = Math.min(d, D[i - W] + a); if (x) d = Math.min(d, D[i - W - 1] + b); if (x < W - 1) d = Math.min(d, D[i - W + 1] + b); } D[i] = d; }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (!D[i]) continue; let d = D[i]; if (x < W - 1) d = Math.min(d, D[i + 1] + a); if (y < H - 1) { d = Math.min(d, D[i + W] + a); if (x) d = Math.min(d, D[i + W - 1] + b); if (x < W - 1) d = Math.min(d, D[i + W + 1] + b); } D[i] = d; if (d > R) px[i * 4 + 3] = Math.max(0, 255 * (1 - (d - R) / 1.6)); }
}
// All eight badges share one frame, so they come out the same size and stand on the same line.
const RANK = { x: 142, y: 142, w: 776, h: 800, mid: 512, foot: 790, ref: 560 };
async function badge(raw) { const { w, h } = RANK, d = new ImageData(new Uint8ClampedArray(raw.buffer), w, h), c = new OffscreenCanvas(w, h); matte(d.data, w, h); c.getContext('2d').putImageData(d, 0, 0); return c.convertToBlob({ type: 'image/webp', quality: 0.94 }); }

// Frames are decoded and packed by a few helpers side by side; without nested workers they run here.
function team() {
  let W = []; try { W = Array.from({ length: CORES }, () => { const w = new Worker(self.location.href); w.free = true; return w; }); } catch { return { size: 2, run: (a) => JOBS.frame(a), end() {} }; }
  let id = 0; return { size: W.length, end: () => W.forEach((w) => w.terminate()), run: (args) => new Promise((r, j) => { const w = W.find((x) => x.free); w.free = false; w.onmessage = ({ data: d }) => { w.free = true; d.error ? j(new Error(d.error)) : r(d.ok); }; w.onerror = () => { w.free = true; j(new Error('프레임을 풀지 못했습니다')); }; w.postMessage({ id: ++id, type: 'frame', args }, [args.raw.buffer, ...(args.over ? [args.over.raw.buffer] : [])]); }) };
}

let turn = Promise.resolve();
const JOBS = {
  async gif({ url, blob }, say) {
    const b = blob ? new Uint8Array(await blob.arrayBuffer()) : await download(url, say), boxes = [], D = []; for (const f of gifFrames(b)) { const q = bboxOf(f.px, f.W, f.H); if (q) boxes.push(q); D.push(f.delay); } const n = D.length;
    const P = plan(boxes), blobs = []; let src = null, canvas; for (const f of gifFrames(b)) { canvas ??= [-P.sx, f.W - P.sx, -P.sy, f.H - P.sy].map((v) => v * P.k); src ??= new OffscreenCanvas(f.W, f.H); src.getContext('2d').putImageData(new ImageData(trimEdge(f.px, f.W, f.H), f.W, f.H), 0, 0); blobs.push(await crop(src, P)); if (blobs.length % 12 === 0) say({ stage: 'frames', done: blobs.length, total: n }); }
    // GIF times are whole 1/100 s, so the Fan Kit's 30 and 60 pictures a second read as 33.3 and 50. It also stops a GIF at 500 pictures and leaves all the time that is left on the last one.
    const each = D.slice(0, -1).reduce((s, d) => s + d, 0) / (n - 1), held = n > 8 && D[n - 1] > each * 4, raw = 100 / (held ? each : D.reduce((s, d) => s + d, 0) / n), near = (v) => url && Math.abs(raw - v) < 0.6, fps = near(100 / 3) ? 30 : near(50) ? 60 : raw;
    return { ...P.meta, frames: n, fps, duration: n / fps, kind: 'gif', paced: true, canvas, blobs };
  },
  // over: a second sequence drawn on top of the first, frame by frame: { url, size, at: [x, y] in the first }.
  async zip({ url, size, sd, only, over }, say, signal) {
    const total = size + (over?.size || 0), part = (from) => (p) => say({ ...p, done: from + p.done, total }), b = await download(url, part(0), size, signal, true), b2 = over && (await download(over.url, part(size), over.size, signal, true)); let free; const mine = turn; turn = new Promise((r) => { free = r; }); await mine; // several download together, one unpacks at a time
    try { return await this.unpack({ b, sd, only, over: over && { b: b2, at: over.at } }, say, signal); } finally { free(); }
  },
  async unpack({ b, sd, only, over }, say, signal) {
    const list = async (z) => (await zipIndex(z)).filter((e) => /\.png$/i.test(e.name)).sort((p, q) => p.name.localeCompare(q.name, 'en', { numeric: true })), E = await list(b), E2 = over && (await list(over.b)); if (E.length < 2) throw new Error('프레임 시퀀스가 없습니다'); let n = 0;
    // A GIF can be a short cut out of a long sequence: then every picture is measured to find where it starts, and only that stretch is kept.
    const long = sd && E.length - sd.frames > 240, step = long ? 1 : Math.max(2, Math.floor(E.length / 60)); let all = long ? sd.frames * 2 + 16 : E.length + Math.ceil(E.length / step); const seen = Array(E.length).fill(null), T = team(), one = async (i, P) => { if (signal?.aborted) throw new Error('멈춤'); const r = E[i].gone ? null : await T.run({ ...(await E[i].packed()), P, only, ...(E2?.[i] ? { over: { ...(await E2[i].packed()), at: over.at } } : {}) }); say({ stage: 'frames', done: ++n, total: all }); return r; };
    try {
      const look = (from, to) => pool(E.map((_, i) => i).filter((i) => i >= from && i < to && i % step === 0), T.size, async (i) => { seen[i] = await one(i); }), size = (n, ...how) => sizeFrom(sd, edges, seen.slice(0, n).map((b) => b && [b[0], b[1] + 1, b[2], b[3] + 1]), n, ...how), edges = sd && (await edgesOf(sd)), head = long ? sd.frames + 8 : 0; let spot = null;
      if (long) { await look(0, head); spot = size(head, false, true); } if (!spot) { if (long) all = E.length + head; await look(head, E.length); if (sd) spot = size(E.length, long); } if (sd && !spot) return { differs: true }; // some files hold another skin (Gray's win is the detective)
      const cut = long && spot.at >= 0, rate = cut ? spot.rate : 1, whole = rate === 1 && sd?.frames >= 500 && E.length - Math.max(0, spot.at) <= 900, z = cut && !whole ? Math.min(E.length, spot.at + (sd.frames + 4) * rate) : E.length, keep = []; for (let i = cut ? Math.max(spot.at % rate, spot.at - 4 * rate) : 0; i < z; i += rate) keep.push(i); all = n + keep.length; // the Fan Kit stops its GIFs at 500 pictures: the ending comes back unless it is very long
      const P = plan(keep.map((i) => seen[i]).filter(Boolean), 0, spot), blobs = await pool(keep, T.size, (i) => one(i, P)); return { ...P.meta, frames: blobs.length, fps: 30, duration: blobs.length / 30, kind: 'sequence', hd: true, whole, blobs };
    } finally { T.end(); }
  },
  // One frame of a sequence: its outline when P is missing, otherwise the trimmed picture.
  async frame({ raw, zipped, P, only, over, badge: b }) {
    if (b) return badge(raw);
    const open = async (f) => createImageBitmap(f.zipped ? await new Response(new Blob([f.raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob() : new Blob([f.raw])); let im = await open({ raw, zipped }); if (only) { const whole = im; im = await createImageBitmap(whole, ...only); whole.close(); }
    if (over) { const top = await open(over), c = new OffscreenCanvas(im.width, im.height), g = c.getContext('2d'); g.drawImage(im, 0, 0); g.drawImage(top, over.at[0] - (only?.[0] || 0), over.at[1] - (only?.[1] || 0)); im.close(); top.close(); im = c.transferToImageBitmap(); }
    try { if (P) return await crop(im, P); const k = Math.max(1, Math.max(im.width, im.height) / 480), w = Math.round(im.width / k), h = Math.round(im.height / k), g = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, w, h); return bboxOf(g.getImageData(0, 0, w, h).data, w, h, k); } finally { im.close(); }
  },
  // The GIF often leaves out the first frames of the sequence. Find where it starts; -1 = it is the same motion resampled.
  async align({ sd, hd, sized }) {
    const m = sized ? null : sizeFrom(sd, await edgesOf(sd), await edgesOf(hd), hd.frames), body = m ? { refHeight: +m.ref.toFixed(1), anchorX: +m.cx.toFixed(1), footY: +m.foot.toFixed(1), lowRes: m.ref < 500 } : {}; hd = { ...hd, ...body };
    const S = 96, thumb = (c) => { const m = new Map(); return async (i) => { if (!c.blobs[i]) return new Uint8ClampedArray(S * S * 4); if (!m.has(i)) { const im = await createImageBitmap(c.blobs[i]), k = 50 / c.refHeight, o = new OffscreenCanvas(S, S), g = o.getContext('2d', { willReadFrequently: true }); g.drawImage(im, S / 2 - c.anchorX * k, S * 0.75 - c.footY * k, im.width * k, im.height * k); im.close(); m.set(i, g.getImageData(0, 0, S, S).data); } return m.get(i); }; };
    const extra = hd.frames - sd.frames; if (extra < 0) return { offset: -1, body }; const A = thumb(sd), B = thumb(hd), step = Math.max(1, Math.floor(sd.frames / 16)), pick = []; for (let i = 0; i < sd.frames; i += step) pick.push(i);
    const score = async (at) => { let s = 0; for (const i of pick) { const a = await A(i), b = await B(at(i)); for (let k = 0; k < a.length; k++) s += Math.abs(a[k] - b[k]); } return s; }; let best = thinned(sd, hd.frames) ? await score((i) => Math.min(hd.frames - 1, Math.floor((i * hd.frames) / sd.frames + 1e-4))) : Infinity, offset = extra ? -1 : 0;
    for (let o = 0; o <= extra; o++) { const s = await score((i) => i + o); if (s < best) { best = s; offset = o; } } return { offset, body };
  },
  async image({ url, blob, ref }, say) {
    const im = await createImageBitmap(blob || new Blob([await download(url, say)])), k = Math.max(1, Math.max(im.width, im.height) / 1600), w = Math.round(im.width / k), h = Math.round(im.height / k), c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, w, h); const box = bboxOf(g.getImageData(0, 0, w, h).data, w, h, k), P = plan(box ? [box] : [[0, im.width - 1, 0, im.height - 1]], ref || (url && box ? Math.max(box[3] - box[2] + 1, (box[1] - box[0] + 1) * 0.98) : 0)); // a body wider than tall is sized by its width, or it fills the screen
    return { ...P.meta, frames: 1, fps: 1, duration: 1, kind: 'still', blobs: [await crop(im, P)] };
  },
  async rank({ url }, say) {
    const { x, y, w, h, mid, foot, ref } = RANK, meta = { width: w, height: h, refHeight: ref, anchorX: mid - x, footY: foot - y, lowRes: false }, g = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true }), read = (src) => { g.drawImage(src, -x, -y); return new Uint8Array(g.getImageData(0, 0, w, h).data.buffer); };
    const still = async () => { const im = await createImageBitmap(new Blob([await download(url + '?width=1024&format=webp', say)])); return { ...meta, frames: 1, fps: 1, duration: 1, kind: 'still', fallback: true, blobs: [await badge(read(im))] }; };
    if (!self.VideoDecoder) return still(); const T = mp4Track(await download(url + '?width=1024&format=mp4', say)), cfg = { codec: T.codec, description: T.desc }; if (!(await VideoDecoder.isConfigSupported(cfg).catch(() => ({}))).supported) return still();
    const crew = team(), todo = [], got = []; let busy = 0, done = 0, bad = null, wake = null; const next = () => { while (busy < crew.size && todo.length) { const { at, raw } = todo.shift(); busy++; crew.run({ raw, badge: true }).then((blob) => { got.push({ at, blob }); if (++done % 6 === 0) say({ stage: 'frames', done, total: T.samples.length }); }, (e) => { bad = e; }).finally(() => { busy--; next(); }); } wake?.(); }, calm = (ok) => new Promise((r) => { const see = () => { if (bad || ok()) { wake = null; r(); } }; wake = see; see(); });
    const dec = new VideoDecoder({ error: (e) => { bad = e; wake?.(); }, output: (f) => { try { todo.push({ at: f.timestamp, raw: read(f) }); } catch (e) { bad = e; } finally { f.close(); } next(); } });
    try { dec.ondequeue = () => wake?.(); dec.configure(cfg); for (const s of T.samples) { await calm(() => dec.decodeQueueSize < 6 && todo.length < 8); if (bad) break; dec.decode(new EncodedVideoChunk({ type: s.key ? 'key' : 'delta', timestamp: s.ts, data: s.data })); } if (!bad) await dec.flush(); await calm(() => !todo.length && !busy); } catch (e) { bad ??= e; } finally { if (dec.state !== 'closed') dec.close(); crew.end(); }
    if (bad || !got.length) throw new Error('이 영상을 풀지 못했습니다'); got.sort((a, b) => a.at - b.at); return { ...meta, frames: got.length, fps: T.fps, duration: got.length / T.fps, kind: 'video', blobs: got.map((q) => q.blob) };
  },
  async sounds({ blob }) { const E = (await zipIndex(blob)).filter((e) => /\.(mp3|wav|ogg|m4a)$/i.test(e.name)); return Promise.all(E.map(async (e) => { const { raw, zipped } = await e.packed(); return { name: e.name, blob: new Blob([zipped ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer() : raw], { type: 'audio/mpeg' }) }; })); },
  async font({ url }, say) { const e = zipEntries(await download(url, say)).find((x) => /\.(ttf|otf)$/i.test(x.name)); if (!e) throw new Error('글꼴 파일이 없습니다'); return { name: e.name, blob: new Blob([await e.data()], { type: 'font/ttf' }) }; },
};
const live = new Map();
onmessage = async ({ data: { id, type, args } }) => { if (type === 'cancel') return live.get(args)?.abort(); const ctl = new AbortController(); live.set(id, ctl); try { postMessage({ id, ok: await JOBS[type](args, (p) => postMessage({ id, progress: p }), ctl.signal) }); } catch (e) { postMessage({ id, error: e.message || String(e), stopped: ctl.signal.aborted }); } finally { live.delete(id); } };
