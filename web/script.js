const LINES = [
  "Viste con intención",
  "Equilibra el outfit",
  "Conoce tu color",
  "Arma tu semana",
];

const lineEl = document.getElementById("rotating-line");
const yearEl = document.getElementById("year");
const downloadButtons = [
  document.getElementById("download-apk"),
  document.getElementById("download-apk-bottom"),
];

if (yearEl) {
  yearEl.textContent = String(new Date().getFullYear());
}

let lineIndex = 0;

function showLine(index) {
  if (!lineEl) return;
  lineEl.classList.remove("is-in");
  window.setTimeout(() => {
    lineEl.textContent = LINES[index];
    lineEl.classList.add("is-in");
  }, 220);
}

if (lineEl) {
  lineEl.classList.add("is-in");
  window.setInterval(() => {
    lineIndex = (lineIndex + 1) % LINES.length;
    showLine(lineIndex);
  }, 3200);
}

function onDownloadClick(event) {
  event.preventDefault();
  const button = event.currentTarget;
  if (!(button instanceof HTMLElement)) return;
  const previous = button.textContent;
  button.classList.add("is-soon");
  button.textContent = "PRÓXIMAMENTE";
  window.setTimeout(() => {
    button.textContent = previous || "DESCARGAR APK";
    button.classList.remove("is-soon");
  }, 1600);
}

downloadButtons.forEach((button) => {
  if (button) button.addEventListener("click", onDownloadClick);
});

const motionOk = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const revealNodes = [
  ...document.querySelectorAll(".reveal, .feature-media, .phones, .browser, .mosaic"),
];

function revealNow(node) {
  node.classList.add("is-in");
}

function isAlmostVisible(node) {
  const rect = node.getBoundingClientRect();
  return rect.top < window.innerHeight * 0.94 && rect.bottom > 40;
}

function revealVisible() {
  revealNodes.forEach((node) => {
    if (node.classList.contains("is-in")) return;
    if (isAlmostVisible(node)) revealNow(node);
  });
}

if (motionOk) {
  revealVisible();
  window.addEventListener("scroll", revealVisible, { passive: true });
  window.addEventListener("resize", revealVisible, { passive: true });
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          revealNow(entry.target);
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.05, rootMargin: "0px 0px -2% 0px" },
    );
    revealNodes.forEach((node) => {
      if (!node.classList.contains("is-in")) observer.observe(node);
    });
  }
} else {
  revealNodes.forEach(revealNow);
}

const heroBrand = document.querySelector(".hero-brand");
if (motionOk && heroBrand) {
  window.addEventListener(
    "pointermove",
    (event) => {
      const rect = heroBrand.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      heroBrand.style.setProperty("--tilt-x", `${(y * -6).toFixed(2)}deg`);
      heroBrand.style.setProperty("--tilt-y", `${(x * 6).toFixed(2)}deg`);
    },
    { passive: true },
  );
}
