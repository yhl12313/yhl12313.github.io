const sourceLines = [...document.querySelectorAll('.bb-source-line')];

function fitSourceLines() {
  const ratios = sourceLines.map(line => {
    const width = line.firstElementChild.offsetWidth;
    return width ? Math.min(1, line.clientWidth / width) : 1;
  });

  sourceLines.forEach((line, index) => {
    line.style.setProperty('--line-fit', ratios[index]);
  });
}

const lineObserver = new ResizeObserver(fitSourceLines);
sourceLines.forEach(line => lineObserver.observe(line));
document.fonts.ready.then(fitSourceLines);
