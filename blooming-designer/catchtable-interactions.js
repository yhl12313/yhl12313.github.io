const back=document.querySelector('.back-link');
const home=new URL('index.html',location.href);
if(document.referrer){const referrer=new URL(document.referrer);if(referrer.origin===location.origin&&(referrer.pathname===home.pathname||referrer.pathname===home.pathname.slice(0,-10))){back.addEventListener('click',event=>{if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;event.preventDefault();history.back();});}}
const topButton=document.querySelector('.back-to-top'),reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
function syncTop(){const visible=scrollY>Math.min(innerHeight*.5,320);topButton.classList.toggle('is-visible',visible);topButton.disabled=!visible;}
topButton.addEventListener('click',()=>scrollTo({top:0,behavior:reducedMotion.matches?'instant':'smooth'}));
let topFrame=0;function queueTop(){if(topFrame)return;topFrame=requestAnimationFrame(()=>{topFrame=0;syncTop()})}addEventListener('scroll',queueTop,{passive:true});addEventListener('resize',queueTop,{passive:true});syncTop();

;
/* Scroll-led, one-shot sequences from the supplied CATCHTABLE reference video. */
(() => {
 const preference=matchMedia('(prefers-reduced-motion: reduce)');
 if(!('IntersectionObserver' in window)||preference.matches)return;
 const callbacks=new Map();
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries){
   if(!entry.isIntersecting||entry.intersectionRect.height<Math.min(entry.boundingClientRect.height*.22,innerHeight*.24))continue;
   const play=callbacks.get(entry.target);if(!play)continue;
   observer.unobserve(entry.target);callbacks.delete(entry.target);play();
  }
 },{threshold:[0,.1,.2,.3,.4,.5,.7,1],rootMargin:'0px 0px -6% 0px'});
 function once(target,play){if(target){callbacks.set(target,play);observer.observe(target);}}
 function node(id){return document.querySelector('[data-design-node="'+id+'"]');}
 function prepare(target,kind,delay=0){
  if(!target)return;
  target.classList.add('ct-motion-item',kind);
  target.style.setProperty('--ct-motion-delay',delay+'ms');
 }
 function play(target){if(target)target.classList.add('ct-motion-played');}

 // Keep the existing gentle reveals outside the reference's animated diagrams.
 document.querySelectorAll('[data-reveal]:not(.research-export)').forEach(target=>{
  target.classList.add('case-reveal');once(target,()=>target.classList.add('is-visible'));
 });
 document.querySelectorAll('.research-export').forEach(figure=>{
  const bars=['327:4102','327:4104','327:4106','327:4108'].map(id=>figure.querySelector('[data-design-node="'+id+'"]>path')).filter(Boolean);
  if(bars.length){
   bars.forEach((bar,i)=>prepare(bar,'ct-motion-bar',i*110));
   const value=node('327:4113');prepare(value,'ct-motion-fade',1000);
   once(figure,()=>{bars.forEach(play);play(value);});
  }else{
   const groups=[node('327:4164'),node('327:4207'),node('327:4163')];
   groups.forEach((group,i)=>prepare(group,'ct-motion-fade',i*230));
   once(figure,()=>groups.forEach(play));
  }
 });

 // The responsive chart artwork keeps the Figma layout. Its moving regions
 // use the same transitions and timing as the desktop SVG layers.
 document.querySelectorAll('.research-export').forEach(figure=>{
  const sprites=[...figure.querySelectorAll('.ct-chart-sprite')];
  sprites.forEach(sprite=>prepare(sprite,sprite.dataset.motionKind,Number(sprite.dataset.motionDelay)));
  if(sprites.length)once(figure.querySelector('.ct-mobile-research'),()=>sprites.forEach(play));
 });

 // Each issue starts when its own explanation reaches the reading viewport.
 const connectors=[...document.querySelectorAll('.problem-analysis>.diagram-connector')];
 const calloutIds=[['4253','4254','4256','4255'],[],['4252'],['4257'],['4258'],['4259'],['4260']];
 document.querySelectorAll('.issue-card').forEach((card,i)=>{
  const highlights=calloutIds[i].map(id=>document.querySelector('.problem-analysis>.diagram-highlight img[src="assets/catchtable-hires-327-'+id+'.webp"]')?.parentElement).filter(Boolean);
  if(i===4){const crop=document.querySelector('.diagram-error-crop');if(crop)highlights.push(crop);}
  highlights.forEach(target=>prepare(target,'ct-motion-fade'));
  prepare(connectors[i],'ct-motion-line',160);
  prepare(card,'ct-motion-copy',420);
  once(card,()=>{highlights.forEach(play);play(connectors[i]);play(card);});
 });

 // Mobile art uses the same one-shot reveal as the desktop callouts.
 document.querySelectorAll('.ct-problem-art').forEach(art=>{
  const artwork=art.querySelector('img');
  if(!artwork)return;
  prepare(artwork,'ct-motion-fade');
  once(art,()=>play(artwork));
 });

 // Animate inside the SVG marker's static placement, retaining its native transform.
 const positioning=document.querySelector('.positioning-grid');
 if(positioning){
  const figures=[...positioning.querySelectorAll(':scope>figure')];
  const marker=node('358:2004')?.querySelector('image');
  const previous=node('358:2003');
  const axes=[node('358:1995'),node('358:1996')];
  figures.forEach(figure=>prepare(figure,'ct-motion-fade',350));
  axes.forEach((axis,i)=>prepare(axis,i?'ct-motion-axis-x':'ct-motion-axis-y',700));
  prepare(previous,'ct-motion-fade',1450);
  prepare(marker,'ct-motion-marker',1250);
  once(figures[0],()=>{positioning.classList.add('ct-position-played');play(figures[0]);});
  once(figures[1],()=>{play(figures[1]);axes.forEach(play);play(previous);play(marker);});
 }
 document.body.classList.add('ct-reference-motion');
 preference.addEventListener('change',event=>{
  if(!event.matches)return;
  observer.disconnect();callbacks.clear();document.body.classList.remove('ct-reference-motion');
  document.querySelectorAll('.case-reveal').forEach(target=>target.classList.add('is-visible'));
 });
})();

