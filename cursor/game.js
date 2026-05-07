const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const powerFill = document.getElementById("powerFill");
const restartBtn = document.getElementById("restartBtn");

const W = canvas.width;
const H = canvas.height;
const gravity = 0.55;
const groundY = H - 74;
const bottleWidth = 26;
const bottleHeight = 62;
const bottleHitboxWidth = 24;

const state = {
  running: true,
  score: 0,
  isCharging: false,
  charge: 0,
  cameraY: 0,
  bottle: null,
  platforms: []
};

function resetGame() {
  state.running = true;
  state.score = 0;
  state.isCharging = false;
  state.charge = 0;
  state.cameraY = 0;
  state.bottle = {
    x: W / 2,
    y: groundY - bottleHeight,
    vx: 0,
    vy: 0,
    rotation: 0,
    grounded: true,
    standingPlatformId: "ground",
    lastPlatformId: "ground"
  };
  state.platforms = createPlatforms();
  scoreEl.textContent = "0";
  powerFill.style.width = "0%";
}

function createPlatforms() {
  const platforms = [];
  for (let i = 0; i < 12; i += 1) {
    const y = groundY - 155 - i * 132;
    platforms.push(createPlatform(`p${i}`, y, i));
  }
  return platforms;
}

function createPlatform(id, y, level) {
  const minWidth = Math.max(64, 118 - level * 4);
  const maxWidth = Math.max(minWidth + 24, 176 - level * 2);
  const width = minWidth + Math.random() * (maxWidth - minWidth);
  const speed = (1.05 + level * 0.16 + Math.random() * 0.45) * (Math.random() > 0.5 ? 1 : -1);

  return {
    id,
    x: 32 + Math.random() * (W - width - 64),
    y,
    w: width,
    h: 18,
    speed,
    scoreValue: level + 1,
    scored: false
  };
}

function addPlatformAbove() {
  const highestY = Math.min(...state.platforms.map((p) => p.y));
  const highestScoreValue = Math.max(...state.platforms.map((p) => p.scoreValue));
  state.platforms.push(createPlatform(`p${Date.now()}${Math.random()}`, highestY - 128 - Math.random() * 28, highestScoreValue));
}

function startCharge() {
  if (!state.running) {
    resetGame();
    return;
  }
  if (!state.bottle.grounded) return;
  state.isCharging = true;
}

function releaseJump() {
  if (!state.isCharging || !state.bottle.grounded) return;
  const power = 0.38 + state.charge * 0.72;
  state.bottle.vy = -13.5 * power;
  state.bottle.vx = (Math.random() - 0.5) * 2.1;
  state.bottle.grounded = false;
  state.bottle.standingPlatformId = null;
  state.isCharging = false;
  state.charge = 0;
  powerFill.style.width = "0%";
}

function updateCharge() {
  if (!state.isCharging) return;
  state.charge = Math.min(1, state.charge + 0.03);
  powerFill.style.width = `${Math.round(state.charge * 100)}%`;
}

function updatePlatforms() {
  const standingPlatformId = state.bottle?.standingPlatformId;

  for (const p of state.platforms) {
    const oldX = p.x;
    p.x += p.speed;
    if (p.x <= 10 || p.x + p.w >= W - 10) {
      p.speed *= -1;
      p.x = Math.max(10, Math.min(W - 10 - p.w, p.x));
    }

    if (state.bottle?.grounded && p.id === standingPlatformId) {
      state.bottle.x += p.x - oldX;
    }
  }

  if (state.bottle?.grounded) {
    state.bottle.x = Math.max(bottleWidth / 2, Math.min(W - bottleWidth / 2, state.bottle.x));
  }

  state.platforms = state.platforms.filter((p) => p.y - state.cameraY < H + 80);
  while (state.platforms.length < 13) addPlatformAbove();
}

function updateBottle() {
  const b = state.bottle;
  const previousBottom = b.y + bottleHeight;

  if (!b.grounded) {
    b.vy += gravity;
    b.x += b.vx;
    b.y += b.vy;
    b.rotation += b.vx * 0.035;
    b.vx *= 0.995;

    if (b.x < bottleWidth / 2) {
      b.x = bottleWidth / 2;
      b.vx = Math.abs(b.vx) * 0.7;
    }
    if (b.x > W - bottleWidth / 2) {
      b.x = W - bottleWidth / 2;
      b.vx = -Math.abs(b.vx) * 0.7;
    }

    for (const p of state.platforms) {
      resolvePlatformCollision(p, previousBottom);
      if (b.grounded) break;
    }

    if (b.y + bottleHeight >= groundY && state.cameraY < 10) {
      failGame();
    }
  }

  const targetCamera = Math.min(0, b.y - H * 0.38);
  state.cameraY += (targetCamera - state.cameraY) * 0.08;

  if (b.y - state.cameraY > H + 60) {
    failGame();
  }
}

