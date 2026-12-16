(() => {
  const root = document.querySelector('.bm-mobile');
  const media = matchMedia('(max-width:767px)');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const people = root.querySelectorAll('.bm-person');
  const tabs = root.querySelectorAll('.bm-tabs button');
  tabs.forEach((tab,index) => tab.addEventListener('click', () => {
    tabs.forEach((button,i) => {
      button.setAttribute('aria-pressed', i === index);
      people[i].setAttribute('aria-hidden', i !== index);
    });
    root.querySelector('.bm-people').classList.toggle('show-lee', index === 1);
    if (seen) revealPerson(people[index],450);
    fit();
  }));

  // Keep authored lines intact when local fallback metrics differ.
  const lines = [...root.querySelectorAll('.bm-text span')];
  function fit() {
    if (!media.matches) return;
    const sizes = lines.map(line => {
      const width = line.clientWidth;
      return width && line.scrollWidth > width + 1 ? width / line.scrollWidth : 1;
    });
    lines.forEach((line,i) => {
      line.style.transform = sizes[i] < 1 ? 'scaleX(' + sizes[i] + ')' : '';
    });
  }
  if (document.fonts) {
    document.fonts.ready.then(fit);
    document.fonts.addEventListener('loadingdone',fit);
  }
  if ('ResizeObserver' in window) new ResizeObserver(fit).observe(root);
  else addEventListener('resize',fit);
  fit();
  let seen=false;
  if (!('IntersectionObserver' in window) || reduced.matches) return;

  function once(el,callback,threshold=0,rootMargin='0px') {
    const io=new IntersectionObserver(entries=>{
      if (!media.matches || !entries.some(e=>e.isIntersecting && e.intersectionRatio>=threshold)) return;
      io.disconnect();
      callback();
    },{threshold,rootMargin});
    io.observe(el);
  }

  // The desktop artwork has 33 path masks. Give their mobile copies unique IDs.
  const sources=document.querySelectorAll('.bb-canvas .bb-im-icon');
  if (sources.length===33) {
    const icons=document.createElement('div');
    icons.className='bm-icons';
    for (const source of sources) {
      const icon=source.cloneNode(true);
      const mask=icon.querySelector('mask');
      if (mask) {
        mask.id='mobile-'+mask.id;
        icon.querySelector('image').setAttribute('mask','url(#'+mask.id+')');
      } else icon.querySelector('image').classList.add('bm-icon-fade');
      icons.append(icon);
    }
    root.querySelector('.bm-board').append(icons);
    once(icons,()=>icons.classList.add('bb-im-play'),.5);
  }
  const sourceLogo=document.querySelector('.bb-canvas .bb-logo-motion');
  if (sourceLogo) {
    const logo=sourceLogo.cloneNode(true);
    logo.classList.remove('is-playing');
    root.querySelector('.bm-logo').append(logo);
    once(logo,()=>logo.classList.add('is-playing'),.4);
  }

  const slogan=root.querySelector('.bm-slogan');
  const insight=root.querySelector('.bm-insight');
  once(slogan.querySelector('.bm-text'),()=>slogan.classList.add('bm-on'),.5);
  // Watch the unscaled card centre, even in a short landscape viewport.
  const midpoint=insight.querySelector('.bm-insight-frame');
  const enter=new IntersectionObserver(entries=>{
    for (const entry of entries) {
      if (entry.isIntersecting && media.matches) insight.classList.add('bm-on');
    }
  });
  enter.observe(midpoint);
  const exit=new IntersectionObserver(entries=>{
    for (const entry of entries) {
      if (!entry.isIntersecting) insight.classList.remove('bm-on');
    }
  });
  exit.observe(insight);
  root.classList.add('bm-armed');

  // Same five text groups as desktop: title, profile, pain point, needs, goal.
  const delays=[0,1,1,2,2,3,3,4,4];
  people.forEach(person=>person.querySelectorAll('.bm-text').forEach((item,i)=>{
    item.classList.add('bb-text-reveal');
    item.style.setProperty('--reveal-delay',delays[i]*80+'ms');
  }));
  function revealPerson(person,delay) {
    if (person.dataset.shown) return;
    person.dataset.shown='1';
    setTimeout(()=>person.querySelectorAll('.bm-text').forEach(item=>item.classList.add('is-visible')),delay);
  }
  once(root.querySelector('.bm-people'),()=>{
    seen=true;
    revealPerson(root.querySelector('.bm-person[aria-hidden=false]'),0);
  },.35,'0px 0px -10% 0px');

  const io=new IntersectionObserver(entries=>{
    if (!media.matches) return;
    entries.filter(e=>e.isIntersecting).sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top ||
      a.boundingClientRect.left-b.boundingClientRect.left).forEach(({target},i)=>{
      target.style.setProperty('--reveal-delay',Math.min(i*80,400)+'ms');
      target.classList.add('is-visible');
      io.unobserve(target);
    });
  },{rootMargin:'0px 0px -8% 0px'});
  root.querySelectorAll('.bm-section:not(.bm-intro,.bm-slogan,.bm-system,.bm-insight) > .bm-text').forEach(item=>{
    item.classList.add('bb-text-reveal');
    io.observe(item);
  });
  requestAnimationFrame(()=>requestAnimationFrame(()=>root.classList.add('bb-text-reveal-ready')));

  root.querySelectorAll('[data-score]').forEach(el=>{
    const target=Number(el.dataset.score);
    el.textContent=(target/2).toFixed(1);
    once(el,()=>{
      const start=performance.now();
      function frame(now) {
        const t=Math.min(1,(now-start)/2000);
        const k=t<.5 ? 4*t*t*t : 1-(-2*t+2)**3/2;
        el.textContent=(target*(1+k)/2).toFixed(1);
        if (t<1) requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    },0,'0px 0px -8% 0px');
  });
})();