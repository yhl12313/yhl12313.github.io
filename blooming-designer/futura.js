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
    const label = grid.querySelector('.reading-choice');
    if (!label) continue;
    if (motion.matches || !('IntersectionObserver' in window)) {
      label.classList.add('is-highlighted');
      continue;
    }

    const unread = new Set(grid.querySelectorAll('article'));
    const highlight = () => {
      label.classList.add('is-highlighted');
      readingObserver.disconnect();
    };
    const readingObserver = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting && entry.intersectionRect.height > 0) {
          unread.delete(entry.target);
          readingObserver.unobserve(entry.target);
        }
      }
      if (!unread.size) highlight();
    }, { rootMargin: '0px 0px -12% 0px' });
    unread.forEach(sample => readingObserver.observe(sample));
    motion.addEventListener('change', event => {
      if (event.matches) highlight();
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
