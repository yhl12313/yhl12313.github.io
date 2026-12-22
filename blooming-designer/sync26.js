(()=>{
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const videos=document.querySelectorAll('main video');
const wide=matchMedia('(min-width:768px)');const storyVideo=document.querySelector('.story video');
const active=new Set();
const positions=new WeakMap();
function play(v,retry=true){
 if(!active.has(v)||motion.matches)return;
 if(v.dataset.once!==undefined&&v.dataset.done)return;
 v.muted=true;
 if(!v.hasAttribute('src')){
  v.src=v.dataset.src;
  if(positions.has(v))v.currentTime=positions.get(v);
 }
 v.play().then(()=>{v.controls=false}).catch(error=>{
  if(!active.has(v)||motion.matches||error.name==='AbortError')return;
  if(retry){v.load();setTimeout(()=>play(v,false),300)}
  else v.controls=true;
 });
}
const release=new IntersectionObserver(entries=>entries.forEach(({target:v,isIntersecting})=>{
 if(isIntersecting||motion.matches||!v.hasAttribute('src')||v.dataset.done)return;
 active.delete(v);
 if(v.currentTime)positions.set(v,v.currentTime);
 v.pause();v.removeAttribute('src');v.load();
}),{rootMargin:'1200px 0px'});
for(const v of videos)release.observe(v);
for(const v of videos)if(v.dataset.once!==undefined)v.addEventListener('ended',()=>{v.dataset.done='1';v.pause()});
const playback=new IntersectionObserver(entries=>entries.forEach(({target:v,isIntersecting,intersectionRatio})=>{
 if(v===storyVideo&&wide.matches&&!motion.matches)return;
 if(!isIntersecting||(wide.matches&&intersectionRatio<.12)||motion.matches){active.delete(v);v.pause();return}
 active.add(v);play(v);
}),{threshold:[0,.12]});
function observe(){playback.disconnect();videos.forEach(v=>{if(motion.matches){v.pause();v.controls=true;v.src=v.dataset.src}else{v.controls=false;playback.observe(v)}})}
observe();wide.addEventListener("change",observe);motion.addEventListener('change',observe);
const timers=new Map();
const reveal=new IntersectionObserver(entries=>entries.forEach(({target:p,isIntersecting})=>{
 clearTimeout(timers.get(p));
 if(isIntersecting)timers.set(p,setTimeout(()=>{p.classList.replace('waiting','revealed');timers.delete(p);reveal.unobserve(p)},80));
}),{rootMargin:'0px 0px -'+Math.round(innerHeight*.12)+'px 0px'});
document.querySelectorAll('section:not(.intro) .copy p').forEach(p=>{p.classList.add('waiting');reveal.observe(p)});
})();

// Story film: scroll-driven expansion on desktop, plays once fully expanded (same rule as TOMORROW on PC).
(()=>{
const story=document.querySelector('.story'),stage=story&&story.querySelector('.story-stage'),v=stage&&stage.querySelector('video');
if(!v)return;
const wide=matchMedia('(min-width:768px)'),motion=matchMedia('(prefers-reduced-motion: reduce)');
let queued=false,playing=false;
function update(){
 queued=false;
 if(!wide.matches){playing=false;story.style.removeProperty('--story-progress');return}
 const r=story.getBoundingClientRect(),pin=parseFloat(getComputedStyle(stage).top)||0,travel=Math.max(1,story.offsetHeight-stage.offsetHeight);
 const p=motion.matches?1:Math.max(0,Math.min(1,(pin-r.top)/travel*2));
 story.style.setProperty('--story-progress',p.toFixed(4));
 const s=stage.getBoundingClientRect();
 const active=p>=.98&&s.bottom>0&&s.top<innerHeight&&!document.hidden&&!motion.matches;
 if(active&&!playing){v.muted=true;if(!v.hasAttribute('src'))v.src=v.dataset.src;v.play().catch(()=>{});playing=true}
 else if(!active&&playing){v.pause();playing=false}
}
const queue=()=>{if(!queued){queued=true;requestAnimationFrame(update)}};
addEventListener('scroll',queue,{passive:true});addEventListener('resize',queue);wide.addEventListener('change',queue);document.addEventListener('visibilitychange',queue);update();
})();
