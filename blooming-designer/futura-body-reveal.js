(() => {
  // Match SUIT's reading area and reveal each paragraph only once.
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  if ("IntersectionObserver" in window && !reducedMotion.matches) {
    const awaitingReveal = new Set(document.querySelectorAll(".futura-copy:not(.overview-intro) > p"));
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
})();
