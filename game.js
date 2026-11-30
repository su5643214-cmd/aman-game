"use strict";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const bestEl = document.getElementById("best");
const finalScoreEl = document.getElementById("finalScore");
const hud = document.getElementById("hud");
const startScreen = document.getElementById("start");
const gameOverScreen = document.getElementById("gameOver");

let width = 0;
let height = 0;
let dpr = 1;
let running = false;
let lastTime = 0;
let elapsed = 0;
let score = 0;
let best = Number(localStorage.getItem("metro-dash-best") || 0);
let speed = 0.62;
let shake = 0;
let lane = 1;
let targetLane = 1;
let jumpY = 0;
let jumpVelocity = 0;
let obstacles = [];
let coins = [];
let particles = [];
let roadOffset = 0;
let spawnDistance = 0;
bestEl.textContent = best;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function reset() {
  running = true;
  elapsed = 0;
  score = 0;
  speed = 0.62;
  shake = 0;
  lane = 1;
  targetLane = 1;
  jumpY = 0;
  jumpVelocity = 0;
  obstacles = [];
  coins = [];
  particles = [];
  roadOffset = 0;
  spawnDistance = 0;
  scoreEl.textContent = "0";
  hud.classList.add("visible");
  startScreen.classList.add("hidden");
  gameOverScreen.classList.add("hidden");
  lastTime = performance.now();
  requestAnimationFrame(loop);
}

function endGame() {
  if (!running) return;
  running = false;
  shake = 12;
  best = Math.max(best, Math.floor(score));
  localStorage.setItem("metro-dash-best", best);
  bestEl.textContent = best;
  finalScoreEl.textContent = Math.floor(score);
  hud.classList.remove("visible");
  setTimeout(() => gameOverScreen.classList.remove("hidden"), 350);
  burst(width / 2, height * 0.72, "#ffe96b", 28);
}

function laneX(l, z = 1) {
  const horizon = height * 0.30;
  const bottom = height * 0.88;
  const y = horizon + (bottom - horizon) * z;
  const spread = width * (0.08 + 0.42 * z);
  return width / 2 + (l - 1) * spread / 2;
}

function project(l, z) {
  return { x: laneX(l, z), y: height * 0.30 + (height * 0.58) * z };
}

function moveLane(direction) {
  if (!running) return;
  targetLane = Math.max(0, Math.min(2, targetLane + direction));
}

function jump() {
  if (!running || jumpY > 1) return;
  jumpVelocity = 0.0122 * (height / 720);
}

function addObstacle() {
  const kindRoll = Math.random();
  const l = Math.floor(Math.random() * 3);
  if (kindRoll < 0.38) {
    obstacles.push({ lane: l, z: 0.02, kind: "barrier", passed: false });
  } else if (kindRoll < 0.68) {
    obstacles.push({ lane: l, z: 0.02, kind: "train", passed: false });
  } else {
    const other1 = (l + 1) % 3;
    const other2 = (l + 2) % 3;
    obstacles.push({ lane: other1, z: 0.02, kind: "barrier", passed: false });
    obstacles.push({ lane: other2, z: 0.02, kind: "barrier", passed: false });
  }
}

function addCoinLine() {
  const l = Math.floor(Math.random() * 3);
  for (let i = 0; i < 5; i++) {
    coins.push({ lane: l, z: 0.04 + i * 0.075, collected: false });
  }
}

function burst(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const life = 400 + Math.random() * 500;
    particles.push({
      x, y, vx: Math.cos(angle) * (80 + Math.random() * 180),
      vy: Math.sin(angle) * (80 + Math.random() * 180),
      life, maxLife: life, color
    });
  }
}