/* Use the same one-shot component spread for both responsive boards. */
(() => {
  if (!('IntersectionObserver' in window)) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 767px)');

  function setup(board, isMobile) {
    if (!board) return;
    const pieces = [...board.querySelectorAll(isMobile ? ':scope > .ct-component-tile' : ':scope > img')];
    const images = [...board.querySelectorAll('img')];
    let observer, resizeObserver, holdTimer, finishTimer;
    let played = false;
    let lastWidth = 0;
    let lastHeight = 0;
    const enabled = () => mobile.matches === isMobile && !reduced.matches;

    function measure() {
      lastWidth = board.clientWidth;
      lastHeight = board.clientHeight;
      pieces.forEach((piece, i) => {
        const x = lastWidth * .5 - piece.offsetLeft - piece.offsetWidth * .5 + (i % 3 - 1) * lastWidth * .006;
        const y = lastHeight * .5 - piece.offsetTop - piece.offsetHeight * .5 + (Math.floor(i / 3) % 3 - 1) * lastHeight * .012;
        piece.style.setProperty('--component-gather-x', x + 'px');
        piece.style.setProperty('--component-gather-y', y + 'px');
      });
    }

    function finish() {
      clearTimeout(holdTimer);
      clearTimeout(finishTimer);
      observer?.disconnect();
      resizeObserver?.disconnect();
      board.classList.remove('ct-components-ready', 'ct-components-spreading');
      pieces.forEach(piece => {
        piece.style.removeProperty('--component-gather-x');
        piece.style.removeProperty('--component-gather-y');
      });
      board.dataset.componentsMotion = played ? 'settled' : 'static';
    }

    function prepare() {
      if (!enabled()) { finish(); return; }
      if (played || board.classList.contains('ct-components-ready')) return;
      // The mobile tile boxes are laid out only while the spread is active.
      board.classList.add('ct-components-ready');
      measure();
      board.dataset.componentsMotion = 'gathered';
      observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting || entry.intersectionRect.height < Math.min(entry.boundingClientRect.height * .28, innerHeight * .3)) return;
        played = true;
        observer.disconnect();
        Promise.allSettled(images.map(image => image.decode())).then(results => {
          if (!enabled() || !board.classList.contains('ct-components-ready')) return;
          if (isMobile && results[0]?.status === 'rejected') { finish(); return; }
          holdTimer = setTimeout(() => {
            board.classList.add('ct-components-spreading');
            board.dataset.componentsMotion = 'spreading';
            finishTimer = setTimeout(finish, 1300);
          }, 450);
        });
      }, { threshold: [0, .15, .25, .28, .3, .4, .6, 1], rootMargin: '0px 0px -8% 0px' });
      observer.observe(board);
      if ('ResizeObserver' in window) {
        resizeObserver = new ResizeObserver(() => {
          if (Math.abs(board.clientWidth - lastWidth) < 1 && Math.abs(board.clientHeight - lastHeight) < 1) return;
          if (played) finish();
          else measure();
        });
        resizeObserver.observe(board);
      }
    }

    mobile.addEventListener('change', prepare);
    reduced.addEventListener('change', prepare);
    prepare();
  }

  setup(document.querySelector('[data-individual-frame="358:2341"]'), false);
  setup(document.querySelector('.ct-mobile-components'), true);
})();

;
(() => {
 const media=matchMedia('(min-width:768px)');
 const videos=[...document.querySelectorAll('.service-video')],visible=new Set(),states=new WeakMap();
 const active=v=>(media.matches||v.closest('.catchtable-mobile-service'))&&!document.hidden&&visible.has(v);
 function clear(state){if(state.timer!==null){clearTimeout(state.timer);state.timer=null}}
 function update(v){
  const state=states.get(v);
  if(!active(v)){clear(state);v.pause();return}
  if(!v.getAttribute('src')){v.src=v.dataset.src;v.load()}
  if(v.ended){
   if(state.deadline===null)state.deadline=performance.now()+3000;
   v.dataset.replay='waiting';
   if(state.timer===null)state.timer=setTimeout(()=>{
    state.timer=null;if(!active(v))return;
    state.deadline=null;v.currentTime=0;v.dataset.replay='playing';v.play().catch(()=>{});
   },Math.max(0,state.deadline-performance.now()));
  }else{v.dataset.replay='playing';v.play().catch(()=>{})}
 }
 videos.forEach(v=>{
  states.set(v,{timer:null,deadline:null});
  v.addEventListener('ended',()=>{const s=states.get(v);clear(s);s.deadline=performance.now()+3000;update(v)});
 });
 const io=new IntersectionObserver(entries=>entries.forEach(({target,isIntersecting,intersectionRatio})=>{
  if(isIntersecting&&intersectionRatio>=.25)visible.add(target);else visible.delete(target);update(target);
 }),{threshold:[0,.25]});
 videos.forEach(v=>io.observe(v));
 document.addEventListener('visibilitychange',()=>videos.forEach(update));
 media.addEventListener('change',()=>videos.forEach(update));
})();

;
