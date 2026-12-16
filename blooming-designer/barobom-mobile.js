(() => {
  const root = document.querySelector('.bm-mobile');
  const media = matchMedia('(max-width:767px)');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const people = root.querySelectorAll('.bm-person');
  const tabs = root.querySelectorAll('.bm-tabs button');
  tabs.forEach((tab,index) => tab.addEventListener('click', () => {
    tabs.forEach((button,i) => {
      button.setAttribute('aria-pressed', i === index);
      people[i].setAttribute('aria-hidden', i !== index);
    });
    fit();
  }));

  // Keep authored lines intact when local fallback metrics differ.
  const lines = [...root.querySelectorAll('.bm-text span')];
  function fit() {
    if (!media.matches) return;
    const sizes = lines.map(line => {
      const width = line.clientWidth;
      return width && line.scrollWidth > width + 1 ? width / line.scrollWidth : 1;
    });
    lines.forEach((line,i) => {
      line.style.transform = sizes[i] < 1 ? 'scaleX(' + sizes[i] + ')' : '';
    });
  }
  if (document.fonts) {
    document.fonts.ready.then(fit);
    document.fonts.addEventListener('loadingdone',fit);
  }
  if ('ResizeObserver' in window) new ResizeObserver(fit).observe(root);
  else addEventListener('resize',fit);
  fit();
  if (!('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver(entries => {
    for (const {target,isIntersecting} of entries) {
      if (!isIntersecting || !media.matches) continue;
      observer.unobserve(target);
      if (target.dataset.score && !reduced.matches) {
        const start = performance.now();
        const frame = now => {
          const t = Math.min(1,(now-start)/1250);
          target.textContent = (Number(target.dataset.score)*(1-(1-t)**3)).toFixed(1);
          if (t<1) requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      } else target.classList.add('bm-enter');
    }
  }, {rootMargin:'0px 0px -8% 0px'});
  root.querySelectorAll('.bm-section:not(.bm-intro), [data-score], .bm-board').forEach(el => observer.observe(el));
})();