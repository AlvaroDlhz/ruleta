"use strict";

const STORAGE_KEY = "ruleta:v1";
const DEFAULT_OPTIONS = ["Pizza", "Sushi", "Arepas", "Hamburguesa", "Ensalada", "Tacos"];
const COLORS = ["#e4572e", "#f3a712", "#29a19c", "#3c6e71", "#a8c686", "#8e5572", "#4f6d7a", "#d1495b"];
const SPIN_MS = 5000;

const canvas = document.getElementById("wheel");
const ctx = canvas.getContext("2d");
const spinBtn = document.getElementById("spin");
const optionsEl = document.getElementById("options");
const countEl = document.getElementById("count");
const resultEl = document.getElementById("result");
const historyEl = document.getElementById("history");
const removeWinnerEl = document.getElementById("remove-winner");
const dialog = document.getElementById("winner-dialog");
const winnerText = document.getElementById("winner-text");

let rotation = 0; // radianes
let spinning = false;

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.options)) return saved;
  } catch { /* sin almacenamiento disponible */ }
  return { options: DEFAULT_OPTIONS, removeWinner: false };
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      options: getOptions(),
      removeWinner: removeWinnerEl.checked,
    }));
  } catch { /* ignorar */ }
}

function getOptions() {
  return optionsEl.value.split("\n").map((s) => s.trim()).filter(Boolean);
}

function setOptions(list) {
  optionsEl.value = list.join("\n");
  update();
}

function resizeCanvas() {
  const size = canvas.getBoundingClientRect().width;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(size * dpr);
  canvas.height = Math.round(size * dpr);
  draw();
}

function draw() {
  const options = getOptions();
  const w = canvas.width;
  const r = w / 2;
  ctx.clearRect(0, 0, w, w);

  if (options.length === 0) {
    ctx.fillStyle = getComputedStyle(document.body).getPropertyValue("--border");
    ctx.beginPath();
    ctx.arc(r, r, r, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  const slice = (Math.PI * 2) / options.length;
  const fontSize = Math.max(11, Math.min(w / 26, (w / options.length) * 0.9));

  options.forEach((label, i) => {
    // El segmento 0 empieza arriba (-90°) y avanza en sentido horario.
    const start = rotation + i * slice - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(r, r);
    ctx.arc(r, r, r, start, start + slice);
    ctx.closePath();
    // Evita que el primero y el último compartan color
    let color = COLORS[i % COLORS.length];
    if (i === options.length - 1 && i % COLORS.length === 0 && i > 0) color = COLORS[1];
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.6)";
    ctx.lineWidth = Math.max(1, w / 300);
    ctx.stroke();

    ctx.save();
    ctx.translate(r, r);
    ctx.rotate(start + slice / 2);
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff";
    ctx.font = `600 ${fontSize}px system-ui, sans-serif`;
    ctx.shadowColor = "rgba(0,0,0,0.35)";
    ctx.shadowBlur = 4;
    ctx.fillText(truncate(label, w * 0.32), r * 0.9, 0);
    ctx.restore();
  });
}

function truncate(text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + "…").width > maxWidth) t = t.slice(0, -1);
  return t + "…";
}

function update() {
  const n = getOptions().length;
  countEl.textContent = `(${n})`;
  spinBtn.disabled = n < 2 || spinning;
  draw();
  save();
}

function easeOut(t) {
  return 1 - Math.pow(1 - t, 4);
}

function spin() {
  const options = getOptions();
  if (spinning || options.length < 2) return;

  spinning = true;
  spinBtn.disabled = true;
  optionsEl.disabled = true;
  resultEl.textContent = "";

  const slice = (Math.PI * 2) / options.length;
  const winnerIndex = crypto.getRandomValues(new Uint32Array(1))[0] % options.length;
  // Punto aleatorio dentro del segmento, sin tocar los bordes
  const offset = slice * (0.15 + Math.random() * 0.7);
  // Rotación final para que ese punto quede bajo el puntero (arriba)
  const target = -(winnerIndex * slice + offset);
  const current = ((rotation % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  let delta = ((target - current) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  delta += Math.PI * 2 * (5 + Math.floor(Math.random() * 3)); // vueltas extra

  const startRotation = rotation;
  const startTime = performance.now();

  function frame(now) {
    const t = Math.min(1, (now - startTime) / SPIN_MS);
    rotation = startRotation + delta * easeOut(t);
    draw();
    if (t < 1) {
      requestAnimationFrame(frame);
    } else {
      finish(options[winnerIndex], winnerIndex);
    }
  }
  requestAnimationFrame(frame);
}

function finish(winner, index) {
  spinning = false;
  optionsEl.disabled = false;
  resultEl.textContent = `🎉 ${winner}`;

  const li = document.createElement("li");
  li.textContent = winner;
  historyEl.prepend(li);

  winnerText.textContent = winner;
  dialog.showModal();

  if (removeWinnerEl.checked) {
    const list = getOptions();
    list.splice(index, 1);
    setOptions(list);
  } else {
    update();
  }
}

function shuffle() {
  const list = getOptions();
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  setOptions(list);
}

// Eventos
spinBtn.addEventListener("click", spin);
optionsEl.addEventListener("input", update);
removeWinnerEl.addEventListener("change", save);
document.getElementById("shuffle").addEventListener("click", shuffle);
document.getElementById("reset").addEventListener("click", () => setOptions(DEFAULT_OPTIONS));
document.getElementById("clear").addEventListener("click", () => setOptions([]));
document.addEventListener("keydown", (e) => {
  if (e.code === "Space" && document.activeElement !== optionsEl && !dialog.open) {
    e.preventDefault();
    spin();
  }
});
window.addEventListener("resize", resizeCanvas);

// Inicio
const state = load();
optionsEl.value = state.options.join("\n");
removeWinnerEl.checked = !!state.removeWinner;
update();
resizeCanvas();
