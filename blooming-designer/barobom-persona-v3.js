const stage = document.querySelector('.bb-persona-stage');
const section = stage.closest('section');
const track = stage.querySelector('.bb-persona-track');
const slides = [...stage.querySelectorAll('[data-persona]')];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let frame = 0;
let scrollLimit = null;
let releaseTimer;

function releaseScroll() {
  scrollLimit = null;
  clearTimeout(releaseTimer);
}

function updatePersona() {
  frame = 0;
  const enabled = !reducedMotion.matches;
  section.classList.toggle('bb-persona-ready', enabled);
  if (!enabled) {
    releaseScroll();
    track.removeAttribute('data-view');
    track.removeAttribute('data-animate');
    slides.forEach(slide => slide.removeAttribute('aria-hidden'));
    return;
  }

  const top = Math.min(16, window.innerHeight - stage.offsetHeight);
  const distance = Math.min(720, Math.max(260, window.innerHeight * 0.7));
  const progress = (top - section.getBoundingClientRect().top) / distance;
  const current = track.dataset.view;
  const next = progress >= (current === 'lee' ? 0.3 : 0.45) ? 'lee' : 'kim';
  section.style.setProperty('--persona-top', top + 'px');
  section.style.setProperty('--persona-distance', distance + 'px');
  if (next === current) return;
  if (current) track.setAttribute('data-animate', '');
  if (current === 'kim' && next === 'lee') {
    scrollLimit = null;
    const boundary = window.scrollY + section.getBoundingClientRect().top - top + distance * 0.45;
    window.scrollTo({ top: boundary, behavior: 'instant' });
    scrollLimit = window.scrollY;
    clearTimeout(releaseTimer);
    releaseTimer = setTimeout(releaseScroll, 1020);
  } else {
    releaseScroll();
  }
  track.dataset.view = next;
  slides.forEach(slide => slide.setAttribute('aria-hidden', String(slide.dataset.persona !== next)));
}

function schedulePersona() {
  if (!frame) frame = requestAnimationFrame(updatePersona);
}

window.addEventListener('scroll', () => {
  if (scrollLimit !== null && window.scrollY > scrollLimit) {
    window.scrollTo({ top: scrollLimit, behavior: 'instant' });
  }
  schedulePersona();
}, { passive: true });
track.addEventListener('transitionend', event => {
  if (event.target === track && event.propertyName === 'transform') releaseScroll();
});
window.addEventListener('resize', schedulePersona);
reducedMotion.addEventListener('change', schedulePersona);
new ResizeObserver(schedulePersona).observe(stage);
updatePersona();
