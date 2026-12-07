const menu = document.querySelector('.bar button');
const nav = document.querySelector('#navigation');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const mobile = matchMedia('(max-width: 700px)');
const backToTop = document.querySelector('.up');
const pageTop = document.querySelector('#top');

function toggleMenu(open) {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
}

menu.addEventListener('click', () => toggleMenu(!nav.classList.contains('open')));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    toggleMenu(false);
    menu.focus();
  }
});

const videos = [...document.querySelectorAll('video')];
const inView = new Set();
const visiblePortion = 0.2;
function updateVideo(video) {
  if (document.hidden || !inView.has(video)) {
    video.pause();
  } else if (!reduced.matches) {
    video.play().catch(error => {
      if (error.name !== 'AbortError' && inView.has(video)) video.controls = true;
    });
  }
}

let videoObserver;
function observeVideos() {
  videoObserver?.disconnect();
  inView.clear();
  videos.forEach(video => video.pause());
  videoObserver = new IntersectionObserver(entries => {
    for (const { target, intersectionRatio } of entries) {
      if (intersectionRatio >= visiblePortion) inView.add(target);
      else inView.delete(target);
      updateVideo(target);
    }
  }, { threshold: visiblePortion, rootMargin: mobile.matches ? '-44px 0px 0px' : '0px' });
  videos.forEach(video => videoObserver.observe(video));
}
function updateMotionPreference() {
  videos.forEach(video => { video.controls = reduced.matches; });
  observeVideos();
}
updateMotionPreference();
mobile.addEventListener('change', observeVideos);
reduced.addEventListener('change', updateMotionPreference);
document.addEventListener('visibilitychange', () => videos.forEach(updateVideo));

let scrollFrame = 0;
let wheelTarget = null;
function cancelScroll() {
  cancelAnimationFrame(scrollFrame);
  scrollFrame = 0;
  wheelTarget = null;
}

function smoothScroll(destination, duration, onFinish = () => {}) {
  cancelScroll();
  const start = window.scrollY;
  const target = Math.min(Math.max(0, destination),
    document.documentElement.scrollHeight - document.documentElement.clientHeight);
  const startTime = performance.now();

  function finish() {
    window.scrollTo({ top: target, behavior: 'instant' });
    scrollFrame = 0;
    wheelTarget = null;
    onFinish();
  }
  if (reduced.matches || start === target) {
    finish();
    return;
  }
  function animate(now) {
    const progress = Math.min((now - startTime) / duration, 1);
    if (progress >= 1) {
      finish();
      return;
    }
    const eased = (1 - Math.cos(Math.PI * progress)) / 2;
    window.scrollTo({ top: start + (target - start) * eased, behavior: 'instant' });
    scrollFrame = requestAnimationFrame(animate);
  }
  scrollFrame = requestAnimationFrame(animate);
}

document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.defaultPrevented || event.button !== 0 ||
      event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const hash = link.getAttribute('href');
  const section = document.getElementById(hash.slice(1));
  if (!section) return;
  event.preventDefault();
  toggleMenu(false);
  const top = hash === '#top' ? 0 :
    window.scrollY + section.getBoundingClientRect().top - (mobile.matches ? 44 : 0);
  if (link !== backToTop && location.hash !== hash) history.pushState(null, '', hash);
  smoothScroll(top, 800, () => {
    section.setAttribute('tabindex', '-1');
    section.focus({ preventScroll: true });
  });
});

window.addEventListener('wheel', event => {
  // Keep native trackpad gestures and smooth out stepped mouse wheels.
  const stepped = event.deltaMode !== 0 || Math.abs(event.deltaY) >= 100;
  if (reduced.matches || !event.cancelable || event.ctrlKey || !stepped ||
      Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.target.closest('video[controls]')) {
    cancelScroll();
    return;
  }
  event.preventDefault();
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
  const destination = (wheelTarget ?? window.scrollY) + event.deltaY * unit;
  const limit = document.documentElement.scrollHeight - document.documentElement.clientHeight;
  const bounded = Math.max(0, Math.min(destination, limit));
  smoothScroll(bounded, 320);
  if (scrollFrame) wheelTarget = bounded;
}, { passive: false });
window.addEventListener('touchstart', cancelScroll, { passive: true });
window.addEventListener('popstate', cancelScroll);
window.addEventListener('keydown', event => {
  if (['PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown', ' '].includes(event.key)) cancelScroll();
});

const footer = backToTop.closest('footer');
let buttonFrame = 0;

function updateTopButton() {
  const viewportHeight = document.documentElement.clientHeight;
  const dockOffset = parseFloat(getComputedStyle(footer).getPropertyValue('--top-button-offset'));
  const viewportInset = parseFloat(getComputedStyle(backToTop).getPropertyValue('--top-button-edge'));
  const floatingTop = viewportHeight - viewportInset - backToTop.offsetHeight;
  const dockTop = footer.getBoundingClientRect().top - dockOffset;

  backToTop.classList.toggle('is-visible', pageTop.getBoundingClientRect().bottom <= 0);
  backToTop.classList.toggle('is-docked', dockTop <= floatingTop);
  buttonFrame = 0;
}

function scheduleTopButton() {
  if (!buttonFrame) buttonFrame = requestAnimationFrame(updateTopButton);
}

window.addEventListener('scroll', scheduleTopButton, { passive: true });
window.addEventListener('resize', scheduleTopButton);
const layoutObserver = new ResizeObserver(scheduleTopButton);
layoutObserver.observe(pageTop);
layoutObserver.observe(document.querySelector('main'));
updateTopButton();
