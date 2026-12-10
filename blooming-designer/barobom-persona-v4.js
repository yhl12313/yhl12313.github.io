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

/* Persona text reveal: rises in once the card is in view, stays visible; replays only when switching persona */
(()=>{
  const cards=[...document.querySelectorAll('.bb-persona-card')]; if(!cards.length) return;
  const itemsOf=c=>[...c.querySelectorAll('.bb-persona-title,.bb-persona-meta,.bb-persona-detail>div')];
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||!('IntersectionObserver' in window)) return;
  cards.forEach(c=>itemsOf(c).forEach((el,i)=>{el.classList.add('bb-reveal');el.style.setProperty('--reveal-delay',(i*80)+'ms');}));
  requestAnimationFrame(()=>requestAnimationFrame(()=>cards.forEach(c=>c.classList.add('bb-reveal-ready'))));
  const show=c=>itemsOf(c).forEach(el=>el.classList.add('is-visible'));
  const track=document.querySelector('.bb-persona-track'); let seen=false;
  const current=()=>cards.find(c=>c.dataset.persona===(track.dataset.view||'kim'))||cards[0];
  const vp=document.querySelector('.bb-persona-viewport');
  const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){seen=true;show(current());io.disconnect();}},{threshold:.35,rootMargin:'0px 0px -10% 0px'}); io.observe(vp);
  new MutationObserver(()=>{if(!seen) return; const c=current(); if(c.dataset.shown) return; c.dataset.shown='1'; setTimeout(()=>show(c),450);}).observe(track,{attributes:true,attributeFilter:['data-view']});
  const first=current(); first.dataset.shown='1';
})();

/* Text on open background only (not inside cards / UI mockups): rises in once, then stays */
(()=>{
  const root=document.querySelector('main.bb-canvas')||document.querySelector('main'); if(!root) return;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||!('IntersectionObserver' in window)) return;
  const boxed=el=>{ for(let p=el; p&&p!==root; p=p.parentElement){ if(p.classList&&p.classList.contains('bb-sec')) break; const cs=getComputedStyle(p);
    if((cs.backgroundColor&&cs.backgroundColor!=='rgba(0, 0, 0, 0)'&&cs.backgroundColor!=='transparent'&&!/text/.test(cs.backgroundClip||cs.webkitBackgroundClip||''))||(cs.backgroundImage!=='none'&&!/text/.test(cs.backgroundClip||cs.webkitBackgroundClip||''))||parseFloat(cs.borderTopWidth)>0||cs.boxShadow!=='none'||cs.backdropFilter!=='none') return true;
    for(const s of [...p.parentElement?.children||[]]){ if(s!==p&&s.getAttribute('aria-hidden')==='true'&&/backdrop|bg-/.test(s.className)) return true; } }
    return false; };
  /* screen mockups and the graphic keyword band are excluded */
  const skip='.bb-project-intro,.bb-persona-card,svg,[data-node-id="599:7430"],[data-sec="604:8312"],[data-sec="581:944"],[data-sec="586:958"],[data-sec="586:2058"]';
  const cands=[...root.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,dt,dd,figcaption,blockquote')].filter(e=>e.textContent.trim()&&!e.closest(skip));
  const items=cands.filter(e=>!cands.some(o=>o!==e&&o.contains(e))).filter(e=>!boxed(e));
  items.forEach(el=>el.classList.add('bb-text-reveal'));
  requestAnimationFrame(()=>requestAnimationFrame(()=>root.classList.add('bb-text-reveal-ready')));
  const io=new IntersectionObserver(es=>{ let n=0;
    es.filter(e=>e.isIntersecting).sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top||a.boundingClientRect.left-b.boundingClientRect.left)
      .forEach(e=>{const el=e.target; el.style.setProperty('--reveal-delay',Math.min(n++*80,400)+'ms'); el.classList.add('is-visible'); io.unobserve(el);});
  },{threshold:0,rootMargin:'0px 0px -8% 0px'});
  items.forEach(el=>io.observe(el));
})();

