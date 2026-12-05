const back=document.querySelector('.back-link');
const referrer=document.referrer?new URL(document.referrer):null;
const homePath=new URL('index.html',location.href).pathname;
if(referrer&&referrer.origin===location.origin&&(referrer.pathname===homePath||referrer.pathname===homePath.replace(/index\.html$/,''))){back.addEventListener('click',event=>{if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;event.preventDefault();history.back();});}
const backToTop=document.querySelector('.back-to-top');
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
function syncBackToTop(){const visible=scrollY>Math.min(innerHeight*.5,320);backToTop.hidden=false;backToTop.classList.toggle('is-visible',visible);backToTop.disabled=!visible;}
backToTop.addEventListener('click',()=>scrollTo({top:0,behavior:reducedMotion.matches?'instant':'smooth'}));
addEventListener('scroll',syncBackToTop,{passive:true});addEventListener('resize',syncBackToTop,{passive:true});syncBackToTop();
