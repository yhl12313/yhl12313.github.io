const menu=document.querySelector('.bar button');const nav=document.querySelector('#navigation');function toggle(open){nav.classList.toggle('open',open);menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'메뉴 닫기':'메뉴 열기')}menu.onclick=()=>toggle(!nav.classList.contains('open'));nav.onclick=()=>toggle(false);document.addEventListener('keydown',event=>{if(event.key==='Escape'&&nav.classList.contains('open')){toggle(false);menu.focus()}});const reduced=matchMedia('(prefers-reduced-motion: reduce)');const observer=new IntersectionObserver(entries=>{for(const {target,isIntersecting} of entries){if(isIntersecting&&!reduced.matches){target.play().catch(()=>{target.controls=true})}else{target.pause()}}});document.querySelectorAll('video').forEach(video=>{video.controls=reduced.matches;observer.observe(video)});

const backToTop = document.querySelector('.up');
const pageTop = document.querySelector('#top');
let scrollFrame = 0;

function cancelTopScroll() {
  cancelAnimationFrame(scrollFrame);
  scrollFrame = 0;
}

backToTop.addEventListener('click', event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  cancelTopScroll();

  const startPosition = window.scrollY;
  const duration = 800;

  function finish() {
    window.scrollTo({ top: 0, behavior: 'instant' });
    pageTop.focus({ preventScroll: true });
    scrollFrame = 0;
  }

  if (reduced.matches || startPosition === 0) {
    finish();
    return;
  }

  const startTime = performance.now();
  function animate(now) {
    const progress = Math.min((now - startTime) / duration, 1);
    if (progress >= 1) {
      finish();
      return;
    }
    const eased = (1 - Math.cos(Math.PI * progress)) / 2;
    window.scrollTo({ top: startPosition * (1 - eased), behavior: 'instant' });
    scrollFrame = requestAnimationFrame(animate);
  }
  scrollFrame = requestAnimationFrame(animate);
});

window.addEventListener('wheel', cancelTopScroll, { passive: true });
window.addEventListener('touchstart', cancelTopScroll, { passive: true });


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
