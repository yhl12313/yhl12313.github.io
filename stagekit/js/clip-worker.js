// Turns a Fankit GIF, frame-sequence ZIP or picture into trimmed transparent frames. Runs off the main thread.
const MAXH = 1150, median = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];

async function download(url, say, total) {
  const r = await fetch(url); if (!r.ok) throw new Error(`다운로드 실패 (${r.status})`); const size = +r.headers.get('content-length') || total || 0; if (!r.body) return new Uint8Array(await r.arrayBuffer());
  const rd = r.body.getReader(), parts = []; let n = 0, last = 0; for (;;) { const { value, done } = await rd.read(); if (done) break; parts.push(value); n += value.length; if (performance.now() - last > 120) { last = performance.now(); say({ stage: 'download', done: n, total: size }); } }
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
  for (let i = 0; i < n; i++) { const m = v.getUint16(p + 10, true), cs = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true), name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl)), s = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true); out.push({ name, async data() { const raw = b.subarray(s, s + cs); if (!m) return raw; return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); } }); p += 46 + nl + xl + cl; }
  return out.filter((x) => !/__MACOSX|\/\.|^\./.test(x.name));
}

// ---- trim ------------------------------------------------------------------
function bboxOf(d, W, H, k = 1) { let x1 = W, x2 = -1, y1 = H, y2 = -1; for (let y = 0; y < H; y++) for (let x = 0, o = y * W * 4 + 3; x < W; x++, o += 4) if (d[o] > 24) { if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y; } return x2 < 0 ? null : [x1 * k, (x2 + 1) * k - 1, y1 * k, (y2 + 1) * k - 1]; }
// Standing height and feet come from the median box: clips throw objects far above the body.
function plan(boxes) {
  if (!boxes.length) throw new Error('투명 배경을 찾지 못했습니다'); const foot = median(boxes.map((b) => b[3])), ref = median(boxes.map((b) => Math.min(b[3], foot) - b[2] + 1).filter((v) => v > 0).sort((a, b) => a - b).slice(0, Math.ceil(boxes.length * 0.8))), still = boxes.filter((b) => b[3] - b[2] < ref * 1.25), cx = median((still.length ? still : boxes).map((b) => (b[0] + b[1]) / 2));
  const x1 = Math.floor(Math.max(Math.min(...boxes.map((b) => b[0])), cx - ref * 1.4)), x2 = Math.ceil(Math.min(Math.max(...boxes.map((b) => b[1])), cx + ref * 1.4)), y1 = Math.floor(Math.max(Math.min(...boxes.map((b) => b[2])), foot - ref * 1.9)), y2 = Math.ceil(Math.min(Math.max(...boxes.map((b) => b[3])), foot + ref * 0.2));
  const pad = Math.ceil(ref * 0.03) + 1, w = x2 - x1 + 1 + pad * 2, h = y2 - y1 + 1 + pad * 2, k = Math.min(1, MAXH / ref), W = Math.max(2, Math.round((w * k) / 2) * 2), H = Math.max(2, Math.round((h * k) / 2) * 2);
  return { sx: x1 - pad, sy: y1 - pad, w, h, W, H, k, meta: { width: W, height: H, refHeight: +(ref * k).toFixed(1), anchorX: +((cx - x1 + pad) * k).toFixed(1), footY: +((foot - y1 + pad) * k).toFixed(1), lowRes: ref * k < 500 } };
}
async function crop(src, P) { const c = new OffscreenCanvas(P.W, P.H), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, -P.sx * P.k, -P.sy * P.k, src.width * P.k, src.height * P.k); return c.convertToBlob({ type: 'image/webp', quality: 0.95 }); }
async function pool(list, n, fn) { const out = Array(list.length); let i = 0; await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => { while (i < list.length) { const k = i++; out[k] = await fn(list[k], k); } })); return out; }

