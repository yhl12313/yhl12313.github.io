const viewport = document.querySelector('.bb-persona-viewport');
const track = viewport.querySelector('.bb-persona-track');
const controls = viewport.querySelector('.bb-persona-controls');
const buttons = [...controls.querySelectorAll('button')];
const slides = [...track.children];

function showPersona(name) {
  if (track.dataset.view === name) return;
  if (track.dataset.view) track.setAttribute('data-animate', '');
  track.dataset.view = name;
  for (const slide of slides) slide.inert = slide.dataset.persona !== name;
  for (const button of buttons) button.setAttribute('aria-pressed', String(button.value === name));
}

for (const button of buttons) button.addEventListener('click', () => showPersona(button.value));
showPersona('kim');
controls.hidden = false;
