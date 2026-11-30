// Quiz sans fin : une figure dont le nom est caché, 4 propositions du même type (lettres ou blocs).
// Bonne réponse : en vert, puis figure suivante. Mauvaise : en rouge, la bonne en vert, puis « Suivante ».
import { FIGURES, BLOCK_FRAME_LABELS, figureLabel, frameEl } from "./figures.js";

const $ = (sel) => document.querySelector(sel);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// Le bouton en haut fait défiler : Libres (lettres) → Blocs (numéros) → Tout
const MODES = [
  { label: "Libres", type: "random" },
  { label: "Blocs", type: "block" },
  { label: "Tout", type: null },
];
// Niveau : N1 = toutes les figures ; N2 = sans celles réservées au niveau N1 (voir js/figures.js).
const LEVELS = ["N1", "N2"];

// Les deux choix sont mémorisés ; sans stockage, on garde la valeur par défaut.
const load = (key, count, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    const n = raw === null ? NaN : Number(raw);
    return Number.isInteger(n) && n >= 0 && n < count ? n : fallback;
  } catch {
    return fallback;
  }
};
const save = (key, value) => {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // le choix ne dure alors que le temps de la page
  }
};
let mode = load("vr-quiz-mode", MODES.length, 2);
let level = load("vr-quiz-level", LEVELS.length, 0);

const NEXT_DELAY = 800; // après une bonne réponse
let current = null;
let answered = false;
let timer = null;
let right = 0;
let total = 0;

function nextQuestion() {
  clearTimeout(timer);
  const { type } = MODES[mode];
  const inLevel = FIGURES.filter((f) => f.levels.includes(LEVELS[level]));
  const figure = pick(inLevel.filter((f) => f !== current && (!type || f.type === type)));
  const others = shuffle(inLevel.filter((f) => f.type === figure.type && f !== figure)).slice(0, 3);
  const options = shuffle([figure, ...others]);
  current = figure;
  answered = false;

  // la vignette (3 pour un bloc : départ, inter, arrivée), sans le nom de la figure
  const isBlock = figure.type === "block";
  const fig = $("#quiz-figure");
  fig.className = `quiz-figure ${figure.type}`;
  fig.replaceChildren(
    ...figure.frames.map((frame, k) => {
      const step = document.createElement("figure");
      step.className = "quiz-step";
      step.append(frameEl(frame, ""));
      if (isBlock) {
        const cap = document.createElement("figcaption");
        cap.textContent = BLOCK_FRAME_LABELS[k];
        step.append(cap);
      }
      return step;
    }),
  );

  $("#quiz-answers").replaceChildren(
    ...options.map((f, i) => {
      const b = document.createElement("button");
      b.className = "quiz-answer";
      b.dataset.id = f.id;
      b.textContent = figureLabel(f);
      b.title = `Touche ${i + 1}`;
      b.addEventListener("click", () => answer(f.id));
      return b;
    }),
  );
  $("#quiz-next").hidden = true;
  $("#quiz-wrong").hidden = true;
}

// Après une mauvaise réponse : la figure choisie par le joueur, avec son nom, pour la comparer.
function showChosen(chosen) {
  const steps = chosen.frames.map((frame, k) => {
    const step = document.createElement("figure");
    step.className = "quiz-step";
    step.append(frameEl(frame, figureLabel(chosen)));
    if (chosen.type === "block") {
      const cap = document.createElement("figcaption");
      cap.textContent = BLOCK_FRAME_LABELS[k];
      step.append(cap);
    }
    return step;
  });
  const title = document.createElement("p");
  title.className = "quiz-wrong-title";
  title.append("Vous avez choisi ");
  const name = document.createElement("strong");
  name.textContent = figureLabel(chosen);
  title.append(name);
  const row = document.createElement("div");
  row.className = `quiz-figure ${chosen.type}`;
  row.append(...steps);
  $("#quiz-wrong").replaceChildren(title, row);
  $("#quiz-wrong").hidden = false;
}

function answer(id) {
  if (answered) return;
  answered = true;
  total++;
  const ok = id === current.id;
  if (ok) right++;
  for (const b of document.querySelectorAll(".quiz-answer")) {
    b.classList.add("locked");
    if (b.dataset.id === current.id) b.classList.add("right");
    else if (b.dataset.id === id) b.classList.add("wrong");
  }
  $("#score").textContent = `${right} / ${total}`;
  if (ok) {
    timer = setTimeout(nextQuestion, NEXT_DELAY);
  } else {
    showChosen(FIGURES.find((f) => f.id === id));
    $("#quiz-next").hidden = false;
    $("#quiz-next").focus();
  }
}

$("#quiz-next").addEventListener("click", nextQuestion);

function showToggles() {
  $("#quiz-mode").textContent = MODES[mode].label;
  $("#quiz-level").textContent = LEVELS[level];
}

$("#quiz-mode").addEventListener("click", () => {
  mode = (mode + 1) % MODES.length;
  save("vr-quiz-mode", mode);
  showToggles();
  nextQuestion();
});

$("#quiz-level").addEventListener("click", () => {
  level = (level + 1) % LEVELS.length;
  save("vr-quiz-level", level);
  showToggles();
  nextQuestion();
});

document.addEventListener("keydown", (e) => {
  if (!answered && e.key >= "1" && e.key <= "4") {
    document.querySelectorAll(".quiz-answer")[Number(e.key) - 1]?.click();
  } else if (answered && (e.key === "Enter" || e.key === " ") && !$("#quiz-next").hidden) {
    e.preventDefault();
    nextQuestion();
  }
});

showToggles();
nextQuestion();