function failGame() {
  state.running = false;
  state.isCharging = false;
  state.bottle.grounded = false;
  state.bottle.standingPlatformId = null;
}

function resolvePlatformCollision(platform, previousBottom) {
  const b = state.bottle;
  if (b.vy < 0) return;

  const bottleLeft = b.x - bottleHitboxWidth / 2;
  const bottleRight = b.x + bottleHitboxWidth / 2;
  const bottleBottom = b.y + bottleHeight;
  const platformLeft = platform.x;
  const platformRight = platform.x + platform.w;
  const platformTop = platform.y;

  const overlapsX = bottleRight > platformLeft && bottleLeft < platformRight;
  const landsOnTop = previousBottom <= platformTop && bottleBottom >= platformTop;

  if (overlapsX && landsOnTop) {
    landOn(platform);
  }
}

function landOn(platform) {
  const b = state.bottle;
  b.y = platform.y - bottleHeight;
  b.vy = 0;
  b.vx = platform.speed ? platform.speed * 0.35 : 0;
  b.rotation *= 0.55;
  b.grounded = true;
  b.standingPlatformId = platform.id;

  if (platform.id !== "ground") {
    b.lastPlatformId = platform.id;
    state.score = Math.max(0, platform.scoreValue);
    scoreEl.textContent = String(state.score);
  }
}

function drawBackground() {
  const offset = -state.cameraY * 0.18;
  ctx.fillStyle = "#bdeeff";
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "rgba(255,255,255,0.7)";
  for (let i = 0; i < 8; i += 1) {
    const x = (i * 89 + offset) % (W + 80) - 50;
    const y = 60 + i * 78;
    cloud(x, y, 0.75 + (i % 3) * 0.18);
  }

  ctx.fillStyle = "#86efac";
  ctx.fillRect(0, groundY - state.cameraY, W, H - groundY + state.cameraY);
}

function cloud(x, y, scale) {
  ctx.beginPath();
  ctx.arc(x, y, 18 * scale, 0, Math.PI * 2);
  ctx.arc(x + 20 * scale, y - 9 * scale, 22 * scale, 0, Math.PI * 2);
  ctx.arc(x + 45 * scale, y, 17 * scale, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlatforms() {
  for (const p of state.platforms) {
    const y = p.y - state.cameraY;
    ctx.save();
    ctx.shadowColor = "rgba(15, 23, 42, 0.18)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 5;
    roundRect(p.x, y, p.w, p.h, 9, "#2563eb");
    roundRect(p.x + 8, y + 4, p.w - 16, 4, 4, "rgba(255,255,255,0.45)");
    ctx.restore();
  }
}

function drawBottle() {
  const b = state.bottle;
  const x = b.x;
  const y = b.y - state.cameraY;

  ctx.save();
  ctx.translate(x, y + bottleHeight / 2);
  ctx.rotate(b.rotation);

  ctx.shadowColor = "rgba(15, 23, 42, 0.22)";
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 6;

  roundRect(-11, -25, 22, 47, 10, "#e0f2fe");
  roundRect(-6, -35, 12, 14, 5, "#7dd3fc");
  roundRect(-8, -41, 16, 7, 4, "#0284c7");

  ctx.fillStyle = "rgba(14, 165, 233, 0.48)";
  ctx.beginPath();
  ctx.roundRect(-8, -4, 16, 21, 7);
  ctx.fill();

  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.fillRect(-5, -20, 3, 28);

  ctx.restore();
}

function drawUiOverlay() {
  if (state.running) return;
  ctx.fillStyle = "rgba(15, 23, 42, 0.62)";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "white";
  ctx.textAlign = "center";
  ctx.font = "700 34px Microsoft YaHei, sans-serif";
  ctx.fillText("游戏结束", W / 2, H / 2 - 28);
  ctx.font = "18px Microsoft YaHei, sans-serif";
  ctx.fillText(`分数：${state.score}`, W / 2, H / 2 + 8);
  ctx.fillText("长按画面或点击重新开始", W / 2, H / 2 + 42);
  ctx.textAlign = "left";
}

function roundRect(x, y, w, h, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function loop() {
  updateCharge();
  if (state.running) {
    updatePlatforms();
    updateBottle();
  }
  drawBackground();
  drawPlatforms();
  drawBottle();
  drawUiOverlay();
  requestAnimationFrame(loop);
}

canvas.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  canvas.setPointerCapture(event.pointerId);
  startCharge();
});

canvas.addEventListener("pointerup", (event) => {
  event.preventDefault();
  releaseJump();
});

canvas.addEventListener("pointercancel", releaseJump);
canvas.addEventListener("pointerleave", releaseJump);
restartBtn.addEventListener("click", resetGame);
window.addEventListener("keydown", (event) => {
  if (event.code === "Space" && !event.repeat) startCharge();
});
window.addEventListener("keyup", (event) => {
  if (event.code === "Space") releaseJump();
});

resetGame();
loop();