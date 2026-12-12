(() => {
  const button = document.querySelector('.back-to-top');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');

  function updateTopButton() {
    const visible = window.scrollY > Math.min(window.innerHeight * 0.5, 320);
    button.hidden = !visible;
    button.disabled = !visible;
    button.classList.toggle('is-visible', visible);
  }

  window.addEventListener('scroll', updateTopButton, { passive: true });
  window.addEventListener('resize', updateTopButton, { passive: true });
  button.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: motion.matches ? 'instant' : 'smooth' });
  });
  updateTopButton();

  for (const grid of document.querySelectorAll('.futura-quote-grid')) {
    const copy = grid.closest('section').querySelector('.futura-copy p[lang="en"]');
    if (copy) {
      const syncSize = () => grid.style.setProperty('--comparison-copy-size', getComputedStyle(copy).fontSize);
      syncSize();
      if ('ResizeObserver' in window) new ResizeObserver(syncSize).observe(copy);
    }

    const label = grid.querySelector('.reading-choice');
    if (!label) continue;
    if (motion.matches || !('IntersectionObserver' in window)) {
      label.classList.add('is-highlighted');
      continue;
    }

    const samples = [...grid.querySelectorAll('article > blockquote')];
    let next = 0;
    let through = -1;
    let playing = false;

    function finish() {
      readingObserver.disconnect();
      grid.classList.remove('comparison-reveal');
      label.classList.add('is-highlighted');
    }

    async function reveal() {
      if (playing) return;
      playing = true;
      while (next <= through && !motion.matches) {
        const sample = samples[next++];
        const animation = sample.animate([
          { opacity: 0, transform: 'translateY(18px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ], { duration: 500, easing: 'ease-in-out', fill: 'both' });
        const completed = animation.finished.catch(() => {}).then(() => {
          sample.classList.add('comparison-visible');
          animation.cancel();
        });
        if (next === samples.length) await completed;
        else await new Promise(resolve => {
          function waitForMidpoint() {
            if (animation.playState === 'idle' || animation.currentTime >= 250) resolve();
            else requestAnimationFrame(waitForMidpoint);
          }
          requestAnimationFrame(waitForMidpoint);
        });
      }
      playing = false;
      if (next === samples.length || motion.matches) finish();
    }

    const readingObserver = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting && entry.intersectionRect.height > 0) {
          through = Math.max(through, samples.indexOf(entry.target));
          readingObserver.unobserve(entry.target);
        }
      }
      void reveal();
    }, { rootMargin: `0px 0px -${Math.round(innerHeight * .12)}px 0px` });
    grid.classList.add('comparison-reveal');
    samples.forEach(sample => readingObserver.observe(sample));
    motion.addEventListener('change', event => {
      if (event.matches) {
        finish();
        samples.forEach(sample => sample.getAnimations().forEach(animation => animation.cancel()));
      }
    });
  }

  const families = document.querySelector('.futura-families');
  if (!families || motion.matches || !('IntersectionObserver' in window)) return;

  const specimens = [...families.querySelectorAll('.futura-family-row > figure')];
  if (!specimens.length) return;

  const observer = new IntersectionObserver(async ([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    await Promise.allSettled(specimens.map(specimen => {
      const image = specimen.querySelector('img');
      image.loading = 'eager';
      return image.decode();
    }));
    if (families.classList.contains('family-reveal-ready')) {
      families.classList.add('family-reveal-playing');
    }
  }, { rootMargin: '0px 0px -64px 0px' });

  specimens.forEach((specimen, index) => {
    specimen.style.setProperty('--family-reveal-delay', `${index * 87}ms`);
  });
  families.classList.add('family-reveal-ready');
  observer.observe(families);
  motion.addEventListener('change', event => {
    if (!event.matches) return;
    observer.disconnect();
    families.classList.remove('family-reveal-ready', 'family-reveal-playing');
  });
})();
