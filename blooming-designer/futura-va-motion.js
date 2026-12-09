(() => {
  const svg = document.querySelector('.futura-va-art');
  if (!svg || !('IntersectionObserver' in window) || !CSS.supports('d', 'path("M0 0L1 1")')) return;

  const outline = svg.querySelector('path');
  const slot = svg.parentElement;
  const copy = slot.nextElementSibling;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const duration = 6400;
  // The Light and Extra Bold Figma outlines use matching segments for interpolation.
  const light = 'M104.067 304.525L0 8.53024L20.4722 8.53024L104.067 250.786C104.067 250.786 104.067 250.786 104.067 250.786L104.067 250.786C104.067 250.786 104.067 250.786 104.067 250.786L185.104 8.53024L205.576 8.53024L104.067 304.525Z M413.811 293.01L375.852 199.605L254.724 199.605L216.765 293.01L196.293 293.01L316.141 0.00012207L316.141 0.00012207L434.283 293.01Z M261.548 182.545L369.028 182.545L315.714 47.7688C315.714 47.7688 315.714 47.7688 315.714 47.7688L315.714 47.7688C315.714 47.7688 315.714 47.7688 315.714 47.7688L261.548 182.545Z';
  const extraBold = 'M110.465 293.01L0 8.53024L107.906 8.53024L147.571 142.453C150.983 153.542 153.116 170.176 153.969 180.412L156.528 180.412C156.954 168.896 159.087 154.395 162.499 142.453L201.311 8.53024L309.217 8.53024L199.178 293.01Z M479.736 293.01L470.353 257.609L391.876 257.609L384.199 293.01L275.013 293.01L373.536 8.53024L487.84 8.53024L589.348 293.01Z M411.069 190.222L452.44 190.222L439.218 135.629C436.659 124.54 434.953 113.877 433.673 103.641L429.835 103.641C429.408 115.583 427.702 125.393 425.143 135.629L411.069 190.222Z';

  const weightFrames = [
    [0, light], [.11, light, 'ease-in'], [.41, extraBold],
    [.55, extraBold, 'cubic-bezier(.16,.65,.26,1)'], [.87, light], [1, light],
  ].map(([offset, path, easing]) => ({ offset, d: `path("${path}")`, easing }));

  function movementFrames() {
    const slotStyle = getComputedStyle(slot);
    const svgStyle = getComputedStyle(svg);
    const slotBounds = slot.getBoundingClientRect();
    const copyBounds = copy.getBoundingClientRect();
    const width = parseFloat(svgStyle.width);
    const height = parseFloat(svgStyle.height);
    const left = slot.clientWidth * (156.72168 / 1599);
    const x = left - parseFloat(svgStyle.marginLeft);
    const paddingTop = parseFloat(slotStyle.paddingTop);
    const stageHeight = slot.clientHeight - parseFloat(slotStyle.paddingBottom);
    const besideCopy = copyBounds.left > slotBounds.left + slot.clientWidth * .3;
    const availableWidth = copyBounds.left - slotBounds.left - left - slot.clientWidth * .035;
    const scale = besideCopy ? Math.min(1, availableWidth / (width * 589.348 / 435)) : 1;
    // The reference aligns the bottom of the bold VA with the bottom of the text.
    const y = besideCopy
      ? copyBounds.bottom - slotBounds.top - paddingTop - height * scale * (293.01 / 305)
      : stageHeight * (132.76074 / 638) - paddingTop - height * (8.53024 / 305);

    return [
      [0, 0, 0, 1, 'ease-in-out'],
      [.29, x * .88, -height * .02, scale, 'cubic-bezier(.55,.05,.86,.43)'],
      [.416, x, y, scale, 'ease-out'],
      [.45, x, y - height * .025, scale, 'ease-in-out'],
      [.49, x, y, scale],
      [.55, x, y, scale, 'cubic-bezier(.24,.65,.38,1)'],
      [.81, x * .16, -height * .067, 1, 'ease-in-out'],
      [.9, 0, -height * .042, 1, 'ease-in-out'],
      [1, 0, 0, 1],
    ].map(([offset, dx, dy, size, easing]) => ({
      offset, transform: `translate(${dx}px, ${dy}px) scale(${size})`, easing,
    }));
  }

  const timing = { duration, iterations: Infinity };
  const visible = new Set();
  let animations = [];

  function sync() {
    if (reducedMotion.matches) {
      animations.forEach(animation => animation.cancel());
      animations = [];
      return;
    }
    if (!visible.size || document.hidden) {
      animations.forEach(animation => animation.pause());
      return;
    }
    if (!animations.length) {
      animations = [outline.animate(weightFrames, timing), svg.animate(movementFrames(), timing)];
    } else {
      animations.forEach(animation => animation.play());
    }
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
    const resize = new ResizeObserver(() => animations[1]?.effect.setKeyframes(movementFrames()));
    resize.observe(slot);
    resize.observe(copy);
  }
  reducedMotion.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
})();
