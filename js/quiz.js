// Quiz : on choisit la question (trouver le nom d'une figure, ou trouver la figure d'un nom), le niveau
// (N1/N2) et les figures (Libres / Blocs / Tout), puis chaque figure du lot
// est posée une seule fois, dans un ordre aléatoire (tirage sans remise). Une figure dont le nom est
// caché, 4 propositions du même type. Bonne réponse : vert, puis la suivante. Mauvaise : rouge, la bonne
// en vert, la figure choisie affichée, puis « Suivante ». À la fin : score, confettis dès 70 %, flammes à 100 %.
import { FIGURES, BLOCK_FRAME_LABELS, figureLabel, frameEl } from "./figures.js";
import { confetti, fire } from "./celebrate.js";

const $ = (sel) => document.querySelector(sel);
const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// N1 = toutes les figures ; N2 = sans celles réservées au niveau N1 (voir js/figures.js).
const LEVELS = ["N1", "N2"];
// Deux sortes de questions : une figure → 4 noms, ou un nom → 4 figures
const KINDS = ["Trouver le nom", "Trouver la figure"];
const MODES = [
  { label: "Libres", type: "random" }, // les lettres
  { label: "Blocs", type: "block" }, // les numéros
  { label: "Tout", type: null },
];

// Les réglages sont mémorisés ; sans stockage, on garde la valeur par défaut.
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

let level = load("vr-quiz-level", LEVELS.length, 0);
let mode = load("vr-quiz-mode", MODES.length, 2);
let kind = load("vr-quiz-kind", KINDS.length, 0);

const NEXT_DELAY = 800; // après une bonne réponse
let queue = []; // figures pas encore posées
let total = 0; // taille du lot
let asked = 0;
let right = 0;
let current = null;
let answered = false;
let timer = null;
let stopFx = null;

const inLevel = () => FIGURES.filter((f) => f.levels.includes(LEVELS[level]));
const pool = () => inLevel().filter((f) => !MODES[mode].type || f.type === MODES[mode].type);

// ---------- Écrans ----------

function show(screen) {
  for (const id of ["setup", "play", "result"]) $(`#quiz-${id}`).hidden = id !== screen;
  clearTimeout(timer);
  stopFx?.();
  stopFx = null;
  if (screen !== "play") $("#score").textContent = "";
  scrollTo(0, 0);
}

// ---------- Réglages ----------

function segmented(el, labels, selected, onSelect) {
  el.replaceChildren(
    ...labels.map((label, i) => {
      const b = document.createElement("button");
      b.textContent = label;
      b.setAttribute("aria-pressed", String(i === selected));
      b.addEventListener("click", () => onSelect(i));
      return b;
    }),
  );
}

function renderSetup() {
  segmented($("#seg-kind"), KINDS, kind, (i) => {
    kind = i;
    save("vr-quiz-kind", kind);
    renderSetup();
  });
  segmented($("#seg-level"), LEVELS, level, (i) => {
    level = i;
    save("vr-quiz-level", level);
    renderSetup();
  });
  segmented($("#seg-mode"), MODES.map((m) => m.label), mode, (i) => {
    mode = i;
    save("vr-quiz-mode", mode);
    renderSetup();
  });
  const n = pool().length;
  $("#quiz-start").textContent = `Commencer · ${n} figures`;
}

function openSetup() {
  renderSetup();
  show("setup");
}

// ---------- Questions ----------

function start() {
  queue = shuffle(pool());
  total = queue.length;
  asked = 0;
  right = 0;
  show("play");
  nextQuestion();
}

function updateScore() {
  $("#score").textContent = `${asked} / ${total} · ${right} ✓`;
}

