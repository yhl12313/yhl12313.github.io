/* Keeps the fixed Back link readable on every project page.
   The header uses mix-blend-mode: difference, which fails on plain page backgrounds
   (Back turns white on white) and on mid-grey images. This samples what is actually
   under the link and switches to solid black on light backgrounds and solid white on
   dark ones; mixed backdrops keep the original difference blend. */
(() => {
  const link = document.querySelector('header a[href^="index.html"]');
  if (!link) return;
  const header = link.closest('header');
  const style = document.createElement('style');
  style.textContent =
    'header.bt-tone-dark,header.bt-tone-light{mix-blend-mode:normal!important}' +
    'header.bt-tone-dark a[href^="index.html"]{color:#000!important}' +
    'header.bt-tone-light a[href^="index.html"]{color:#fff!important}';
  document.head.append(style);

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const bgImages = new Map();

  const parseColor = value => {
    const m = value && value.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number);
    return { rgb: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 };
  };
  const lum = ([r, g, b]) => {
    const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const pos = (value, i) => {
    const part = (value || '50% 50%').split(' ')[i] || '50%';
    if (part === 'left' || part === 'top') return 0;
    if (part === 'right' || part === 'bottom') return 1;
    return part.endsWith('%') ? parseFloat(part) / 100 : 0.5;
  };

  // Pixel colour of a drawable source at viewport point (x, y), honouring object-fit.
  function sampleSource(src, nw, nh, rect, fit, position, x, y) {
    if (!nw || !nh || !rect.width || !rect.height) return undefined;
    let sx, sy, scale;
    if (fit === 'fill' || !fit) {
      sx = (x - rect.left) * nw / rect.width; sy = (y - rect.top) * nh / rect.height; scale = rect.width / nw;
    } else {
      const fx = rect.width / nw, fy = rect.height / nh;
      scale = fit === 'cover' ? Math.max(fx, fy) : fit === 'none' ? 1 : fit === 'scale-down' ? Math.min(1, fx, fy) : Math.min(fx, fy);
      const dx = rect.left + (rect.width - nw * scale) * pos(position, 0);
      const dy = rect.top + (rect.height - nh * scale) * pos(position, 1);
      sx = (x - dx) / scale; sy = (y - dy) / scale;
    }
    if (sx < 0 || sy < 0 || sx >= nw || sy >= nh) return null;
    const r = Math.max(1, 3 / scale);
    try {
      ctx.clearRect(0, 0, 1, 1);
      ctx.drawImage(src, Math.max(0, sx - r), Math.max(0, sy - r), Math.min(2 * r, nw - sx + r), Math.min(2 * r, nh - sy + r), 0, 0, 1, 1);
      const d = ctx.getImageData(0, 0, 1, 1).data;
      if (d[3] < 128) return null;
      return [d[0], d[1], d[2]];
    } catch { return undefined; }
  }

  function bgImage(url) {
    let img = bgImages.get(url);
    if (!img) { img = new Image(); img.src = url; bgImages.set(url, img); }
    return img.complete && img.naturalWidth ? img : null;
  }

  // Colour under (x, y), ignoring the header itself. undefined = cannot tell.
  function colorAt(x, y) {
    const stack = document.elementsFromPoint(x, y);
    for (const el of stack) {
      if (header.contains(el) || el.closest('.bt-curtain')) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
      const rect = el.getBoundingClientRect();
      const tag = el.tagName;
      if (tag === 'IMG') {
        if (!el.complete || !el.naturalWidth) return undefined;
        const c = sampleSource(el, el.naturalWidth, el.naturalHeight, rect, cs.objectFit, cs.objectPosition, x, y);
        if (c !== null) return c;
      } else if (tag === 'VIDEO') {
        if (el.readyState < 2) return undefined;
        const c = sampleSource(el, el.videoWidth, el.videoHeight, rect, cs.objectFit, cs.objectPosition, x, y);
        if (c !== null) return c;
      } else if (tag === 'CANVAS') {
        const c = sampleSource(el, el.width, el.height, rect, 'fill', '', x, y);
        if (c !== null) return c;
      } else if (el instanceof SVGElement && tag !== 'svg' && tag !== 'g') {
        const fill = parseColor(cs.fill);
        if (fill && fill.a >= 0.5) return fill.rgb;
      }
      const bi = cs.backgroundImage;
      if (bi && bi !== 'none') {
        const m = bi.match(/url\(["']?([^"')]+)["']?\)/);
        if (m) {
          const img = bgImage(m[1]);
          if (!img) return undefined;
          const size = cs.backgroundSize;
          const c = sampleSource(img, img.naturalWidth, img.naturalHeight, rect,
            size === 'cover' ? 'cover' : size === 'contain' ? 'contain' : 'fill', cs.backgroundPosition, x, y);
          if (c !== null) return c;
        } else if (/gradient/.test(bi)) {
          const stops = [...bi.matchAll(/rgba?\([^)]+\)/g)].map(s => parseColor(s[0])).filter(s => s && s.a >= 0.5);
          if (stops.length) {
            const avg = [0, 1, 2].map(i => stops.reduce((t, s) => t + s.rgb[i], 0) / stops.length);
            return avg;
          }
        }
      }
      const bg = parseColor(cs.backgroundColor);
      if (bg && bg.a >= 0.5) return bg.rgb;
    }
    for (const el of [document.body, document.documentElement]) {
      const bg = parseColor(getComputedStyle(el).backgroundColor);
      if (bg && bg.a >= 0.5) return bg.rgb;
    }
    return [255, 255, 255];
  }

  let tone = '';
  function update() {
    const r = link.getBoundingClientRect();
    if (!r.width) return;
    // Sample across the word, not the padded hit area.
    const range = document.createRange();
    range.selectNodeContents(link);
    const t = range.getBoundingClientRect();
    const box = t.width ? t : r;
    let light = 0, dark = 0, veryLight = 0, veryDark = 0, unknown = 0, n = 0;
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
      const x = box.left + box.width * (0.1 + 0.2 * i), y = box.top + box.height * (0.25 + 0.25 * j);
      if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
      n++;
      const c = colorAt(x, y);
      if (!c) { unknown++; continue; }
      const L = lum(c);
      if (L > 0.179) light++; else dark++;
      if (L > 0.6) veryLight++;
      if (L < 0.05) veryDark++;
    }
    let next = '';
    if (n && unknown <= n / 3) {
      const known = n - unknown;
      if (light >= known * 0.8 && veryDark === 0) next = 'dark';
      else if (dark >= known * 0.8 && veryLight === 0) next = 'light';
      // Only mid tones under the word (grey photos): difference would turn grey too, so pick a side.
      else if (veryLight === 0 && veryDark === 0) next = light >= dark ? 'dark' : 'light';
    }
    if (next !== tone) {
      header.classList.toggle('bt-tone-dark', next === 'dark');
      header.classList.toggle('bt-tone-light', next === 'light');
      tone = next;
    }
  }

  let queued = false;
  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; update(); });
  };
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule, { passive: true });
  addEventListener('load', schedule);
  document.addEventListener('DOMContentLoaded', schedule);
  // Videos, sticky films and lazy images change under a still page.
  setInterval(() => { if (!document.hidden) update(); }, 400);
  schedule();
})();
