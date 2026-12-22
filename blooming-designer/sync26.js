(()=>{
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const wide=matchMedia('(min-width:768px)');
const videos=document.querySelectorAll('main video');
const story=document.querySelector('.story'),stage=story.querySelector('.story-stage'),film=stage.querySelector('video');
const visible=new Set(),active=new Set(),positions=new WeakMap();
const poster=stage.querySelector('.film-poster');
function revealFilm(){
 if(!film.paused&&film.readyState>=2)stage.classList.add('has-frame');
}
film.addEventListener('playing',()=>{
 if(film.requestVideoFrameCallback)film.requestVideoFrameCallback(revealFilm);
 else requestAnimationFrame(revealFilm);
});
film.addEventListener('emptied',()=>stage.classList.remove('has-frame'));
function prepare(v){
 if(v.hasAttribute('src')||v.dataset.done)return;
 v.muted=true;
 v.preload=motion.matches?'metadata':'auto';
 v.src=v.dataset.src;
 if(positions.has(v))v.currentTime=positions.get(v);
}
function playback(v,on){
 if(!on||document.hidden||motion.matches||v.dataset.done){
  if(active.delete(v)||document.hidden)v.pause();
  return;
 }
 if(active.has(v))return;
 prepare(v);
 active.add(v);
 v.play().catch(error=>{
  if(!active.has(v)||error.name==='AbortError')return;
  active.delete(v);
  v.controls=true;
 });
}
const fullButton=stage.querySelector('.film-full');
const root=document.documentElement;
let pendingFull=false;
function nativeFull(){
 return document.fullscreenElement||document.webkitFullscreenElement||film.webkitDisplayingFullscreen;
}
function closeViewer(){
 pendingFull=false;
 root.classList.remove('film-open');
 fullButton.setAttribute('aria-label','영상 전체화면 보기');
 film.controls=motion.matches;
}
function openViewer(){
 if(!pendingFull||nativeFull())return;
 pendingFull=false;
 root.classList.add('film-open');
 fullButton.setAttribute('aria-label','영상 전체화면 닫기');
}
fullButton.addEventListener('click',()=>{
 if(root.classList.contains('film-open')){closeViewer();return}
 prepare(film);
 pendingFull=true;
 film.controls=true;
 if(film.paused)film.play().catch(()=>{});
 try{
  if(document.fullscreenEnabled&&film.requestFullscreen)film.requestFullscreen().catch(openViewer);
  else if(film.webkitEnterFullscreen)film.webkitEnterFullscreen();
  else if(film.webkitRequestFullscreen)film.webkitRequestFullscreen();
  else openViewer();
 }catch{openViewer()}
 setTimeout(openViewer,450);
});
function restoreControls(){
 if(!nativeFull())closeViewer();
}
document.addEventListener('fullscreenchange',restoreControls);
document.addEventListener('webkitfullscreenchange',restoreControls);
film.addEventListener('webkitendfullscreen',closeViewer);
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&root.classList.contains('film-open'))closeViewer();
});
const warm=new IntersectionObserver(entries=>{
 for(const {target:v,isIntersecting} of entries)if(isIntersecting)prepare(v);
},{rootMargin:'60% 0px'});
const release=new IntersectionObserver(entries=>{
 for(const {target:v,isIntersecting} of entries){
  if(isIntersecting||!v.hasAttribute('src')||v.dataset.done||visible.has(v))continue;
  playback(v,false);
  if(v.currentTime)positions.set(v,v.currentTime);
  v.pause();v.removeAttribute('src');v.load();
 }
},{rootMargin:'2400px 0px'});
const observer=new IntersectionObserver(entries=>{
 for(const {target:v,isIntersecting} of entries){
  if(isIntersecting)visible.add(v);else visible.delete(v);
  if(v===film&&!wide.matches&&!isIntersecting&&!nativeFull()&&!root.classList.contains('film-open')){
   stage.classList.remove('has-frame');
  }
  if(v!==film||!wide.matches)playback(v,isIntersecting);
 }
});
for(const v of videos){
 v.controls=motion.matches;
 if(v.dataset.once!==undefined)v.addEventListener('ended',()=>{v.dataset.done='1';active.delete(v)});
 warm.observe(v);release.observe(v);observer.observe(v);
}
// Keep the film at its final resolution. Only the composite scale changes.
let queued=false,progress=null,lastTime=0;
function update(now){
 queued=false;
 if(!wide.matches||root.classList.contains("film-open")){
  film.style.removeProperty('transform');poster.style.removeProperty('transform');
  progress=null;lastTime=0;
  playback(film,visible.has(film));return;
 }
 const rect=story.getBoundingClientRect(),frame=stage.getBoundingClientRect();
 const pin=Math.max(0,(innerHeight-frame.height)/2),travel=Math.max(1,rect.height-frame.height);
 const target=motion.matches?1:Math.min(1,Math.max(0,2*(pin-rect.top)/travel));
 const inView=frame.bottom>0&&frame.top<innerHeight&&!document.hidden;
 // Smooth wheel steps independently of the display's refresh rate.
 if(progress!==target){
  const dt=lastTime?Math.min(now-lastTime,40):16;
  if(progress===null||!inView||motion.matches)progress=target;
  else progress+=(target-progress)*(1-Math.exp(-dt/50));
  if(Math.abs(target-progress)<.0005)progress=target;
  poster.style.transform=film.style.transform='scale('+(.75+.25*progress)+')';
 }
 lastTime=progress===target?0:now;
 if(progress!==target)queue();
 // Start decoding during the last part of the zoom. Small scroll reversals
 // should not switch back and forth between the poster and the video.
 const ready=progress>=(active.has(film) ? .90 : .97);
 if(!ready&&!motion.matches)stage.classList.remove('has-frame');
 playback(film,ready&&inView);
}
function queue(){
 if(!queued){queued=true;requestAnimationFrame(update)}
}
function refresh(){
 for(const v of videos){
  v.controls=motion.matches;
  if(v!==film)playback(v,visible.has(v));
 }
 queue();
}
addEventListener('scroll',()=>{if(wide.matches)queue()},{passive:true});
addEventListener('resize',queue);
wide.addEventListener('change',refresh);
motion.addEventListener('change',refresh);
document.addEventListener('visibilitychange',refresh);
update(performance.now());
const timers=new Map();
const reveal=new IntersectionObserver(entries=>entries.forEach(({target:p,isIntersecting})=>{
 clearTimeout(timers.get(p));
 if(isIntersecting)timers.set(p,setTimeout(()=>{p.classList.replace('waiting','revealed');timers.delete(p);reveal.unobserve(p)},80));
}),{rootMargin:'0px 0px -'+Math.round(innerHeight*.12)+'px 0px'});
document.querySelectorAll('section:not(.intro) .copy p').forEach(p=>{p.classList.add('waiting');reveal.observe(p)});
})();

