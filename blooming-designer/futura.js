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
})();
