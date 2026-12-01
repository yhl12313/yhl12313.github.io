const stage = document.querySelector('.bb-persona-stage');
const section = stage.closest('section');
const slides = [...stage.querySelectorAll('[data-persona]')];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let frame = 0;

function updatePersona() {
  frame = 0;
  const enabled = !reducedMotion.matches;
  section.classList.toggle('bb-persona-ready', enabled);
  if (!enabled) {
    slides.forEach(slide => slide.removeAttribute('aria-hidden'));
    return;
  }

  const top = Math.min(16, window.innerHeight - stage.offsetHeight);
  const distance = Math.min(720, Math.max(260, window.innerHeight * 0.7));
  const progress = Math.max(0, Math.min(1, (top - section.getBoundingClientRect().top) / distance));
  section.style.setProperty('--persona-top', top + 'px');
  section.style.setProperty('--persona-distance', distance + 'px');
  section.style.setProperty('--persona-offset', (-100 * progress) + '%');
  slides.forEach((slide, index) => {
    slide.setAttribute('aria-hidden', String(index !== (progress >= 0.5 ? 1 : 0)));
  });
}

function schedulePersona() {
  if (!frame) frame = requestAnimationFrame(updatePersona);
}

window.addEventListener('scroll', schedulePersona, { passive: true });
window.addEventListener('resize', schedulePersona);
reducedMotion.addEventListener('change', schedulePersona);
new ResizeObserver(schedulePersona).observe(stage);
updatePersona();
