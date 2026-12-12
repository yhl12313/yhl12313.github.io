(() => {
  const svg = document.querySelector('.futura-va-art');
  if (!svg || !('IntersectionObserver' in window)) return;

  const outline = svg.querySelector('path');
  const slot = svg.parentElement;
  const copy = slot.nextElementSibling;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const duration = 6400;
  // The Light and Extra Bold Figma outlines use matching segments for interpolation.
  const light = 'M104.067 304.525L0 8.53024L20.4722 8.53024L104.067 250.786C104.067 250.786 104.067 250.786 104.067 250.786L104.067 250.786C104.067 250.786 104.067 250.786 104.067 250.786L185.104 8.53024L205.576 8.53024L104.067 304.525Z M413.811 293.01L375.852 199.605L254.724 199.605L216.765 293.01L196.293 293.01L316.141 0.00012207L316.141 0.00012207L434.283 293.01Z M261.548 182.545L369.028 182.545L315.714 47.7688C315.714 47.7688 315.714 47.7688 315.714 47.7688L315.714 47.7688C315.714 47.7688 315.714 47.7688 315.714 47.7688L261.548 182.545Z';
  const extraBold = 'M110.465 293.01L0 8.53024L107.906 8.53024L147.571 142.453C150.983 153.542 153.116 170.176 153.969 180.412L156.528 180.412C156.954 168.896 159.087 154.395 162.499 142.453L201.311 8.53024L309.217 8.53024L199.178 293.01Z M479.736 293.01L470.353 257.609L391.876 257.609L384.199 293.01L275.013 293.01L373.536 8.53024L487.84 8.53024L589.348 293.01Z M411.069 190.222L452.44 190.222L439.218 135.629C436.659 124.54 434.953 113.877 433.673 103.641L429.835 103.641C429.408 115.583 427.702 125.393 425.143 135.629L411.069 190.222Z';

  // Animate the SVG attribute directly so WebKit does not need CSS path interpolation.
  const coordinate = /-?\d+(?:\.\d+)?/g;
  const lightCoordinates = light.match(coordinate).map(Number);
  const boldCoordinates = extraBold.match(coordinate).map(Number);

  function drawWeight(time) {
    const phase = (time % duration) / duration;
    const growth = Math.min(1, Math.max(0, (phase - .11) / .30));
    const release = Math.min(1, Math.max(0, (phase - .55) / .32));
    const weight = growth * growth * (1 - release * (2 - release));
    let index = 0;
    outline.setAttribute('d', light.replace(coordinate, () => {
      const i = index++;
      return (lightCoordinates[i] + (boldCoordinates[i] - lightCoordinates[i]) * weight).toFixed(3);
    }));
  }

  function movementFrames() {
    const slotBounds = slot.getBoundingClientRect();
    const copyBounds = copy.getBoundingClientRect();
    const height = parseFloat(getComputedStyle(svg).height);
    const artTop = slotBounds.top + slot.clientTop + parseFloat(getComputedStyle(slot).paddingTop);
    // Measure from the last visible point of the Extra Bold outline, not the SVG box.
    const boldInkBottom = height * (293.01 / 305);
    // When the copy sits beside the Extra Bold ink (desktop), land so the ink bottom lines up with the
    // bottom of the copy's last text line. Otherwise (copy below the art) keep 32px clear above the copy.
    const boldInkRight = slotBounds.left + slot.clientLeft + parseFloat(getComputedStyle(slot).paddingLeft)
      + parseFloat(getComputedStyle(svg).marginLeft) + parseFloat(getComputedStyle(svg).width) * (589.348 / 435);
    const last = copy.lastElementChild || copy;
    const lastStyle = getComputedStyle(last);
    const halfLeading = Math.max(0, ((parseFloat(lastStyle.lineHeight) || 0) - parseFloat(lastStyle.fontSize)) / 2);
    const besideCopy = copyBounds.left >= boldInkRight + 24;
    const landingY = besideCopy
      ? copyBounds.bottom - halfLeading - artTop - boldInkBottom
      : copyBounds.top - artTop - boldInkBottom - 32;

    return [
      [0, 0, 'ease-in-out'],
      [.29, -height * .02, 'cubic-bezier(.55,.05,.86,.43)'],
      [.416, landingY, 'ease-out'],
      [.45, landingY - height * .025, 'ease-in-out'],
      [.49, landingY],
      [.55, landingY, 'cubic-bezier(.24,.65,.38,1)'],
      [.81, -height * .067, 'ease-in-out'],
      [.9, -height * .042, 'ease-in-out'],
      [1, 0],
    ].map(([offset, y, easing]) => ({ offset, transform: `translateY(${y}px)`, easing }));
  }

  const timing = { duration, iterations: Infinity };
  const visible = new Set();
  let movement;
  let frame;

  function render() {
    drawWeight(Number(movement.currentTime) || 0);
    frame = requestAnimationFrame(render);
  }

  function sync() {
    cancelAnimationFrame(frame);
    if (reducedMotion.matches) {
      movement?.cancel();
      movement = undefined;
      outline.setAttribute('d', light);
      return;
    }
    if (!visible.size || document.hidden) {
      movement?.pause();
      return;
    }
    if (!movement) movement = svg.animate(movementFrames(), timing);
    else movement.play();
    render();
  }

  // Either layout position may be visible, regardless of where the artwork is moving.
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) visible.add(target);
      else visible.delete(target);
    }
    sync();
  });
  observer.observe(slot);
  observer.observe(copy);
  if ('ResizeObserver' in window) {
    const resize = new ResizeObserver(() => movement?.effect.setKeyframes(movementFrames()));
    resize.observe(slot);
    resize.observe(copy);
  }
  reducedMotion.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
})();
