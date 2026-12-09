const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

const loadPosters = new IntersectionObserver((entries, observer) => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    target.poster = target.dataset.poster;
    observer.unobserve(target);
  }
}, { rootMargin: "480px" });

function syncPlayback(video, visible) {
  if (!visible || reducedMotion.matches) {
    video.pause();
    return;
  }
  if (!video.loop && video.ended) return;
  if (!video.getAttribute("src")) video.src = video.dataset.src;
  video.play().catch(() => {
    // The poster remains available if browser policy prevents autoplay.
  });
}

const visibleVideos = new Set();
const playback = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (isIntersecting) visibleVideos.add(target);
    else visibleVideos.delete(target);
    syncPlayback(target, isIntersecting);
  }
}, { threshold: .12 });

for (const video of document.querySelectorAll(".gift video")) {
  loadPosters.observe(video);
  playback.observe(video);
}
reducedMotion.addEventListener("change", () => {
  for (const video of visibleVideos) syncPlayback(video, true);
});

const topButton = document.querySelector(".back-to-top");
if (topButton) {
  const updateTopButton = () => {
    const visible = scrollY > Math.min(innerHeight * .5, 320);
    topButton.classList.toggle("is-visible", visible);
    topButton.hidden = false;
    topButton.disabled = !visible;
  };
  addEventListener("scroll", updateTopButton, { passive: true });
  addEventListener("resize", updateTopButton, { passive: true });
  updateTopButton();
  topButton.addEventListener("click", () => {
    scrollTo({ top: 0, behavior: reducedMotion.matches ? "instant" : "smooth" });
  });
}

const palette = document.querySelector(".gift .palette");
if (palette && !reducedMotion.matches && "IntersectionObserver" in window) {
  palette.classList.add("is-ready");
  const paletteObserver = new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio < .25) return;
    palette.classList.add("is-playing");
    paletteObserver.disconnect();
  }, { threshold: .25 });
  paletteObserver.observe(palette);
}

// Match SUIT's reading area and reveal each paragraph only once.
if ("IntersectionObserver" in window && !reducedMotion.matches) {
  const awaitingReveal = new Set(document.querySelectorAll(".gift .copy p"));
  const revealTimers = new Map();
  let readingObserver;

  function stopWatchingCopy() {
    readingObserver.disconnect();
    for (const timer of revealTimers.values()) clearTimeout(timer);
    revealTimers.clear();
  }

  function watchCopy() {
    if (readingObserver) stopWatchingCopy();
    readingObserver = new IntersectionObserver(entries => {
      for (const { target, isIntersecting, intersectionRect } of entries) {
        if (!awaitingReveal.has(target)) continue;
        if (!isIntersecting || intersectionRect.height === 0) {
          clearTimeout(revealTimers.get(target));
          revealTimers.delete(target);
          continue;
        }
        if (revealTimers.has(target)) continue;
        revealTimers.set(target, setTimeout(() => {
          revealTimers.delete(target);
          awaitingReveal.delete(target);
          target.classList.add("body-copy-visible");
          readingObserver.unobserve(target);
          if (awaitingReveal.size === 0) removeEventListener("resize", watchCopy);
        }, 80));
      }
    }, { rootMargin: `0px 0px -${Math.round(innerHeight * .12)}px 0px`, threshold: 0 });

    for (const paragraph of awaitingReveal) readingObserver.observe(paragraph);
  }

  for (const paragraph of awaitingReveal) paragraph.classList.add("body-copy-reveal");
  addEventListener("resize", watchCopy, { passive: true });
  watchCopy();

  reducedMotion.addEventListener("change", event => {
    if (!event.matches) return;
    stopWatchingCopy();
    removeEventListener("resize", watchCopy);
    for (const paragraph of awaitingReveal) paragraph.classList.add("body-copy-visible");
    awaitingReveal.clear();
  });
}


