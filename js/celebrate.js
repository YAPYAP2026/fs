// Effets de fin de quiz, dessinés sur un canvas plein écran (sans bibliothèque, donc aussi hors ligne) :
// confettis qui tombent, ou flammes qui montent du bas de l'écran. Renvoie une fonction qui arrête tout.

const COLORS = ["#5b8cff", "#ff5d5d", "#ffd23f", "#3fd07f", "#ff8fd8", "#b28dff", "#ffffff"];
const rand = (min, max) => min + Math.random() * (max - min);

function setup(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  canvas.hidden = false;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

// `step(ctx, dt, t)` dessine une image et renvoie false quand il n'y a plus rien à animer.
function run(canvas, step) {
  const ctx = setup(canvas);
  let last = performance.now();
  const start = last;
  let raf = 0;
  let stopped = false;
  const stop = () => {
    stopped = true;
    cancelAnimationFrame(raf);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    canvas.hidden = true;
  };
  const frame = (now) => {
    if (stopped) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    if (step(ctx, dt, (now - start) / 1000) === false) stop();
    else raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return stop;
}

export function confetti(canvas) {
  const pieces = [];
  const spawn = (x, y, vx, vy) =>
    pieces.push({ x, y, vx, vy, w: rand(6, 12), h: rand(8, 16), rot: rand(0, 6.28), vr: rand(-8, 8), color: COLORS[Math.floor(Math.random() * COLORS.length)] });

  // deux salves depuis les coins du bas, puis une pluie par le haut
  for (let i = 0; i < 70; i++) {
    spawn(0, innerHeight, rand(250, 700), -rand(500, 1000));
    spawn(innerWidth, innerHeight, -rand(250, 700), -rand(500, 1000));
  }
  let rain = 0;

  return run(canvas, (ctx, dt, t) => {
    if (t < 2.5) {
      rain += dt * 40;
      while (rain >= 1) {
        rain--;
        spawn(rand(0, innerWidth), -20, rand(-60, 60), rand(60, 200));
      }
    }
    for (let i = pieces.length - 1; i >= 0; i--) {
      const p = pieces[i];
      p.vy += 900 * dt; // pesanteur
      p.vx *= 1 - 1.2 * dt; // frottement de l'air
      p.vy = Math.min(p.vy, 380);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.y > innerHeight + 30) {
        pieces.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    return pieces.length > 0 || t < 2.5;
  });
}

export function fire(canvas) {
  const flames = [];
  const DURATION = 7; // secondes pendant lesquelles les flammes naissent, puis elles s'éteignent

  return run(canvas, (ctx, dt, t) => {
    if (t < DURATION) {
      const intensity = t < DURATION - 1.5 ? 1 : (DURATION - t) / 1.5;
      const count = (innerWidth / 24) * intensity;
      for (let i = 0; i < count; i++) {
        flames.push({
          x: rand(-10, innerWidth + 10),
          y: innerHeight + 10,
          vx: rand(-25, 25),
          vy: -rand(120, 380),
          r: rand(14, 32),
          life: 0,
          max: rand(0.7, 1.4),
        });
      }
    }
    ctx.globalCompositeOperation = "lighter";
    for (let i = flames.length - 1; i >= 0; i--) {
      const f = flames[i];
      f.life += dt;
      const k = f.life / f.max; // 0 → 1
      if (k >= 1) {
        flames.splice(i, 1);
        continue;
      }
      f.x += (f.vx + Math.sin(f.life * 9 + f.x) * 30) * dt;
      f.y += f.vy * dt;
      const radius = f.r * (1 - k * 0.7);
      // jaune au cœur, puis orange, puis rouge sombre qui s'efface
      const g = Math.round(220 - 190 * k);
      const alpha = (1 - k) * 0.32;
      ctx.fillStyle = `rgba(255, ${g}, ${Math.round(60 * (1 - k))}, ${alpha})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, radius, 0, 6.2832);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
    return flames.length > 0 || t < DURATION;
  });
}