function nextQuestion() {
  clearTimeout(timer);
  if (!queue.length) return finish();

  // tirage sans remise : chaque figure du lot n'est posée qu'une fois
  const figure = queue.pop();
  const others = shuffle(inLevel().filter((f) => f.type === figure.type && f !== figure)).slice(0, 3);
  const options = shuffle([figure, ...others]);
  current = figure;
  answered = false;
  asked++;
  updateScore();

  const fig = $("#quiz-figure");
  const answers = $("#quiz-answers");
  if (kind === 0) {
    // une figure (3 vignettes pour un bloc : départ, inter, arrivée), sans son nom → 4 noms
    $("#quiz-question").textContent = "Quelle est cette figure ?";
    fig.className = `quiz-figure ${figure.type}`;
    fig.replaceChildren(...steps(figure, ""));
    answers.className = "quiz-answers";
  } else {
    // un nom → 4 figures sans leur nom
    $("#quiz-question").textContent = figure.type === "block" ? "Où est ce bloc ?" : "Où est cette lettre ?";
    fig.className = "quiz-figure quiz-name";
    fig.textContent = figureLabel(figure);
    answers.className = `quiz-answers pics ${figure.type}`;
  }

  answers.replaceChildren(
    ...options.map((f, i) => {
      const b = document.createElement("button");
      b.className = kind === 0 ? "quiz-answer" : "quiz-answer pic";
      b.dataset.id = f.id;
      if (kind === 0) b.textContent = figureLabel(f);
      else {
        const row = document.createElement("div");
        row.className = "visual";
        row.append(...f.frames.map((frame) => frameEl(frame, "")));
        b.append(row);
      }
      b.title = `Touche ${i + 1}`;
      b.addEventListener("click", () => answer(f.id));
      return b;
    }),
  );
  $("#quiz-next").hidden = true;
  $("#quiz-wrong").hidden = true;
}

// Les vignettes d'une figure (pour un bloc : départ, inter, arrivée, avec leur légende).
function steps(f, label) {
  return f.frames.map((frame, k) => {
    const step = document.createElement("figure");
    step.className = "quiz-step";
    step.append(frameEl(frame, label));
    if (f.type === "block") {
      const cap = document.createElement("figcaption");
      cap.textContent = BLOCK_FRAME_LABELS[k];
      step.append(cap);
    }
    return step;
  });
}

// Après une mauvaise réponse : la figure choisie par le joueur, avec son nom, pour la comparer.
function showChosen(chosen) {
  const title = document.createElement("p");
  title.className = "quiz-wrong-title";
  title.append("Vous avez choisi ");
  const name = document.createElement("strong");
  name.textContent = figureLabel(chosen);
  title.append(name);
  const row = document.createElement("div");
  row.className = `quiz-figure ${chosen.type}`;
  row.append(...steps(chosen, figureLabel(chosen)));
  $("#quiz-wrong").replaceChildren(title, row);
  $("#quiz-wrong").hidden = false;
}

function answer(id) {
  if (answered) return;
  answered = true;
  const ok = id === current.id;
  if (ok) right++;
  for (const b of document.querySelectorAll(".quiz-answer")) {
    b.classList.add("locked");
    if (b.dataset.id === current.id) b.classList.add("right");
    else if (b.dataset.id === id) b.classList.add("wrong");
    if (kind === 1) {
      // « trouver la figure » : chaque image révèle son nom
      const name = document.createElement("span");
      name.className = "pic-name";
      name.textContent = b.dataset.id;
      b.append(name);
    }
  }
  updateScore();
  if (ok) {
    timer = setTimeout(nextQuestion, NEXT_DELAY);
  } else {
    if (kind === 0) showChosen(FIGURES.find((f) => f.id === id));
    $("#quiz-next").textContent = queue.length ? "Suivante →" : "Voir le résultat →";
    $("#quiz-next").hidden = false;
    $("#quiz-next").focus();
  }
}

// ---------- Résultat ----------

function finish() {
  const ratio = right / total;
  const percent = Math.round(ratio * 100);
  const perfect = right === total;
  const good = ratio >= 0.7;

  $("#result-emoji").textContent = perfect ? "🔥" : good ? "🎉" : "💪";
  $("#result-title").textContent = perfect ? "Parfait !" : good ? "Bravo !" : "Continuez à vous entraîner";
  $("#result-score").textContent = `${right} / ${total}`;
  $("#result-percent").textContent = `${percent} %`;
  show("result");

  // pas d'animation si le système demande de réduire les mouvements
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    if (perfect) stopFx = fire($("#fx"));
    else if (good) stopFx = confetti($("#fx"));
  }
}

$("#quiz-start").addEventListener("click", start);
$("#quiz-next").addEventListener("click", nextQuestion);
$("#quiz-again").addEventListener("click", start);
$("#quiz-settings").addEventListener("click", openSetup);

document.addEventListener("keydown", (e) => {
  if ($("#quiz-play").hidden) return;
  if (!answered && e.key >= "1" && e.key <= "4") {
    document.querySelectorAll(".quiz-answer")[Number(e.key) - 1]?.click();
  } else if (answered && (e.key === "Enter" || e.key === " ") && !$("#quiz-next").hidden) {
    e.preventDefault();
    nextQuestion();
  }
});

openSetup();
