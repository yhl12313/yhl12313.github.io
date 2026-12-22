(()=>{
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const videos=document.querySelectorAll('main video');
const playback=new IntersectionObserver(entries=>entries.forEach(({target:v,isIntersecting,intersectionRatio})=>{
 if(!isIntersecting||intersectionRatio<.12||motion.matches){v.pause();return}
 if(!v.hasAttribute('src'))v.src=v.dataset.src;
 v.play().catch(()=>{v.controls=true});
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