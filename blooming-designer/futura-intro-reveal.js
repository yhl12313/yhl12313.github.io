(() => {
  const stage = document.querySelector('.futura-intro-stage');
  if (!stage || !('IntersectionObserver' in window)) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  if (motion.matches) return;

  const poster = stage.querySelector('img');
  const svg = stage.querySelector('svg');
  const ns = svg.namespaceURI;
  const slots = [[0,9.66,106.96,186.76],[121.9,0,206.08,206.08],[353.29,9.66,155.12,186.76],[523.24,9.66,106.12,186.76],[635.03,9.66,195.72,186.76],[844.81,9.66,106.12,186.76],[976.21,9.66,155.12,186.76],[67.62,246.08,106.96,186.76],[197.92,246.08,162.68,190.96],[376.48,246.08,127.96,186.76],[520.32,246.08,162.68,190.96],[716.51,246.08,155.12,186.76],[868.82,246.08,194.88,186.76]];
  const glyphs = [["M360 667H90V0H134V345H354V385H134V627H360Z",90,0,270,667],["M400 676C205 676 54 524 54 332C54 140 204 -11 400 -11C595 -11 746 140 746 332C746 524 595 676 400 676ZM400 29C228 29 100 162 100 332C100 503 228 636 400 636C572 636 700 503 700 332C700 162 572 29 400 29Z",54,-11,692,687],["M420 0 202 315C217 315 249 316 284 328C367 356 396 424 396 490C396 542 379 597 327 633C283 663 237 667 186 667H90V0H134V315H154L370 0ZM134 627H189C215 627 263 623 291 607C317 593 350 558 350 491C350 405 293 355 198 355H134Z",90,0,330,667],["M410 667H90V0H410V40H134V345H404V385H134V627H410Z",90,0,320,667],["M14 667 258 -27 496 667H448L258 99L62 667Z",14,-27,482,694],["M90 667V250C90 177 94 129 128 79C178 6 257 -11 317 -11C377 -11 456 6 506 79C540 129 544 177 544 250V667H500V250C500 187 497 146 472 106C433 43 360 29 317 29C274 29 201 43 162 106C137 146 134 187 134 250V667Z",90,-11,454,678],["M404 627V667H14V627H187V0H231V627Z",14,0,390,667],["M524 0H572L295 687L14 0H62L151 219H435ZM167 259 294 575 419 259Z",14,0,558,687],["M23 0H71L230 300L391 0H439L256 340L430 667H382L230 382L79 667H31L206 340Z",23,0,416,667],["M438 280H674C672 237 656 182 630 142C594 87 512 29 398 29C226 29 100 163 100 330C100 500 230 636 401 636C484 636 550 601 592 566C610 551 637 524 656 492L691 520C664 558 639 582 611 604C559 644 496 676 402 676C208 676 54 530 54 332C54 133 203 -11 399 -11C501 -11 591 26 650 101C705 171 718 259 718 320H438Z",54,-11,664,687],["M736 0 650 92C726 172 746 262 746 332C746 524 594 676 400 676C205 676 54 524 54 332C54 140 205 -11 400 -11C517 -11 590 41 619 64L678 0ZM400 29C228 29 100 162 100 332C100 503 228 636 400 636C572 636 700 502 700 332C700 225 654 159 621 123L482 273H424L591 94C525 42 454 29 400 29Z",54,-11,692,687],["M330 260C330 242 327 208 313 188C301 171 276 152 234 152C198 152 176 167 163 181C148 197 138 222 138 249C138 288 157 311 172 323C196 342 232 347 267 357C300 366 330 379 356 408C384 440 392 475 392 514C392 551 386 595 351 631C327 656 287 676 234 676C184 676 144 658 118 634C82 600 74 560 74 518C74 501 76 488 81 472H125C120 486 118 498 118 512C118 562 134 589 146 602C164 622 194 636 231 636C271 636 298 622 316 602C339 577 346 547 346 512C346 487 342 454 321 430C298 405 263 398 230 388C198 378 165 372 138 350C112 328 94 293 94 251C94 211 110 172 134 150C157 129 195 114 235 114C292 114 330 140 349 172C365 199 370 238 370 260ZM197 26C197 5 213 -11 234 -11C255 -11 271 5 271 26C271 47 255 63 234 63C213 63 197 47 197 26Z",74,-11,318,687],["M152 119V667H108V119ZM93 30C93 9 109 -7 130 -7C151 -7 167 9 167 30C167 51 151 67 130 67C109 67 93 51 93 30Z",93,-7,74,674],["M33 310H230V128H270V310H467V348H270V530H230V348H33Z",33,128,434,402],["M169 673C87 673 34 617 34 542C34 467 87 411 169 411C251 411 304 467 304 542C304 617 251 673 169 673ZM169 447C104 447 74 498 74 542C74 586 104 637 169 637C234 637 264 586 264 542C264 498 234 447 169 447ZM92 1 122 -15 516 666 486 682ZM439 256C357 256 304 200 304 125C304 50 357 -6 439 -6C521 -6 574 50 574 125C574 200 521 256 439 256ZM439 30C374 30 344 81 344 125C344 169 374 220 439 220C504 220 534 169 534 125C534 81 504 30 439 30Z",34,-15,540,697],["M567 259C531 214 511 192 489 170L326 390C347 404 384 431 401 448C447 494 450 533 450 555C450 588 441 620 413 646C392 665 365 679 328 679C290 679 260 667 236 642C210 616 198 582 198 550C198 506 219 473 265 402L194 356C159 333 130 310 110 285C86 256 66 213 66 159C66 103 89 61 118 33C149 3 188 -13 239 -13C282 -13 320 -2 363 20C403 41 434 66 481 105L558 0H614L514 135C535 155 566 187 599 232ZM456 140C429 113 393 83 357 63C319 41 277 27 240 27C194 27 165 46 147 65C118 96 112 133 112 162C112 197 119 224 141 254C162 282 192 305 226 327L289 368ZM301 424C278 461 242 503 242 548C242 572 252 598 270 615C290 634 312 637 325 637C345 637 368 629 383 614C395 602 406 581 406 554C406 522 394 501 375 481C357 462 323 438 301 424Z",66,-13,548,692],["M489 413C466 504 385 504 371 504C268 504 196 409 196 298C196 210 248 137 335 137C384 137 433 162 461 212C461 164 490 139 532 139C610 139 692 238 692 378C692 557 547 674 377 674C184 674 32 525 32 331C32 131 182 -13 392 -13C429 -13 476 -7 508 0C539 7 579 19 627 44L615 73L578 55C528 31 449 17 393 17C353 17 302 22 254 41C135 88 66 208 66 333C66 508 201 644 377 644C534 644 662 540 662 378C662 265 602 167 533 167C499 167 486 196 486 220C486 239 491 260 536 491H504ZM340 169C285 169 231 213 231 299C231 387 284 472 374 472C466 472 471 381 471 356C471 240 409 169 340 169Z",32,-13,660,687],["M375 0 408 221H526L532 259H414L438 420H556L562 458H444L476 667H436L404 458H240L272 667H232L200 458H82L76 420H194L170 259H52L46 221H164L131 0H171L204 221H368L335 0ZM374 259H210L234 420H398Z",46,0,516,667]];
  const shapes = [
    'M0 50 A50 50 0 1 0 100 50 A50 50 0 1 0 0 50Z',
    'M0 0H100V100H0Z',
    'M0 0H100L50 100Z',
  ];
  const mask = svg.querySelector('clipPath');
  const tokens = slots.map(() => svg.appendChild(document.createElementNS(ns, 'path')));
  const choices = tokens.map(() => -1);
  let frame;
  let finished = false;

  function finish() {
    finished = true;
    cancelAnimationFrame(frame);
    stage.classList.remove('is-intro-playing');
    observer.disconnect();
  }

  function showRandom(path, index) {
    const [x, y, width, height] = slots[index];
    const count = glyphs.length + shapes.length;
    const pick = (choices[index] + 1 + Math.floor(Math.random() * (count - 1))) % count;
    choices[index] = pick;
    const geometry = pick >= glyphs.length;
    const [d, left, bottom, w, h] = geometry
      ? [shapes[pick - glyphs.length], 0, 0, 100, 100] : glyphs[pick];
    const size = Math.min(width * .83 / w, height * .88 / h);
    path.setAttribute('d', d);
    path.setAttribute('fill', geometry ? '#78FF7D' : '#000');
    path.setAttribute('transform', `translate(${x + width / 2} ${y + height / 2}) scale(${size} ${geometry ? size : -size}) translate(${-left - w / 2} ${-bottom - h / 2})`);
  }

  async function play() {
    try { await poster.decode(); } catch { return; }
    if (finished || motion.matches) return;
    const start = performance.now();
    const lastStep = tokens.map(() => -1);
    const settled = new Set();
    const duration = 1780;
    tokens.forEach(showRandom);
    stage.classList.add('is-intro-playing');
    function render(now) {
      const time = now - start;
      if (time >= duration) { finish(); return; }
      tokens.forEach((path, index) => {
        if (settled.has(index)) return;
        if (time >= 800 + index * 75) {
          const [x, y, w, h] = slots[index];
          const clip = document.createElementNS(ns, 'rect');
          for (const [key, value] of Object.entries({ x: x - .1, y: y - .1, width: w + .2, height: h + .2 })) clip.setAttribute(key, value);
          mask.appendChild(clip);
          path.remove();
          settled.add(index);
          return;
        }
        const step = Math.floor((time + (index * 23) % 100) / 130);
        if (step !== lastStep[index]) {
          if (lastStep[index] !== -1) showRandom(path, index);
          lastStep[index] = step;
        }
      });
      frame = requestAnimationFrame(render);
    }
    frame = requestAnimationFrame(render);
  }

  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    void play();
  }, { threshold: .2 });
  observer.observe(stage);
  motion.addEventListener('change', event => { if (event.matches) finish(); });
})();