/* Sequence for 상태는 한눈에 / 조작을 손쉽게 */
(()=>{
  const sec=document.querySelector('[data-sec="581:944"]'); if(!sec) return;
  const a=sec.querySelector('[data-node-id="581:929"]'), b=sec.querySelector('[data-node-id="581:930"]'), c=sec.querySelector('[data-node-id="581:932"]'); if(!a||!b||!c) return;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||!('IntersectionObserver' in window)) return;
  a.classList.add('bb-seq-a'); b.classList.add('bb-seq-b'); c.classList.add('bb-seq-c');
  const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){sec.classList.add('bb-seq-in');io.disconnect();}},{threshold:.5}); io.observe(a);
})();

/* logo_motion: play once when the panel comes into view */
(()=>{
  const m=document.querySelector('.bb-logo-motion'); if(!m) return;
  if(!('IntersectionObserver' in window)){m.classList.add('is-playing');return;}
  const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){m.classList.add('is-playing');io.disconnect();}},{threshold:.4}); io.observe(m);
})();

/* icon_motion: draw the icons when the user reaches the section (once) */
(()=>{
  const sec=document.querySelector('[data-sec="586:982"]'); if(!sec||!sec.querySelector('.bb-im-icon')) return;
  if(!('IntersectionObserver' in window)){sec.classList.add('bb-im-play');return;}
  const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){sec.classList.add('bb-im-play');io.disconnect();}},{threshold:.5}); io.observe(sec);
})();

/* Top button (same behaviour as SUIT) */
(()=>{const b=document.querySelector('.back-to-top'); if(!b) return; b.hidden=false; const reduce=matchMedia('(prefers-reduced-motion: reduce)'); let q=false;
 const up=()=>{q=false; const v=scrollY>Math.min(innerHeight*.5,320); b.classList.toggle('is-visible',v); b.tabIndex=v?0:-1;};
 addEventListener('scroll',()=>{if(!q){q=true;requestAnimationFrame(up);}},{passive:true});
 b.addEventListener('click',()=>scrollTo({top:0,behavior:reduce.matches?'instant':'smooth'})); up();})();

/* Statistic numbers: count up from 0 when they come into view (once) */
(()=>{
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LS={"0":"0.0067em","1":"-0.1267em","2":"0.0067em","3":"0.0011em","4":"0.0178em","5":"0.0011em","6":"-0.01em","8":"0.0122em","9":"-0.0044em"};
  const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2, DUR=2000; /* ease-in-out (slow in, slow out) */
  const setups=[];
  for (const id of ['579:3871','579:3885']) { const el=document.querySelector('[data-node-id="'+id+'"]'); if(!el) continue; const target=parseFloat(el.textContent); setups.push({el, render:v=>{el.textContent=v.toFixed(1);}, target}); }
  const p3=document.querySelector('[data-node-id="580:926"]');
  if(p3){ const [a,b]=p3.querySelectorAll('span'); const target=parseFloat(a.textContent+b.textContent); setups.push({el:p3, render:v=>{const s=v.toFixed(1).split('.'); a.textContent=s[0]+'.'; b.textContent=s[1]; /* Figma's tight tracking suits only the open 7; other digits get per-digit tracking that keeps ~10px clear of % */ b.style.letterSpacing=s[1]==='7'?'':LS[s[1]];}, target}); }
  if(reduce||!setups.length) return;
  const run=s=>{ const t0=performance.now(); const step=now=>{ const k=Math.min(1,(now-t0)/DUR); const from=s.target/2; s.render(from+(s.target-from)*ease(k)); if(k<1) requestAnimationFrame(step); else s.render(s.target); }; requestAnimationFrame(step); };
  setups.forEach(s=>s.render(s.target/2)); /* start from the midpoint, not 0 */
  const io=new IntersectionObserver(es=>{ for (const e of es) if(e.isIntersecting){ const s=setups.find(x=>x.el===e.target); io.unobserve(e.target); run(s); } },{threshold:0,rootMargin:'0px 0px -8% 0px'});
  setups.forEach(s=>io.observe(s.el));
})();