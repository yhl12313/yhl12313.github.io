(() => {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function loadVideo(video) {
    if (!video.hasAttribute('src')) video.src = video.dataset.src;
  }

  function updatePlayback(entries, minimumRatio) {
    for (const entry of entries) {
      const video = entry.target;
      if (!entry.isIntersecting || entry.intersectionRatio < minimumRatio) {
        video.pause();
        continue;
      }
      loadVideo(video);
      if (!reducedMotion.matches) video.play().catch(() => {});
    }
  }

  const nearby = new IntersectionObserver(entries => updatePlayback(entries, 0), {
    rootMargin: '200px 0px'
  });
  const preloadNearby = new IntersectionObserver((entries, observer) => {
    for (const { target: video, isIntersecting } of entries) {
      if (!isIntersecting || reducedMotion.matches) continue;
      video.preload = 'auto';
      loadVideo(video);
      observer.unobserve(video);
    }
  }, { rootMargin: '600px 0px' });
  const visibleRatio = 0.2;
  const visible = new IntersectionObserver(entries => updatePlayback(entries, visibleRatio), {
    threshold: visibleRatio
  });

  document.querySelectorAll('.bb-video').forEach(video => {
    const waitUntilVisible = video.closest('[data-sec="599:7566"], .bb-washer-video-stage, .bb-closing-stage, .bm-guide, .bm-front, .bm-controls, .bm-back, .bm-close');
    if (waitUntilVisible) {
      preloadNearby.observe(video);
      visible.observe(video);
    } else {
      nearby.observe(video);
    }
  });
})();
