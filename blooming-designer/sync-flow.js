const scope = document.querySelector('.sync-canvas');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
if ('IntersectionObserver' in window) {
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.remove('is-pending');
      reveal.unobserve(entry.target);
    }
  }, { threshold: 0.08 });

  if (!reduce.matches) {
    for (const target of scope.querySelectorAll('p, img[loading="lazy"], video')) {
      if (target.closest('[data-node-id="512:230"]')) continue;
      target.classList.add('sync-reveal', 'is-pending');
      reveal.observe(target);
    }
  }

  const playback = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (isIntersecting && !reduce.matches) {
        target.muted = true;
        target.play().catch(() => {});
      } else {
        target.pause();
      }
    }
  }, { threshold: 0.35 });
  for (const video of scope.querySelectorAll('video')) playback.observe(video);
  reduce.addEventListener('change', event => {
    if (event.matches) scope.querySelectorAll('video').forEach(video => video.pause());
  });
}
