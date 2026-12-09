(() => {
  const pair = document.querySelector('.futura-glyph-pair');
  if (!pair || !('IntersectionObserver' in window)) return;

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const originalLetter = pair.querySelector('.futura-letter-a');
  const letter = pair.querySelector('.futura-glyph-letter use');
  const shape = pair.querySelector('.futura-glyph-shape use');
  const sprite = shape.getAttribute('href').split('#')[0];
  const allLetters = ['a', 't', 'e', 'o', 'g'];
  const interval = 500;
  const shapeDelay = 160;

  let current = 'a';
  let remaining = ['e', 'o', 'g'];
  let firstChange = true;
  let visible = false;
  let ready = false;
  let timer;
  let shapeTimer;

  function setLetter(key) {
    if (key === 'a') letter.removeAttribute('href');
    else letter.setAttribute('href', sprite + '#' + key);
    originalLetter.hidden = key !== 'a';
  }

  function setShape(key) {
    shape.setAttribute('href', sprite + '#' + key + '-1');
  }

  function nextLetter() {
    if (firstChange) {
      firstChange = false;
      return 't';
    }
    if (!remaining.length) remaining = [...allLetters];
    // Avoid repeating a letter across the boundary between shuffled sets.
    const candidates = remaining.filter(key => key !== current);
    const next = candidates[Math.floor(Math.random() * candidates.length)];
    remaining.splice(remaining.indexOf(next), 1);
    return next;
  }

  function cycle() {
    current = nextLetter();
    setLetter(current);
    shapeTimer = setTimeout(() => setShape(current), shapeDelay);
  }

  function sync() {
    clearInterval(timer);
    clearTimeout(shapeTimer);
    if (motion.matches) {
      current = 'a';
      firstChange = true;
      remaining = ['e', 'o', 'g'];
      setLetter(current);
    }
    setShape(current);
    if (ready && visible && !document.hidden && !motion.matches) {
      timer = setInterval(cycle, interval);
    }
  }

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= 0.15;
    sync();
  }, { threshold: 0.15 });

  observer.observe(pair);
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);

  const assets = new Image();
  assets.src = sprite;
  assets.decode().then(() => {
    ready = true;
    sync();
  }).catch(() => {});
})();
