(() => {
  const svg = document.querySelector('.futura-va-art');
  if (!svg || !('IntersectionObserver' in window) || !CSS.supports('d', 'path("M0 0L1 1")')) return;

  const outline = svg.querySelector('path');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const duration = 6400;
  // The Light and Extra Bold Figma outlines use matching segments for interpolation.
  const light = 'M104.067 304.525L0 8.53024L20.4722 8.53024L104.067 250.786C104.067 250.786 104.067 250.786 104.067 250.786L104.067 250.786C104.067 250.786 104.067 250.786 104.067 250.786L185.104 8.53024L205.576 8.53024L104.067 304.525Z M413.811 293.01L375.852 199.605L254.724 199.605L216.765 293.01L196.293 293.01L316.141 0.00012207L316.141 0.00012207L434.283 293.01Z M261.548 182.545L369.028 182.545L315.714 47.7688C315.714 47.7688 315.714 47.7688 315.714 47.7688L315.714 47.7688C315.714 47.7688 315.714 47.7688 315.714 47.7688L261.548 182.545Z';
  const extraBold = 'M110.465 293.01L0 8.53024L107.906 8.53024L147.571 142.453C150.983 153.542 153.116 170.176 153.969 180.412L156.528 180.412C156.954 168.896 159.087 154.395 162.499 142.453L201.311 8.53024L309.217 8.53024L199.178 293.01Z M479.736 293.01L470.353 257.609L391.876 257.609L384.199 293.01L275.013 293.01L373.536 8.53024L487.84 8.53024L589.348 293.01Z M411.069 190.222L452.44 190.222L439.218 135.629C436.659 124.54 434.953 113.877 433.673 103.641L429.835 103.641C429.408 115.583 427.702 125.393 425.143 135.629L411.069 190.222Z';

  const weightFrames = [
    [0, light], [.11, light, 'ease-in'], [.41, extraBold],
    [.55, extraBold, 'cubic-bezier(.16,.65,.26,1)'], [.87, light], [1, light],
  ].map(([offset, path, easing]) => ({ offset, d: `path("${path}")`, easing }));

  const movementFrames = [
    [0, 0, 'ease-in-out'], [.15, -2, 'ease-in'], [.416, 13.5, 'ease-out'],
    [.455, 10.4, 'ease-in-out'], [.49, 12], [.55, 12, 'cubic-bezier(.24,.65,.38,1)'],
    [.81, -6.7, 'ease-in-out'], [.9, -4.2, 'ease-in-out'], [1, 0],
  ].map(([offset, y, easing]) => ({ offset, transform: `translateY(${y}%)`, easing }));

  const timing = { duration, iterations: Infinity };
  let visible = false;
  let animations = [];

  function sync() {
    if (reducedMotion.matches) {
      animations.forEach(animation => animation.cancel());
      animations = [];
      return;
    }
    if (!visible || document.hidden) {
      animations.forEach(animation => animation.pause());
      return;
    }
    if (!animations.length) {
      animations = [outline.animate(weightFrames, timing), svg.animate(movementFrames, timing)];
    } else {
      animations.forEach(animation => animation.play());
    }
  }

  // Observe the stationary slot so the moving type cannot toggle its own playback.
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  observer.observe(svg.parentElement);
  reducedMotion.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
})();
