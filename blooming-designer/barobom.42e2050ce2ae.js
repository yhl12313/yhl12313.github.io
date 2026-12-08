(() => {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function updatePlayback(entries, minimumRatio) {
    for (const entry of entries) {
      const video = entry.target;
      if (!entry.isIntersecting || entry.intersectionRatio < minimumRatio) {
        video.pause();
        continue;
      }
      if (!video.getAttribute('src')) video.src = video.dataset.src;
      if (!reducedMotion.matches) video.play().catch(() => {});
    }
  }

  const nearby = new IntersectionObserver(entries => updatePlayback(entries, 0), {
    rootMargin: '200px 0px'
  });
  const visible = new IntersectionObserver(entries => updatePlayback(entries, 0.01), {
    threshold: 0.01
  });

  document.querySelectorAll('.bb-video').forEach(video => {
    const observer = video.closest('.bb-washer-video-stage, .bb-closing-stage') ? visible : nearby;
    observer.observe(video);
  });
})();