function update(dt) {
  elapsed += dt;
  speed = Math.min(1.05, 0.62 + elapsed / 90000);
  roadOffset = (roadOffset + speed * dt * 0.00065) % 1;
  lane += (targetLane - lane) * Math.min(1, dt * 0.012);

  if (jumpY > 0 || jumpVelocity > 0) {
    jumpY += jumpVelocity * dt;
    jumpVelocity -= 0.00000205 * dt;
    if (jumpY <= 0) {
      jumpY = 0;
      jumpVelocity = 0;
    }
  }

  spawnDistance -= speed * dt * 0.001;
  if (spawnDistance <= 0) {
    if (Math.random() < 0.42) addCoinLine();
    else addObstacle();
    spawnDistance = 0.75 + Math.random() * 0.65;
  }

  for (const o of obstacles) o.z += speed * dt * 0.00062;
  for (const c of coins) c.z += speed * dt * 0.00062;

  score += dt * speed * 0.012;
  scoreEl.textContent = Math.floor(score);

  for (const o of obstacles) {
    if (!o.passed && o.z > 0.78) o.passed = true;
    if (o.z > 0.82 && o.z < 0.98 && Math.abs(lane - o.lane) < 0.38) {
      if (o.kind === "barrier") {
        if (jumpY > 0.28) continue;
      }
      endGame();
      break;
    }
  }

  for (const c of coins) {
    if (!c.collected && c.z > 0.82 && c.z < 1.02 && Math.abs(lane - c.lane) < 0.38) {
      c.collected = true;
      score += 25;
      const p = project(c.lane, c.z);
      burst(p.x, p.y - jumpY * height * 0.35, "#ffe96b", 8);
    }
  }

  obstacles = obstacles.filter(o => o.z < 1.12);
  coins = coins.filter(c => c.z < 1.12 && !c.collected);

  for (const p of particles) {
    p.life -= dt;
    p.x += p.vx * dt * 0.001;
    p.y += p.vy * dt * 0.001;
    p.vy += 400 * dt * 0.001;
  }
  particles = particles.filter(p => p.life > 0);
  if (shake > 0) shake *= 0.88;
}

function roundedRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function drawBackground() {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#66cdf0");
  sky.addColorStop(0.48, "#c7eff7");
  sky.addColorStop(0.49, "#80996a");
  sky.addColorStop(1, "#3c4351");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "#f2e7c9";
  ctx.fillRect(0, height * 0.30, width, height * 0.10);

  for (let i = -2; i < 12; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side < 0 ? i * width * 0.11 : width - i * width * 0.11;
    const buildingHeight = height * (0.12 + ((i * i + 3) % 5) * 0.025);
    ctx.fillStyle = i % 3 === 0 ? "#df7062" : i % 3 === 1 ? "#f3b96d" : "#76a6b7";
    ctx.fillRect(x, height * 0.30 - buildingHeight, width * 0.095, buildingHeight);
  }

  const horizon = height * 0.30;
  ctx.beginPath();
  ctx.moveTo(width * 0.5 - width * 0.14, horizon);
  ctx.lineTo(width * 0.5 + width * 0.14, horizon);
  ctx.lineTo(width * 0.88, height);
  ctx.lineTo(width * 0.12, height);
  ctx.closePath();
  ctx.fillStyle = "#4b5159";
  ctx.fill();

  for (let l = 0; l <= 3; l++) {
    const bottomX = width / 2 + (l - 1.5) * width * 0.22;
    ctx.beginPath();
    ctx.moveTo(width / 2 + (l - 1.5) * width * 0.035, horizon);
    ctx.lineTo(bottomX, height);
    ctx.strokeStyle = "#d6d4c2";
    ctx.lineWidth = Math.max(2, width * 0.006);
    ctx.stroke();
  }

  for (let i = 0; i < 14; i++) {
    let z = ((i / 14 + roadOffset) % 1);
    z = z * z;
    const y = horizon + (height - horizon) * z;
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 1 + z * 5;
    ctx.beginPath();
    ctx.moveTo(width * 0.12, y);
    ctx.lineTo(width * 0.88, y);
    ctx.stroke();
  }
}

function drawBarrier(o) {
  const p = project(o.lane, o.z);
  const s = 0.15 + o.z * 1.15;
  const w = width * 0.095 * s;
  const h = height * 0.09 * s;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.fillStyle = "#d63d47";
  roundedRect(-w / 2, -h, w, h, w * 0.08);
  ctx.fillStyle = "#fff1c6";
  ctx.save();
  ctx.beginPath();
  ctx.rect(-w / 2, -h, w, h);
  ctx.clip();
  ctx.rotate(-0.55);
  for (let x = -w; x < w * 1.5; x += w * 0.32) {
    ctx.fillRect(x, -h * 1.3, w * 0.14, h * 2.6);
  }
  ctx.restore();
  ctx.fillStyle = "#26344a";
  ctx.fillRect(-w * 0.42, -h * 0.12, w * 0.1, h * 0.58);
  ctx.fillRect(w * 0.32, -h * 0.12, w * 0.1, h * 0.58);
  ctx.restore();
}