const JOBS = {
  async gif({ url, blob }, say) {
    const b = blob ? new Uint8Array(await blob.arrayBuffer()) : await download(url, say), boxes = []; let cs = 0, n = 0; for (const f of gifFrames(b)) { const q = bboxOf(f.px, f.W, f.H); if (q) boxes.push(q); cs += f.delay; n++; }
    const P = plan(boxes), blobs = []; let src = null; for (const f of gifFrames(b)) { src ??= new OffscreenCanvas(f.W, f.H); src.getContext('2d').putImageData(new ImageData(trimEdge(f.px, f.W, f.H), f.W, f.H), 0, 0); blobs.push(await crop(src, P)); if (blobs.length % 12 === 0) say({ stage: 'frames', done: blobs.length, total: n }); }
    const raw = n / (cs / 100), fps = url && Math.abs(raw - 100 / 3) < 0.6 ? 30 : raw; // GIF delays are whole 1/100 s, so the Fan Kit's 30 fps comes out as 33.3
    return { ...P.meta, frames: n, fps, duration: n / fps, kind: 'gif', blobs };
  },
  async zip({ url, size }, say) {
    const b = await download(url, say, size), E = zipEntries(b).filter((e) => /\.png$/i.test(e.name)).sort((p, q) => p.name.localeCompare(q.name, 'en', { numeric: true })); if (E.length < 2) throw new Error('프레임 시퀀스가 없습니다'); let n = 0;
    const small = new Map(), boxes = (await pool(E.filter((_, i) => i % 2 === 0 || i === E.length - 1), 3, async (e) => { const im = await createImageBitmap(new Blob([await e.data()], { type: 'image/png' })), k = Math.max(1, Math.max(im.width, im.height) / 480), w = Math.round(im.width / k), h = Math.round(im.height / k), c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, w, h); im.close(); say({ stage: 'frames', done: ++n, total: E.length * 1.5 }); return bboxOf(g.getImageData(0, 0, w, h).data, w, h, k); })).filter(Boolean); small.clear();
    const P = plan(boxes), blobs = await pool(E, 3, async (e) => { const im = await createImageBitmap(new Blob([await e.data()], { type: 'image/png' })), r = await crop(im, P); im.close(); say({ stage: 'frames', done: ++n, total: E.length * 1.5 }); return r; });
    return { ...P.meta, frames: blobs.length, fps: 30, duration: blobs.length / 30, kind: 'sequence', hd: true, blobs };
  },
  // The GIF often leaves out the first frames of the sequence. Find where it starts; -1 = it is the same motion resampled.
  async align({ sd, hd }) {
    const S = 96, thumb = (c) => { const m = new Map(); return async (i) => { if (!m.has(i)) { const im = await createImageBitmap(c.blobs[i]), k = 50 / c.refHeight, o = new OffscreenCanvas(S, S), g = o.getContext('2d', { willReadFrequently: true }); g.drawImage(im, S / 2 - c.anchorX * k, S * 0.75 - c.footY * k, im.width * k, im.height * k); im.close(); m.set(i, g.getImageData(0, 0, S, S).data); } return m.get(i); }; };
    const extra = hd.frames - sd.frames; if (extra < 0) return { offset: -1 }; const A = thumb(sd), B = thumb(hd), step = Math.max(1, Math.floor(sd.frames / 16)), pick = []; for (let i = 0; i < sd.frames; i += step) pick.push(i);
    const score = async (at) => { let s = 0; for (const i of pick) { const a = await A(i), b = await B(at(i)); for (let k = 0; k < a.length; k++) s += Math.abs(a[k] - b[k]); } return s; }; let best = await score((i) => Math.min(hd.frames - 1, Math.floor((i * hd.frames) / sd.frames + 1e-4))), offset = extra ? -1 : 0;
    for (let o = 0; o <= extra; o++) { const s = await score((i) => i + o); if (s < best) { best = s; offset = o; } } return { offset };
  },
  async image({ url, blob }, say) {
    const im = await createImageBitmap(blob || new Blob([await download(url, say)])), c = new OffscreenCanvas(im.width, im.height), g = c.getContext('2d'); g.drawImage(im, 0, 0); const box = bboxOf(g.getImageData(0, 0, im.width, im.height).data, im.width, im.height), P = plan(box ? [box] : [[0, im.width - 1, 0, im.height - 1]]);
    return { ...P.meta, frames: 1, fps: 1, duration: 1, kind: 'still', blobs: [await crop(im, P)] };
  },
  async font({ url }, say) { const e = zipEntries(await download(url, say)).find((x) => /\.(ttf|otf)$/i.test(x.name)); if (!e) throw new Error('글꼴 파일이 없습니다'); return { name: e.name, blob: new Blob([await e.data()], { type: 'font/ttf' }) }; },
};
onmessage = async ({ data: { id, type, args } }) => { try { postMessage({ id, ok: await JOBS[type](args, (p) => postMessage({ id, progress: p })) }); } catch (e) { postMessage({ id, error: e.message || String(e) }); } };
