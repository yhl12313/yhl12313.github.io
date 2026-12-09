(() => {
  const video = document.querySelector('.futura-poster-video');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false;

  function syncPlayback() {
    if (!visible || document.hidden || reduce.matches) {
      video.pause();
      return;
    }
    if (!video.getAttribute('src')) video.src = video.dataset.src;
    video.play().catch(() => {});
  }

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio >= 0.01;
    syncPlayback();
  }, { threshold: 0.01 }).observe(video);

  document.addEventListener('visibilitychange', syncPlayback);
  reduce.addEventListener('change', syncPlayback);
})();