function drawTrain(o) {
  const p = project(o.lane, o.z);
  const s = 0.12 + o.z * 1.25;
  const w = width * 0.14 * s;
  const h = height * 0.28 * s;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.fillStyle = "#304c65";
  roundedRect(-w / 2, -h, w, h, w * 0.16);
  ctx.fillStyle = "#f3b64b";
  ctx.fillRect(-w / 2, -h * 0.96, w, h * 0.13);
  ctx.fillStyle = "#86b7c9";
  roundedRect(-w * 0.34, -h * 0.72, w * 0.68, h * 0.34, w * 0.08);
  ctx.fillStyle = "#ffe96b";
  ctx.beginPath();
  ctx.arc(-w * 0.26, -h * 0.22, w * 0.07, 0, Math.PI * 2);
  ctx.arc(w * 0.26, -h * 0.22, w * 0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCoin(c) {
  const p = project(c.lane, c.z);
  const s = 0.18 + c.z * 1.15;
  const r = Math.max(5, width * 0.018 * s);
  ctx.save();
  ctx.translate(p.x, p.y - r * 2.2);
  ctx.scale(Math.abs(Math.cos(elapsed * 0.006)) * 0.8 + 0.2, 1);
  ctx.fillStyle = "#ffd83d";
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#fff2a1";
  ctx.lineWidth = Math.max(1, r * 0.16);
  ctx.stroke();
  ctx.fillStyle = "#e69f25";
  ctx.font = `900 ${r * 1.25}px Arial`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("$", 0, 1);
  ctx.restore();
}

function drawRunner() {
  const p = project(lane, 0.86);
  const groundY = p.y - jumpY * height * 0.35;
  const scale = Math.max(0.72, height / 720);
  ctx.save();
  ctx.translate(p.x, groundY);
  ctx.scale(scale, scale);

  ctx.fillStyle = "rgba(18,29,43,0.22)";
  ctx.beginPath();
  ctx.ellipse(0, 8, 34 - jumpY * 18, 9 - jumpY * 5, 0, 0, Math.PI * 2);
  ctx.fill();

  const legSwing = running ? Math.sin(elapsed * 0.015) * 8 : 0;
  ctx.strokeStyle = "#26344a";
  ctx.lineWidth = 11;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-9, -28);
  ctx.lineTo(-10 + legSwing, 2);
  ctx.moveTo(9, -28);
  ctx.lineTo(10 - legSwing, 2);
  ctx.stroke();

  ctx.fillStyle = "#f15a43";
  roundedRect(-24, -82, 48, 58, 12);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-20, -73, 40, 9);

  ctx.strokeStyle = "#9a5a40";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-20, -72);
  ctx.lineTo(-33 - legSwing * 0.5, -44);
  ctx.moveTo(20, -72);
  ctx.lineTo(33 + legSwing * 0.5, -44);
  ctx.stroke();

  ctx.fillStyle = "#eeb18a";
  ctx.beginPath();
  ctx.arc(0, -104, 25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#4a2b25";
  ctx.beginPath();
  ctx.arc(0, -113, 26, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f4d44a";
  ctx.fillRect(-27, -122, 54, 9);

  ctx.restore();
}

function drawParticles() {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function render() {
  ctx.save();
  if (shake > 0.5) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  drawBackground();

  const entities = [];
  for (const o of obstacles) entities.push({ z: o.z, draw: () => o.kind === "train" ? drawTrain(o) : drawBarrier(o) });
  for (const c of coins) entities.push({ z: c.z, draw: () => drawCoin(c) });
  entities.push({ z: 0.86, draw: drawRunner });
  entities.sort((a, b) => a.z - b.z);
  for (const entity of entities) entity.draw();
  drawParticles();
  ctx.restore();
}

function loop(now) {
  const dt = Math.min(32, now - lastTime);
  lastTime = now;
  if (running) update(dt);
  else if (shake > 0.5) {
    for (const p of particles) p.life -= dt;
  }
  render();
  if (running) requestAnimationFrame(loop);
  else if (shake > 0.5 || particles.length > 0) requestAnimationFrame(loop);
}

window.addEventListener("resize", resize);
window.addEventListener("keydown", event => {
  if (["ArrowLeft", "a", "A"].includes(event.key)) moveLane(-1);
  if (["ArrowRight", "d", "D"].includes(event.key)) moveLane(1);
  if (["ArrowUp", "w", "W", " "].includes(event.key)) jump();
  if (event.key === "Enter" && !running) reset();
});

let touchStart = null;
window.addEventListener("pointerdown", event => {
  touchStart = { x: event.clientX, y: event.clientY };
});
window.addEventListener("pointerup", event => {
  if (!touchStart) return;
  const dx = event.clientX - touchStart.x;
  const dy = event.clientY - touchStart.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) jump();
  else if (Math.abs(dx) > Math.abs(dy)) moveLane(dx > 0 ? 1 : -1);
  else if (dy < 0) jump();
  touchStart = null;
});

document.getElementById("startButton").addEventListener("click", reset);
document.getElementById("restartButton").addEventListener("click", reset);

resize();
render();
