const sourceLines = [...document.querySelectorAll('.bb-source-line')];

function fitSourceLines() {
  const ratios = sourceLines.map(line => {
    const width = line.firstElementChild.offsetWidth;
    const bounds = line.getBoundingClientRect();
    const slide = line.closest('[data-persona]');
    const slideOffset = slide ? slide.getBoundingClientRect().left - slide.closest('.bb-persona-viewport').getBoundingClientRect().left : 0;
    const viewport = document.documentElement.clientWidth;
    const available = Math.min(line.clientWidth, viewport - (bounds.left - slideOffset) - 20);
    return width ? Math.max(0, Math.min(1, available / width)) : 1;
  });

  sourceLines.forEach((line, index) => {
    line.style.setProperty('--line-fit', ratios[index]);
  });
}

const lineObserver = new ResizeObserver(fitSourceLines);
sourceLines.forEach(line => lineObserver.observe(line));
window.addEventListener('resize', fitSourceLines);
document.fonts.ready.then(fitSourceLines);

