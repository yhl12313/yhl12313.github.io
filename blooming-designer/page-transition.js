/* Black iris page transition shared by the portfolio home and every project page.
   Leaving: a black curtain closes onto the tapped point. Arriving: it opens from the centre,
   like the home onboarding. Load in <head> without defer so the curtain is up before first paint.
   Shared by index.html and the eight project pages. */
(() => {
  const KEY = 'bloom-page-transition';
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const NS = 'http://www.w3.org/2000/svg';
  let arriving = false;
  // The iris opens where the previous page was tapped or clicked, so the circle continues
  // from the same point. Coordinates are stored as viewport fractions.
  let origin = null;
  const originFrom = flag => (flag && Number.isFinite(flag.fx) && Number.isFinite(flag.fy))
    ? { x: Math.min(1, Math.max(0, flag.fx)) * innerWidth, y: Math.min(1, Math.max(0, flag.fy)) * innerHeight } : null;
  try {
    const flag = JSON.parse(sessionStorage.getItem(KEY));
    sessionStorage.removeItem(KEY);
    arriving = !!flag && Date.now() - flag.t < 10000;
    if (arriving) origin = originFrom(flag);
  } catch {}
  if (arriving && origin) window.bloomTransitionOrigin = { x: origin.x, y: origin.y };

  const style = document.createElement('style');
  style.textContent =
    'html.bt-enter::before{content:"";position:fixed;inset:0;z-index:2147483646;background:#000}' +
    '.bt-curtain{position:fixed;inset:0;z-index:2147483647;pointer-events:none}' +
    '.bt-curtain.is-closing{pointer-events:auto}.bt-curtain svg{display:block;width:100%;height:100%}';
  document.head.append(style);
  if (arriving) root.classList.add('bt-enter');

  const ease = p => (p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  let uid = 0;

  function makeCurtain(radius, cx, cy) {
    const id = 'bt-mask-' + (++uid);
    const box = document.createElement('div');
    box.className = 'bt-curtain';
    box.setAttribute('aria-hidden', 'true');
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('viewBox', '0 0 ' + innerWidth + ' ' + innerHeight);
    svg.innerHTML = '<defs><mask id="' + id + '" maskUnits="userSpaceOnUse" x="0" y="0" width="' + innerWidth + '" height="' + innerHeight + '" style="mask-type:luminance">' +
      '<rect width="100%" height="100%" fill="#fff"/><circle fill="#000"/></mask></defs>' +
      '<rect width="100%" height="100%" fill="#000" mask="url(#' + id + ')"/>';
    const circle = svg.querySelector('circle');
    circle.setAttribute('cx', cx); circle.setAttribute('cy', cy); circle.setAttribute('r', radius);
    box.append(svg);
    document.body.append(box);
    return { box, circle };
  }

  function animate(circle, from, to, duration, done) {
    if (reduce.matches) duration = Math.min(duration, 160);
    const start = performance.now();
    const step = now => {
      const p = Math.min(1, (now - start) / duration);
      circle.setAttribute('r', String(from + (to - from) * ease(p)));
      if (p < 1) requestAnimationFrame(step); else done && done();
    };
    requestAnimationFrame(step);
  }

  const fullRadius = (x, y) => Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 2;

  function open(existing, at) {
    const cx = at ? at.x : innerWidth / 2, cy = at ? at.y : innerHeight / 2;
    const c = existing || makeCurtain(0, cx, cy);
    if (existing) { c.circle.setAttribute('cx', cx); c.circle.setAttribute('cy', cy); c.circle.setAttribute('r', 0); }
    c.box.classList.remove('is-closing');
    root.classList.remove('bt-enter');
    animate(c.circle, 0, fullRadius(cx, cy), 760, () => c.box.remove());
  }

  // Arriving on a project page: open the iris. The home page lets its own onboarding open it.
  if (arriving) {
    const start = () => {
      if (document.querySelector('.bloom-onboarding')) {
        requestAnimationFrame(() => root.classList.remove('bt-enter'));
        return;
      }
      const at = origin || { x: innerWidth / 2, y: innerHeight / 2 };
      const c = makeCurtain(0, at.x, at.y);
      requestAnimationFrame(() => requestAnimationFrame(() => open(c, at)));
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
    else start();
  }

  let leaving = null;
  // Back/forward cache: a page restored with the closed curtain still on screen opens it again.
  addEventListener('pageshow', event => {
    if (!event.persisted) return;
    let at = null;
    try { at = originFrom(JSON.parse(sessionStorage.getItem(KEY))); sessionStorage.removeItem(KEY); } catch {}
    root.classList.remove('bt-enter');
    if (leaving) { const c = leaving; leaving = null; open(c, at); }
  });

  const homePath = new URL('index.html', location.href).pathname;
  const isHome = path => path === homePath || path === homePath.replace(/index\.html$/, '');

  // Where the home page was when a project was opened, so Back returns to that exact spot
  // (the top stays the top) instead of jumping to the works list via #project-*.
  const RETURN_KEY = 'bloom-home-return';
  const readReturn = () => { try { return JSON.parse(sessionStorage.getItem(RETURN_KEY)); } catch { return null; } };
  if (isHome(location.pathname)) {
    const saved = readReturn();
    let restoring = false;
    try { restoring = !!saved && saved.restore === true; } catch {}
    if (restoring) {
      try { if (Number.isFinite(+saved.y)) sessionStorage.setItem(RETURN_KEY, JSON.stringify({ y: saved.y })); else sessionStorage.removeItem(RETURN_KEY); } catch {}
      if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
      if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
      const anchorY = () => {
        const el = saved.anchor && document.getElementById(saved.anchor);
        return el ? el.getBoundingClientRect().top + scrollY : 0;
      };
      const go = () => scrollTo({ left: 0, top: Number.isFinite(+saved.y) ? Math.max(0, +saved.y) : anchorY(), behavior: 'instant' });
      let stop = false;
      const cancel = () => { stop = true; };
      ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(t => addEventListener(t, cancel, { once: true, passive: true }));
      const settle = n => { if (stop) return; go(); if (n > 0) setTimeout(() => settle(n - 1), 120); };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go, { once: true }); else go();
      addEventListener('load', () => settle(6), { once: true });
    }
    // Old links and browser autocomplete can still open "index.html#project-*". Opening the site
    // should start at the top with the plain home address, so drop both.
    const cleanPath = location.pathname.replace(/index\.html$/, '');
    const oldAnchor = /^#project-/.test(location.hash) ? location.hash.slice(1) : '';
    if (oldAnchor && 'scrollRestoration' in history) history.scrollRestoration = 'manual';
    if (oldAnchor || cleanPath !== location.pathname) history.replaceState(history.state, '', cleanPath + location.search + (oldAnchor ? '' : location.hash));
    addEventListener('pageshow', event => {
      if (!event.persisted) return;
      const s = readReturn();
      if (s && s.restore === true) {
        try { sessionStorage.setItem(RETURN_KEY, JSON.stringify({ y: s.y })); } catch {}
        scrollTo({ left: 0, top: Math.max(0, +s.y || 0), behavior: 'instant' });
      }
    });
  }

  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest && event.target.closest('a[href]');
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || !/(\.html|\/)$/.test(url.pathname)) return;
    if (url.pathname === location.pathname || (isHome(url.pathname) && isHome(location.pathname))) return;
    if (leaving) { event.preventDefault(); event.stopImmediatePropagation(); return; }
    event.preventDefault();
    event.stopImmediatePropagation();

    // Leaving home: remember the scroll position and drop any #project-* left in the URL,
    // so history back lands on the clean home page.
    if (isHome(location.pathname)) {
      try { sessionStorage.setItem(RETURN_KEY, JSON.stringify({ y: scrollY })); } catch {}
      if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
    }
    // Returning home from a page opened from home: back to the remembered spot (the top stays
    // the top). Without a remembered spot (project opened directly) keep the #project-* link.
    let useHistory = false;
    let target = url.href;
    if (isHome(url.pathname)) {
      const saved = readReturn();
      const anchor = /^#project-/.test(url.hash) ? url.hash.slice(1) : '';
      try {
        if (saved && Number.isFinite(+saved.y)) sessionStorage.setItem(RETURN_KEY, JSON.stringify({ y: +saved.y, restore: true }));
        else sessionStorage.setItem(RETURN_KEY, JSON.stringify({ anchor, restore: true }));
      } catch {}
      target = url.origin + url.pathname.replace(/index\.html$/, '') + url.search;
      if (document.referrer) {
        try { const ref = new URL(document.referrer); useHistory = ref.origin === location.origin && isHome(ref.pathname) && history.length > 1; } catch {}
      }
    }
    const x = event.clientX || innerWidth / 2, y = event.clientY || innerHeight / 2;
    const r = fullRadius(x, y);
    leaving = makeCurtain(r, x, y);
    leaving.box.classList.add('is-closing');
    animate(leaving.circle, r, 0, 620, () => {
      try { sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now(), fx: x / innerWidth, fy: y / innerHeight })); } catch {}
      if (useHistory) history.back(); else location.href = target;
    });
  }, true);
})();
