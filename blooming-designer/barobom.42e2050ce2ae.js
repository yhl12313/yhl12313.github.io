(()=>{
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const vids=document.querySelectorAll('.bb-video');
  const io=new IntersectionObserver(es=>{for(const e of es){const v=e.target;if(e.isIntersecting){if(!v.src){v.src=v.dataset.src}if(!reduce)v.play().catch(()=>{})}else v.pause()}},{rootMargin:'200px 0px'});
  vids.forEach(v=>io.observe(v));
})();
