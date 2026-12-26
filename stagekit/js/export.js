// MP4 export in the browser with WebCodecs. Nothing is uploaded.
import { Muxer, ArrayBufferTarget } from '../vendor/mp4-muxer.js';
import { SR } from './sfx.js';
const pause = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
export const canExport = () => typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';
async function videoConfig(w, h, fps, bitrate) {
  const big = w * h * fps > 1920 * 1088 * 61 ? '33' : '2a', base = { width: w, height: h, framerate: fps, bitrate, latencyMode: 'quality', avc: { format: 'avc' } };
  for (const hardwareAcceleration of ['prefer-hardware', 'no-preference', 'prefer-software']) for (const codec of [`avc1.6400${big}`, `avc1.4d00${big}`, `avc1.4200${big}`, `avc1.4200${big === '2a' ? '28' : '32'}`]) { const c = { ...base, codec, hardwareAcceleration }; try { if ((await VideoEncoder.isConfigSupported(c)).supported) return c; } catch { /* try the next one */ } } return null;
}
async function audioConfig() { if (typeof AudioEncoder === 'undefined') return null; for (const [codec, name] of [['mp4a.40.2', 'aac'], ['opus', 'opus']]) { const c = { codec, sampleRate: SR, numberOfChannels: 2, bitrate: 192000 }; try { if ((await AudioEncoder.isConfigSupported(c)).supported) return { c, name }; } catch { /* next */ } } return null; }

export async function exportMP4({ engine, story, sound, w, h, fps, sub, bitrate, onProgress, signal }) {
  const vc = await videoConfig(w, h, fps, bitrate); if (!vc) throw new Error('이 브라우저는 이 해상도의 H.264 저장을 지원하지 않습니다. 720p로 낮추거나 최신 Chrome이나 Edge에서 열어 주세요'); const ac = sound ? await audioConfig() : null;
  const target = new ArrayBufferTarget(), mux = new Muxer({ target, fastStart: 'in-memory', firstTimestampBehavior: 'offset', video: { codec: 'avc', width: w, height: h, frameRate: fps }, ...(ac ? { audio: { codec: ac.name, numberOfChannels: 2, sampleRate: SR } } : {}) }); let err = null;
  const ve = new VideoEncoder({ output: (c, m) => mux.addVideoChunk(c, m), error: (e) => (err = e) }); ve.configure(vc); const n = Math.round(story.duration * fps), t0 = performance.now();
  try {
    if (ac) { const ae = new AudioEncoder({ output: (c, m) => mux.addAudioChunk(c, m), error: (e) => (err = e) }); ae.configure(ac.c); const L = sound.L, R = sound.R, B = 4800; for (let o = 0; o < L.length; o += B) { const k = Math.min(B, L.length - o), d = new Float32Array(k * 2); d.set(L.subarray(o, o + k), 0); d.set(R.subarray(o, o + k), k); const a = new AudioData({ format: 'f32-planar', sampleRate: SR, numberOfFrames: k, numberOfChannels: 2, timestamp: Math.round((o / SR) * 1e6), data: d }); ae.encode(a); a.close(); if (ae.encodeQueueSize > 40) await pause(); } await ae.flush(); ae.close(); }
    for (let i = 0; i < n; i++) {
      if (signal?.aborted) throw new DOMException('취소됨', 'AbortError'); if (err) throw err; await engine.draw(i / fps, sub); const f = new VideoFrame(engine.canvas, { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps), alpha: 'discard' }); ve.encode(f, { keyFrame: i % (fps * 2) === 0 }); f.close();
      while (ve.encodeQueueSize > 6 && !err) await new Promise((r) => { const t = setTimeout(r, 50); ve.addEventListener?.('dequeue', () => { clearTimeout(t); r(); }, { once: true }); }); if (i % 3 === 0) { onProgress?.(i / n, ((performance.now() - t0) / (i + 1)) * (n - i)); await pause(); }
    }
    await ve.flush(); if (err) throw err; ve.close(); mux.finalize(); return { blob: new Blob([target.buffer], { type: 'video/mp4' }), audio: ac?.name || null, frames: n, codec: vc.codec, seconds: (performance.now() - t0) / 1000 };
  } finally { if (ve.state !== 'closed') ve.close(); }
}
export function save(blob, name) { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
