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
    specimen.style.setProperty('--family-reveal-delay', `${index * 75}ms`);
  });
  families.classList.add('family-reveal-ready');
  observer.observe(families);
  motion.addEventListener('change', event => {
    if (!event.matches) return;
    observer.disconnect();
    families.classList.remove('family-reveal-ready', 'family-reveal-playing');
  });
})();
