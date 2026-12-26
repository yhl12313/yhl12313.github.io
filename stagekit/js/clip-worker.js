// Turns a Fankit GIF, frame-sequence ZIP or picture into trimmed transparent frames. Runs off the main thread.
const MAXH = 1150, median = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];

async function download(url, say, total, signal) {
  const r = await fetch(url, { signal }); if (!r.ok) throw new Error(`다운로드 실패 (${r.status})`); const size = +r.headers.get('content-length') || total || 0; if (!r.body) return new Uint8Array(await r.arrayBuffer());
  const rd = r.body.getReader(), parts = []; let n = 0, last = 0; for (;;) { let slow; const { value, done } = await Promise.race([rd.read(), new Promise((_, j) => { slow = setTimeout(() => { rd.cancel().catch(() => {}); j(new Error('다운로드가 멈췄습니다')); }, 30000); })]).finally(() => clearTimeout(slow)); if (done) break; parts.push(value); n += value.length; if (performance.now() - last > 120) { last = performance.now(); say({ stage: 'download', done: n, total: size }); } }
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
function sizeFrom(sd, A, B, frames) {
  const fit = (at) => {
    let P = [], r = 0, dx = 0, dy = 0, err = Infinity; A.forEach((a, i) => { const b = B[at(i)]; if (a && b && a[3] - a[2] > sd.refHeight * 0.3) for (let j = 0; j < 4; j++) P.push([a[j], b[j], j > 1]); });
    for (let n = 0; n < 3 && P.length > 7; n++) {
      const m = [0, 1].map((ax) => { const Q = P.filter((p) => +p[2] === ax), l = Q.length || 1; return [Q.reduce((s, p) => s + p[0], 0) / l, Q.reduce((s, p) => s + p[1], 0) / l]; }); let u = 0, v = 0; for (const [a, b, y] of P) { const [ma, mb] = m[+y]; u += (a - ma) * (b - mb); v += (a - ma) ** 2; }
      r = u / v; dx = m[0][1] - r * m[0][0]; dy = m[1][1] - r * m[1][0]; const e = P.map(([a, b, y]) => Math.abs(b - r * a - (y ? dy : dx))), md = median(e); err = md / r / sd.refHeight; P = P.filter((_, i) => e[i] <= md * 3 + 0.5);
    }
    return { r, dx, dy, err };
  };
  let q = fit((i) => Math.min(frames - 1, Math.floor((i * frames) / sd.frames + 1e-4))); for (let o = 0; o <= frames - sd.frames; o++) { const w = fit((i) => i + o); if (w.err < q.err) q = w; }
  return q.err < 0.03 && q.r > 0 ? { ref: sd.refHeight * q.r, cx: sd.anchorX * q.r + q.dx, foot: sd.footY * q.r + q.dy } : null;
}

// Frames are decoded and packed by a few helpers side by side; without nested workers they run here.
function team() {
  let W = []; try { W = Array.from({ length: CORES }, () => { const w = new Worker(self.location.href); w.free = true; return w; }); } catch { return { size: 2, run: (a) => JOBS.frame(a), end() {} }; }
  let id = 0; return { size: W.length, end: () => W.forEach((w) => w.terminate()), run: (args) => new Promise((r, j) => { const w = W.find((x) => x.free); w.free = false; w.onmessage = ({ data: d }) => { w.free = true; d.error ? j(new Error(d.error)) : r(d.ok); }; w.onerror = () => { w.free = true; j(new Error('프레임을 풀지 못했습니다')); }; w.postMessage({ id: ++id, type: 'frame', args }, [args.raw.buffer]); }) };
}

const JOBS = {
  async gif({ url, blob }, say) {
    const b = blob ? new Uint8Array(await blob.arrayBuffer()) : await download(url, say), boxes = []; let cs = 0, n = 0; for (const f of gifFrames(b)) { const q = bboxOf(f.px, f.W, f.H); if (q) boxes.push(q); cs += f.delay; n++; }
    const P = plan(boxes), blobs = []; let src = null; for (const f of gifFrames(b)) { src ??= new OffscreenCanvas(f.W, f.H); src.getContext('2d').putImageData(new ImageData(trimEdge(f.px, f.W, f.H), f.W, f.H), 0, 0); blobs.push(await crop(src, P)); if (blobs.length % 12 === 0) say({ stage: 'frames', done: blobs.length, total: n }); }
    const raw = n / (cs / 100), fps = url && Math.abs(raw - 100 / 3) < 0.6 ? 30 : raw; // GIF delays are whole 1/100 s, so the Fan Kit's 30 fps comes out as 33.3
    return { ...P.meta, frames: n, fps, duration: n / fps, kind: 'gif', blobs };
  },
  async zip({ url, size, sd }, say, signal) {
    const b = await download(url, say, size, signal), E = zipEntries(b).filter((e) => /\.png$/i.test(e.name)).sort((p, q) => p.name.localeCompare(q.name, 'en', { numeric: true })); if (E.length < 2) throw new Error('프레임 시퀀스가 없습니다'); let n = 0;
    const step = Math.max(2, Math.floor(E.length / 60)), all = E.length + Math.ceil(E.length / step), seen = Array(E.length).fill(null), T = team(), one = async (i, P) => { if (signal?.aborted) throw new Error('멈춤'); const r = await T.run({ ...E[i].packed(), P }); say({ stage: 'frames', done: ++n, total: all }); return r; };
    try {
      await pool(E.map((_, i) => i).filter((i) => i % step === 0), T.size, async (i) => { seen[i] = await one(i); }); const spot = sd ? sizeFrom(sd, await edgesOf(sd), seen.map((b) => b && [b[0], b[1] + 1, b[2], b[3] + 1]), E.length) : null; if (sd && !spot) return { differs: true };
      const P = plan(seen.filter(Boolean), 0, spot), blobs = await pool(E, T.size, (_, i) => one(i, P)); return { ...P.meta, frames: blobs.length, fps: 30, duration: blobs.length / 30, kind: 'sequence', hd: true, blobs };
    } finally { T.end(); }
  },
  // One frame of a sequence: its outline when P is missing, otherwise the trimmed picture.
  async frame({ raw, zipped, P }) {
    const im = await createImageBitmap(zipped ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob() : new Blob([raw])); try { if (P) return await crop(im, P); const k = Math.max(1, Math.max(im.width, im.height) / 480), w = Math.round(im.width / k), h = Math.round(im.height / k), g = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, w, h); return bboxOf(g.getImageData(0, 0, w, h).data, w, h, k); } finally { im.close(); }
  },
  // The GIF often leaves out the first frames of the sequence. Find where it starts; -1 = it is the same motion resampled.
  async align({ sd, hd, sized }) {
    const m = sized ? null : sizeFrom(sd, await edgesOf(sd), await edgesOf(hd), hd.frames), body = m ? { refHeight: +m.ref.toFixed(1), anchorX: +m.cx.toFixed(1), footY: +m.foot.toFixed(1), lowRes: m.ref < 500 } : {}; hd = { ...hd, ...body };
    const S = 96, thumb = (c) => { const m = new Map(); return async (i) => { if (!m.has(i)) { const im = await createImageBitmap(c.blobs[i]), k = 50 / c.refHeight, o = new OffscreenCanvas(S, S), g = o.getContext('2d', { willReadFrequently: true }); g.drawImage(im, S / 2 - c.anchorX * k, S * 0.75 - c.footY * k, im.width * k, im.height * k); im.close(); m.set(i, g.getImageData(0, 0, S, S).data); } return m.get(i); }; };
    const extra = hd.frames - sd.frames; if (extra < 0) return { offset: -1, body }; const A = thumb(sd), B = thumb(hd), step = Math.max(1, Math.floor(sd.frames / 16)), pick = []; for (let i = 0; i < sd.frames; i += step) pick.push(i);
    const score = async (at) => { let s = 0; for (const i of pick) { const a = await A(i), b = await B(at(i)); for (let k = 0; k < a.length; k++) s += Math.abs(a[k] - b[k]); } return s; }; let best = await score((i) => Math.min(hd.frames - 1, Math.floor((i * hd.frames) / sd.frames + 1e-4))), offset = extra ? -1 : 0;
    for (let o = 0; o <= extra; o++) { const s = await score((i) => i + o); if (s < best) { best = s; offset = o; } } return { offset, body };
  },
  async image({ url, blob, ref }, say) {
    const im = await createImageBitmap(blob || new Blob([await download(url, say)])), k = Math.max(1, Math.max(im.width, im.height) / 1600), w = Math.round(im.width / k), h = Math.round(im.height / k), c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, w, h); const box = bboxOf(g.getImageData(0, 0, w, h).data, w, h, k), P = plan(box ? [box] : [[0, im.width - 1, 0, im.height - 1]], ref || (url && box ? Math.max(box[3] - box[2] + 1, (box[1] - box[0] + 1) * 0.98) : 0)); // a body wider than tall is sized by its width, or it fills the screen
    return { ...P.meta, frames: 1, fps: 1, duration: 1, kind: 'still', blobs: [await crop(im, P)] };
  },
  async font({ url }, say) { const e = zipEntries(await download(url, say)).find((x) => /\.(ttf|otf)$/i.test(x.name)); if (!e) throw new Error('글꼴 파일이 없습니다'); return { name: e.name, blob: new Blob([await e.data()], { type: 'font/ttf' }) }; },
};
const live = new Map();
onmessage = async ({ data: { id, type, args } }) => { if (type === 'cancel') return live.get(args)?.abort(); const ctl = new AbortController(); live.set(id, ctl); try { postMessage({ id, ok: await JOBS[type](args, (p) => postMessage({ id, progress: p }), ctl.signal) }); } catch (e) { postMessage({ id, error: e.message || String(e), stopped: ctl.signal.aborted }); } finally { live.delete(id); } };
