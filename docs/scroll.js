const section = document.querySelector('.features');
const panel = section.querySelector('.feature-panel');
const viewport = section.querySelector('.feature-viewport');
const cards = [...section.querySelectorAll('.feature-card')];
const controls = section.querySelector('.feature-controls');
const previous = controls.querySelector('.previous');
const next = controls.querySelector('.next');
const header = document.querySelector('.site-header');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

let distance = 0;
let start = 0;
let stops = [];
let pinned = false;
let scrollFrame = 0;
let measureFrame = 0;

function updateControls() {
  const offset = viewport.scrollLeft;
  section.style.setProperty('--feature-progress', distance ? offset / distance : 0);
  previous.setAttribute('aria-disabled', String(offset <= 1));
  next.setAttribute('aria-disabled', String(offset >= distance - 1));
}

function render() {
  scrollFrame = 0;
  if (pinned) {
    viewport.scrollLeft = Math.min(distance, Math.max(0, window.scrollY - start));
  }
  updateControls();
}

function measure() {
  measureFrame = 0;
  const top = header.offsetHeight;
  const wasPinned = pinned;
  distance = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
  const cardStops = cards.map(card => Math.min(distance, card.offsetLeft - cards[0].offsetLeft));
  stops = [...new Set([...cardStops, distance])];
  pinned = distance > 1 && !reducedMotion.matches && top + panel.offsetHeight + 8 <= window.innerHeight;
  section.classList.toggle('is-pinned', pinned);
  controls.hidden = distance <= 1;

  if (pinned) {
    // Give the last card a short pause before the sticky panel releases.
    const hold = 72;
    section.style.setProperty('--feature-pin-top', `${top}px`);
    section.style.setProperty('--feature-section-height', `${panel.offsetHeight + distance + hold + section.clientTop}px`);
    start = section.getBoundingClientRect().top + window.scrollY + section.clientTop - top;
  } else if (wasPinned) {
    section.style.removeProperty('--feature-section-height');
    section.style.removeProperty('--feature-pin-top');
  }
  render();
}

function scheduleMeasure() {
  if (!measureFrame) measureFrame = requestAnimationFrame(measure);
}

function step(direction) {
  const offset = viewport.scrollLeft;
  const position = direction > 0
    ? stops.find(stop => stop > offset + 1)
    : stops.findLast(stop => stop < offset - 1);
  if (position === undefined) return;

  if (pinned) {
    window.scrollTo({ top: start + position, behavior: 'smooth' });
  } else {
    viewport.scrollTo({ left: position, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  }
}

previous.addEventListener('click', () => step(-1));
next.addEventListener('click', () => step(1));
viewport.addEventListener('keydown', event => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  step(event.key === 'ArrowRight' ? 1 : -1);
});
viewport.addEventListener('scroll', updateControls, { passive: true });

// Native vertical scroll controls the sticky row. The page releases it at the
// end of the section, and scrolling upward reverses the same sequence.
window.addEventListener('scroll', () => {
  if (pinned && !scrollFrame) scrollFrame = requestAnimationFrame(render);
}, { passive: true });
window.addEventListener('resize', scheduleMeasure, { passive: true });
window.addEventListener('pageshow', scheduleMeasure);
reducedMotion.addEventListener('change', scheduleMeasure);

const resizeObserver = new ResizeObserver(scheduleMeasure);
resizeObserver.observe(header);
resizeObserver.observe(panel);
resizeObserver.observe(viewport);
measure();
