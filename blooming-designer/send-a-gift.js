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
    const visible = scrollY > Math.max(innerHeight * .5, 320);
    topButton.classList.toggle("is-visible", visible);
    topButton.hidden = !visible;
    topButton.disabled = !visible;
  };
  addEventListener("scroll", updateTopButton, { passive: true });
  updateTopButton();
  topButton.addEventListener("click", () => {
    scrollTo({ top: 0, behavior: reducedMotion.matches ? "instant" : "smooth" });
  });
}

