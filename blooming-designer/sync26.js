(()=>{
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const videos=document.querySelectorAll('main video');
const wide=matchMedia('(min-width:768px)');const storyVideo=document.querySelector('.story video');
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
 if(v===storyVideo&&wide.matches&&!motion.matches)return;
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

// Story film: scroll-driven expansion on desktop, plays once fully expanded (same rule as TOMORROW on PC).
(()=>{
const story=document.querySelector('.story'),stage=story&&story.querySelector('.story-stage'),v=stage&&stage.querySelector('video');
if(!v)return;
const wide=matchMedia('(min-width:768px)'),motion=matchMedia('(prefers-reduced-motion: reduce)');
let queued=false,playing=false;
function update(){
 queued=false;
 if(!wide.matches){story.style.removeProperty('--story-progress');return}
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

// Key visual board: grayscale base; a tile shows its colour on hover and keeps it after a click.
(()=>{
const img=document.querySelector('.key img');if(!img)return;
const W=1702,H=905,T=[0.2,0.2,105.4,105.4,114.1,0.2,105.4,105.4,228,0.2,105.4,105.4,341.8,0.2,105.4,105.4,455.7,0.2,105.4,105.4,569.6,0.2,105.4,105.4,683.4,0.2,105.4,105.4,797.3,0.2,105.4,105.4,0.2,114.1,105.4,105.4,114.1,114.1,105.4,105.4,228,114.1,105.4,105.4,341.8,114.1,105.4,105.4,455.7,114.1,105.4,105.4,569.6,114.1,105.4,105.4,683.4,114.1,105.4,105.4,797.3,114.1,105.4,105.4,0.2,228,105.4,105.4,114.1,228,105.4,105.4,228,228,105.4,105.4,341.8,228,105.4,105.4,455.7,228,105.4,105.4,569.6,228,105.4,105.4,683.4,228,105.4,105.4,797.3,228,105.4,105.4,0.2,341.9,105.4,105.4,114.1,341.9,105.4,105.4,228,341.9,105.4,105.4,341.8,341.9,105.4,105.4,455.7,341.9,105.4,105.4,569.6,341.9,105.4,105.4,683.4,341.9,105.4,105.4,797.3,341.9,105.4,105.4,0.2,455.8,105.4,105.4,114.1,455.8,105.4,105.4,228,455.8,105.4,105.4,341.8,455.8,105.4,105.4,455.7,455.8,105.4,105.4,569.6,455.8,105.4,105.4,683.4,455.8,105.4,105.4,797.3,455.8,105.4,105.4,0.2,569.7,105.4,105.4,114.1,569.7,105.4,105.4,228,569.7,105.4,105.4,341.8,569.7,105.4,105.4,455.7,569.7,105.4,105.4,569.6,569.7,105.4,105.4,683.4,569.7,105.4,105.4,797.3,569.7,105.4,105.4,0.2,683.6,105.4,105.4,114.1,683.6,105.4,105.4,228,683.6,105.4,105.4,341.8,683.6,105.4,105.4,455.7,683.6,105.4,105.4,569.6,683.6,105.4,105.4,683.4,683.6,105.4,105.4,797.3,683.6,105.4,105.4,0.2,797.5,105.4,105.4,114.1,797.5,105.4,105.4,228,797.5,105.4,105.4,341.8,797.5,105.4,105.4,455.7,797.5,105.4,105.4,569.6,797.5,105.4,105.4,683.4,797.5,105.4,105.4,797.3,797.5,105.4,105.4,911.2,0.2,105.5,105.5,1025.2,0.2,105.5,105.5,1139.2,0.2,105.5,105.5,1253.2,0.2,105.5,105.5,1367.3,0.2,105.5,105.5,1481.3,0.2,105.5,105.5,1595.3,0.2,105.5,105.5,911.2,114.3,105.5,105.5,1025.2,114.3,105.5,105.5,1139.2,114.3,105.5,105.5,1253.2,114.3,105.5,105.5,1367.3,114.3,105.5,105.5,1481.3,114.3,105.5,105.5,1595.3,114.3,105.5,105.5,911.2,228.3,105.5,105.5,1025.2,228.3,105.5,105.5,1139.2,228.3,105.5,105.5,1253.2,228.3,105.5,105.5,1367.3,228.3,105.5,105.5,1481.3,228.3,105.5,105.5,1595.3,228.3,105.5,105.5,911.2,342.3,105.5,105.5,1025.2,342.3,105.5,105.5,1139.2,342.3,105.5,105.5,1253.2,342.3,105.5,105.5,1367.3,342.3,105.5,105.5,1481.3,342.3,105.5,105.5,1595.3,342.3,105.5,105.5,910.9,456.1,106,106,1025.2,456.3,105.5,105.5,1139.2,456.3,105.5,105.5,1253.2,456.3,105.5,105.5,1367.3,456.3,105.5,105.5,1481.3,456.3,105.5,105.5,1595.3,456.3,105.5,105.5,911.2,570.4,105.5,105.5,1025.2,570.4,105.5,105.5,1139.2,570.4,105.5,105.5,1253.2,570.4,105.5,105.5,1367.3,570.4,105.5,105.5,1481.3,570.4,105.5,105.5,1595.3,570.4,105.5,105.5,911.2,684.4,105.5,105.5,1025.2,684.4,105.5,105.5,1139.2,684.4,105.5,105.5,1253.2,684.4,105.5,105.5,1367.3,684.4,105.5,105.5,1481.3,684.4,105.5,105.5,1595.3,684.4,105.5,105.5,911.2,798.4,105.5,105.5,1025.2,798.4,105.5,105.5,1139.2,798.4,105.5,105.5,1253.2,798.4,105.5,105.5,1367.3,798.4,105.5,105.5,1481.3,798.4,105.5,105.5,1595.3,798.4,105.5,105.5];
const board=document.createElement('div');board.className='key-board';img.replaceWith(board);board.append(img);
const src=new URL(img.getAttribute('src'),location.href).href;
for(let i=0;i<T.length;i+=4){
 const [x,y,w,h]=T.slice(i,i+4),b=document.createElement('button');
 b.type='button';b.className='key-tile';b.setAttribute('aria-pressed','false');b.setAttribute('aria-label','글자 조합 '+(i/4+1));
 Object.assign(b.style,{left:x/W*100+'%',top:y/H*100+'%',width:w/W*100+'%',height:h/H*100+'%',backgroundImage:'url("'+src+'")',backgroundSize:W/w*100+'% '+H/h*100+'%',backgroundPosition:x/(W-w)*100+'% '+y/(H-h)*100+'%'});
 b.addEventListener('click',()=>b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true')));
 board.append(b);
}
})();
