const stage = document.querySelector('.bb-persona-stage');
const section = stage.closest('section');
const track = stage.querySelector('.bb-persona-track');
const slides = [...stage.querySelectorAll('[data-persona]')];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let frame = 0;

function updatePersona() {
  frame = 0;
  const enabled = !reducedMotion.matches;
  section.classList.toggle('bb-persona-ready', enabled);
  if (!enabled) {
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
  track.dataset.view = next;
  slides.forEach(slide => slide.setAttribute('aria-hidden', String(slide.dataset.persona !== next)));
}

function schedulePersona() {
  if (!frame) frame = requestAnimationFrame(updatePersona);
}

window.addEventListener('scroll', schedulePersona, { passive: true });
window.addEventListener('resize', schedulePersona);
reducedMotion.addEventListener('change', schedulePersona);
new ResizeObserver(schedulePersona).observe(stage);
updatePersona();
