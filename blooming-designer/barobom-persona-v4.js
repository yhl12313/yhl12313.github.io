const viewport = document.querySelector('.bb-persona-viewport');
const track = viewport.querySelector('.bb-persona-track');
const controls = viewport.querySelector('.bb-persona-controls');
const buttons = [...controls.querySelectorAll('button')];
const slides = [...track.children];

function showPersona(name) {
  if (track.dataset.view === name) return;
  if (track.dataset.view) track.setAttribute('data-animate', '');
  track.dataset.view = name;
  for (const slide of slides) slide.inert = slide.dataset.persona !== name;
  for (const button of buttons) button.setAttribute('aria-pressed', String(button.value === name));
}

for (const button of buttons) button.addEventListener('click', () => showPersona(button.value));
showPersona('kim');
controls.hidden = false;

/* Persona text reveal on scroll position (and again for the newly selected persona) */
(()=>{
  const cards=[...document.querySelectorAll('.bb-persona-card')]; if(!cards.length) return;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const itemsOf=c=>[...c.querySelectorAll('.bb-persona-title,.bb-persona-meta,.bb-persona-detail>div')];
  cards.forEach(c=>itemsOf(c).forEach((el,i)=>{el.classList.add('bb-reveal');el.style.setProperty('--reveal-delay',(i*80)+'ms');}));
  requestAnimationFrame(()=>requestAnimationFrame(()=>cards.forEach(c=>c.classList.add('bb-reveal-ready'))));
  const show=c=>itemsOf(c).forEach(el=>el.classList.add('is-visible'));
  const hide=c=>itemsOf(c).forEach(el=>el.classList.remove('is-visible'));
  if(reduce.matches||!('IntersectionObserver' in window)){cards.forEach(show);return;}
  const track=document.querySelector('.bb-persona-track'); let inView=false;
  const current=()=>cards.find(c=>c.dataset.persona===(track.dataset.view||'kim'))||cards[0];
  new IntersectionObserver(es=>{for(const e of es){inView=e.isIntersecting; if(inView) show(current()); else cards.forEach(hide);}},{threshold:.35,rootMargin:'0px 0px -10% 0px'}).observe(document.querySelector('.bb-persona-viewport'));
  new MutationObserver(()=>{const c=current(); cards.filter(x=>x!==c).forEach(hide); hide(c); if(inView) setTimeout(()=>{if(current()===c) show(c);},450);}).observe(track,{attributes:true,attributeFilter:['data-view']});
})();

/* Reveal every text block on the page by scroll position (persona cards handled above) */
(()=>{
  const root=document.querySelector('main.bb-canvas')||document.querySelector('main'); if(!root) return;
  const cands=[...root.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,dt,dd,figcaption,blockquote')].filter(e=>e.textContent.trim()&&!e.closest('.bb-persona-card,svg'));
  const items=cands.filter(e=>!cands.some(o=>o!==e&&o.contains(e)));
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||!('IntersectionObserver' in window)) return;
  items.forEach(el=>el.classList.add('bb-text-reveal'));
  requestAnimationFrame(()=>requestAnimationFrame(()=>root.classList.add('bb-text-reveal-ready')));
  const io=new IntersectionObserver(es=>{
    let n=0;
    es.sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top||a.boundingClientRect.left-b.boundingClientRect.left);
    for(const e of es){const el=e.target;
      if(e.isIntersecting){el.style.setProperty('--reveal-delay',Math.min(n++*80,400)+'ms');el.classList.add('is-visible');}
      else{el.style.setProperty('--reveal-delay','0ms');el.classList.remove('is-visible');}
    }
  },{threshold:0,rootMargin:'0px 0px -8% 0px'});
  items.forEach(el=>io.observe(el));
})();
