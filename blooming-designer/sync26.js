(()=>{
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const videos=document.querySelectorAll('main video');
const active=new Set();
const positions=new WeakMap();
function play(v,retry=true){
 if(!active.has(v)||motion.matches)return;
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
 if(isIntersecting||motion.matches||!v.hasAttribute('src'))return;
 active.delete(v);
 if(v.currentTime)positions.set(v,v.currentTime);
 v.pause();v.removeAttribute('src');v.load();
}),{rootMargin:'1200px 0px'});
for(const v of videos)release.observe(v);
const playback=new IntersectionObserver(entries=>entries.forEach(({target:v,isIntersecting,intersectionRatio})=>{
 if(!isIntersecting||intersectionRatio<.12||motion.matches){active.delete(v);v.pause();return}
 active.add(v);play(v);
}),{threshold:[0,.12]});
function observe(){playback.disconnect();videos.forEach(v=>{if(motion.matches){v.pause();v.controls=true;v.src=v.dataset.src}else{v.controls=false;playback.observe(v)}})}
observe();motion.addEventListener('change',observe);
const timers=new Map();
const reveal=new IntersectionObserver(entries=>entries.forEach(({target:p,isIntersecting})=>{
 clearTimeout(timers.get(p));
 if(isIntersecting)timers.set(p,setTimeout(()=>{p.classList.replace('waiting','revealed');timers.delete(p);reveal.unobserve(p)},80));
}),{rootMargin:'0px 0px -'+Math.round(innerHeight*.12)+'px 0px'});
document.querySelectorAll('section:not(.intro) .copy p').forEach(p=>{p.classList.add('waiting');reveal.observe(p)});
})();