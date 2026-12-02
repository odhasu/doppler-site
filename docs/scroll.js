const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const header = document.querySelector(".site-header");
function updateHeader() {
  header.classList.toggle("is-scrolled", window.scrollY > 24);
}
window.addEventListener("scroll", updateHeader, { passive: true });
updateHeader();

const viewport = document.querySelector(".feature-viewport");
const slides = Array.from(viewport.querySelectorAll(".feature-slide"));
const previous = document.querySelector('[data-carousel-step="-1"]');
const next = document.querySelector('[data-carousel-step="1"]');

function scrollLimit() {
  return viewport.scrollWidth - viewport.clientWidth;
}

function slideStops() {
  const end = scrollLimit();
  return [
    ...new Set([
      ...slides.map((slide) =>
        Math.min(end, slide.offsetLeft - slides[0].offsetLeft),
      ),
      end,
    ]),
  ];
}

function updateButtons() {
  previous.setAttribute("aria-disabled", String(viewport.scrollLeft <= 1));
  next.setAttribute(
    "aria-disabled",
    String(viewport.scrollLeft >= scrollLimit() - 1),
  );
}

function scrollToSlide(left) {
  viewport.scrollTo({
    left,
    behavior: reducedMotion.matches ? "instant" : "smooth",
  });
}

function step(direction) {
  const current = viewport.scrollLeft;
  const stops = slideStops();
  const target =
    direction > 0
      ? stops.find((stop) => stop > current + 1)
      : stops.findLast((stop) => stop < current - 1);
  if (target !== undefined) scrollToSlide(target);
}

previous.parentElement.hidden = false;
previous.addEventListener("click", () => step(-1));
next.addEventListener("click", () => step(1));
viewport.addEventListener("keydown", (event) => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  step(event.key === "ArrowRight" ? 1 : -1);
});
viewport.addEventListener("scroll", updateButtons, { passive: true });
new ResizeObserver(updateButtons).observe(viewport);
updateButtons();

// Touch and trackpad gestures use the native scroller. Add mouse dragging.
let drag;
viewport.addEventListener("pointerdown", (event) => {
  if (
    event.pointerType !== "mouse" ||
    event.button !== 0 ||
    event.target.closest("a, button, [data-liquidity-curve]")
  )
    return;
  drag = {
    id: event.pointerId,
    startX: event.clientX,
    startScroll: viewport.scrollLeft,
  };
});

viewport.addEventListener("pointermove", (event) => {
  if (drag?.id !== event.pointerId) return;
  if (!(event.buttons & 1)) {
    endDrag(event);
    return;
  }
  const difference = drag.startX - event.clientX;
  if (!viewport.hasPointerCapture(drag.id)) {
    if (Math.abs(difference) < 6) return;
    viewport.setPointerCapture(drag.id);
    viewport.classList.add("is-dragging");
  }
  event.preventDefault();
  viewport.scrollLeft = drag.startScroll + difference;
});

function endDrag(event) {
  if (drag?.id !== event.pointerId) return;
  drag = undefined;
  if (!viewport.classList.contains("is-dragging")) return;
  const offset = viewport.scrollLeft;
  const target = slideStops().reduce((nearest, stop) =>
    Math.abs(stop - offset) < Math.abs(nearest - offset) ? stop : nearest,
  );
  viewport.classList.remove("is-dragging");
  scrollToSlide(target);
}

for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) {
  viewport.addEventListener(event, endDrag);
}

const chart = document.querySelector("[data-liquidity-curve]");
const curve = chart.querySelector("[data-curve-line]");
const marker = chart.querySelector("[data-curve-marker]");
const guide = marker.querySelector("line");
const circles = marker.querySelectorAll("circle");
const label = marker.querySelector("[data-curve-label]");
const value = label.querySelector("text");
const priceReadout = document.querySelector("[data-curve-price]");
const changeReadout = document.querySelector("[data-curve-change]");
const curveLength = curve.getTotalLength();
const firstPoint = curve.getPointAtLength(0);
const lastPoint = curve.getPointAtLength(curveLength);

function placeMarker(fraction) {
  const point = curve.getPointAtLength(fraction * curveLength);
  const progress = (point.x - firstPoint.x) / (lastPoint.x - firstPoint.x);
  const price = (0.02 + 0.87 * progress).toFixed(2);
  guide.setAttribute("x1", point.x);
  guide.setAttribute("x2", point.x);
  for (const circle of circles) {
    circle.setAttribute("cx", point.x);
    circle.setAttribute("cy", point.y);
  }
  const labelY = point.y < 32 ? point.y + 13 : point.y - 30;
  label.setAttribute("transform", `translate(${point.x}, ${labelY})`);
  value.textContent = `$${price}`;
  priceReadout.textContent = value.textContent;
  changeReadout.textContent = `(+${(0.47 + 25.14 * progress).toFixed(2)}%)`;
  marker.setAttribute("visibility", "visible");
}

let chartFrame;
let chartVisible = false;
let chartHovered = false;

function animateChart(time) {
  if (!chartVisible || chartHovered || reducedMotion.matches) return;
  const progress = (1 - Math.cos(time / 1800)) / 2;
  placeMarker(0.08 + 0.84 * progress);
  chartFrame = requestAnimationFrame(animateChart);
}

function resumeChart() {
  cancelAnimationFrame(chartFrame);
  if (chartVisible && !chartHovered && !reducedMotion.matches) {
    chartFrame = requestAnimationFrame(animateChart);
  }
}

chart.addEventListener("pointermove", (event) => {
  const matrix = chart.getScreenCTM();
  if (!matrix) return;
  chartHovered = true;
  cancelAnimationFrame(chartFrame);
  const x = new DOMPoint(event.clientX, event.clientY).matrixTransform(
    matrix.inverse(),
  ).x;
  let low = 0;
  let high = 1;
  for (let i = 0; i < 12; i++) {
    const midpoint = (low + high) / 2;
    if (curve.getPointAtLength(midpoint * curveLength).x < x) low = midpoint;
    else high = midpoint;
  }
  placeMarker((low + high) / 2);
});

chart.addEventListener("pointerleave", () => {
  chartHovered = false;
  resumeChart();
});

new IntersectionObserver(
  ([entry]) => {
    chartVisible = entry.isIntersecting;
    resumeChart();
  },
  { threshold: 0.3 },
).observe(chart);
reducedMotion.addEventListener("change", resumeChart);
placeMarker(0.5);
