const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
canvas.style.background = 'url("./starfall-background.png") center / 100% 100% no-repeat';
const scoreDisplay = document.getElementById("score");
const bestDisplay = document.getElementById("best");
const scoresKey = "starfallPlayerScores";
const playerScores = JSON.parse(localStorage.getItem(scoresKey) || "{}");
let playerId = "";
let bestScore = 0;
let lives = 3;
let currentRankIndex = -1;
let achievementRank = null;
let achievementStart = 0;
let catchEffect = null;
let lifeLostAt = -Infinity;
let starsCaught = 0;
let dropKind = "star";
let nextGoldenCarrotScore = 50;

// Pink Star Rush
const pinkStarSprite = new Image();
pinkStarSprite.src = "./starfall-pink-star.png";

const PINK_STAR_SPEED = 440;
const PINK_STAR_SIZE = 21;
const RUSH_DURATION = 10;
const RUSH_INTERVAL = 150;
const RUSH_STAR_COUNT = 3;

let nextRushScore = 75;
let rushActive = false;
let rushTimeLeft = 0;
let pinkStars = [];

let animationFrameId = null;

const playerPicker = document.getElementById("playerPicker");
const changePlayerBtn = document.getElementById("changePlayerBtn");
const teamButtons = document.querySelectorAll("#teamGrid [data-team]");
const idList = document.getElementById("idList");
const playerPreview = document.getElementById("playerPreview");
const playBtn = document.getElementById("playBtn");

const TEAM_IDS = {
  R: ["4", "6", "10", "21", "25", "28", "30", "34", "35", "38", "A", "B"],
  G: ["2", "13", "14", "15", "18", "20", "24", "26", "31", "37", "A", "B"],
  Y: ["3", "5", "7", "8", "9", "19", "22", "32", "39", "40", "A", "B"],
  B: ["1", "11", "12", "16", "17", "23", "27", "29", "33", "36", "A", "B"],
  Guest: ["0"],
  Dev: ["G", "S", "J"]
};

const ALT_LABELS = { A: "α (ALT)", B: "β (ALT)" };
let pendingPlayerId = "";

function openPlayerPicker() {
  cancelAnimationFrame(animationFrameId);
  keys.ArrowLeft = false;
  keys.ArrowRight = false;

  if (activePointer !== null && canvas.hasPointerCapture(activePointer)) {
    canvas.releasePointerCapture(activePointer);
  }
  activePointer = null;
  targetX = null;

  pendingPlayerId = "";
  idList.replaceChildren();
  document.getElementById("idPrompt").hidden = true;
  playerPreview.textContent = "";
  playBtn.disabled = true;
  teamButtons.forEach(button => button.setAttribute("aria-pressed", "false"));
  playerPicker.showModal();
}

teamButtons.forEach(teamButton => {
  teamButton.addEventListener("click", () => {
    teamButtons.forEach(button => {
      button.setAttribute("aria-pressed", String(button === teamButton));
    });

    const team = teamButton.dataset.team;
    pendingPlayerId = "";
    playerPreview.textContent = "";
    playBtn.disabled = true;
    idList.replaceChildren();
    document.getElementById("idPrompt").hidden = false;

    for (const id of TEAM_IDS[team]) {
      const button = document.createElement("button");
      const label = team === "Guest" ? "Guest" : (ALT_LABELS[id] || id);
      button.type = "button";
      button.textContent = label;
      button.setAttribute("aria-pressed", "false");

      button.addEventListener("click", () => {
        for (const choice of idList.children) {
          choice.setAttribute("aria-pressed", String(choice === button));
        }
        pendingPlayerId = team === "Guest" ? "Guest" : `${team}-${label}`;
          playerPreview.textContent = ALT_LABELS[id]
          ? `${label[0]}-${team} (ALT)`
          : pendingPlayerId;
        playBtn.disabled = false;
      });

      idList.appendChild(button);
    }
  });
});

changePlayerBtn.addEventListener("click", openPlayerPicker);
playerPicker.addEventListener("cancel", event => event.preventDefault());

playBtn.addEventListener("click", () => {
  if (!pendingPlayerId) return;
  playerId = pendingPlayerId;
  bestScore = playerScores[playerId] ?? 0;
    if (bestScore > 0) {
    const selectedPlayerId = playerId;
    const savedBest = bestScore;

    import("./online-scores.js")
      .then(({ submitOnlineScore }) => submitOnlineScore(selectedPlayerId, savedBest))
      .catch((error) => console.warn("Saved score could not be synced:", error));
  }
  bestDisplay.textContent = bestScore;
  playerPicker.close();
  changePlayerBtn.hidden = false;
  restartRound();
});

const width = canvas.width;
const height = canvas.height;
function resizeCanvas() {
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(canvas.clientWidth * pixelRatio);
  canvas.height = Math.round(canvas.clientHeight * pixelRatio);
  ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
}

resizeCanvas();
window.addEventListener("resize", resizeCanvas);

const frameSize = 682;
const kokkySize = 96;
const kokkyTop = height * 0.76 - kokkySize * 0.95;
const basketY = kokkyTop + kokkySize * 0.10;
const basketHalfWidth = kokkySize * 0.26;

let kokkyX = width / 2;
let targetX = null;
let activePointer = null;
let score = 0;
let previousTime = null;
let runTime = 0;

const keys = { ArrowLeft: false, ArrowRight: false };
const star = { x: width / 2, y: -18, radius: 13 };

const comet = { x: 0, y: -100, radius: 15 };
const loneStar = {
  x: 0,
  y: -20,
  radius: 13,
  speed: 340,
  active: false
};
let gameOver = false;
let paused = false;

const hitSprite = new Image();
hitSprite.src = "./kokky-comet-hit.png";
const outOfLivesSprite = new Image();
outOfLivesSprite.src = "./kokky-out-of-lives.png";

function restartRound() {
  gameOver = false;
  paused = false;
  score = 0;
  starsCaught = 0;
  nextGoldenCarrotScore = 50;
  
  nextRushScore = 75;
  rushActive = false;
  rushTimeLeft = 0;
  pinkStars.length = 0;
  
  lives = 3;
  currentRankIndex = -1;
  achievementRank = null;
  achievementStart = 0;
  catchEffect = null;
  lifeLostAt = -Infinity;
  nextCameraFlashAt = 0;
  cameraFlashStartedAt = -Infinity;
  scoreDisplay.textContent = score;
  kokkyX = width / 2;
  targetX = null;
  previousTime = null;
  runTime = 0;
  starDrops = 0;
  cometActive = false;
  loneStar.active = false;
  resetStar();
  animationFrameId = requestAnimationFrame(animate);
}

let starDrops = 0;
let cometActive = false;

function maybeSpawnComet() {
  const carrotDrop = dropKind === "carrot" || dropKind === "goldenCarrot";

  if (starDrops <= 2 || cometActive || (!carrotDrop && Math.random() >= 0.35)) return;

  const paired = carrotDrop || Math.random() < 2 / 3;
  const offset = carrotDrop
    ? (star.x < width / 2 ? 32 : -32)
    : (Math.random() < 0.5 ? -12 : 12);

  comet.x = paired
    ? Math.max(24, Math.min(width - 24, star.x + offset))
    : 24 + Math.random() * (width - 48);
  comet.y = paired ? -comet.radius - 18 : -comet.radius - 60;
  cometActive = true;
}

const cometSprite = new Image();
cometSprite.src = "./starfall-comet.png";
function drawComet() {
    if (cometSprite.complete && cometSprite.naturalWidth > 0) {
    const size = comet.radius * 2.9;
    const time = performance.now() / 1000;

    ctx.save();
    ctx.translate(comet.x, comet.y);

    if (!reducedMotion.matches) {
      // Pulsing fiery glow
      const pulse = 1 + Math.sin(time * 9) * 0.08;
      const glowRadius = comet.radius * 1.6 * pulse;

      const glow = ctx.createRadialGradient(
        0, 0, 0, 0, 0, glowRadius
      );

      glow.addColorStop(0, "rgba(255, 100, 20, 0.65)");
      glow.addColorStop(0.5, "rgba(255, 45, 0, 0.35)");
      glow.addColorStop(1, "rgba(255, 0, 0, 0)");

      ctx.fillStyle = glow;
      ctx.fillRect(
        -glowRadius, -glowRadius,
        glowRadius * 2, glowRadius * 2
      );

      // Burning ember trail
      for (let i = 0; i < 18; i++) {
        const progress = (comet.y / 95 + i / 18) % 1;
        if (progress < 0) continue;

        const x = Math.sin(i * 17.3 + progress * 3) *
          (4 + progress * 12);
        const y = -15 - progress * 85;
        const fade = 1 - progress;
        const emberSize = 0.7 + (i % 3) * 0.5;

        ctx.globalAlpha = fade * 0.95;
        ctx.fillStyle = i % 3 === 0 ? "#ffb52e" : "#ff481c";

        ctx.beginPath();
        ctx.arc(x, y, emberSize, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
    }

    ctx.drawImage(
      cometSprite,
      -size / 2,
      -size * 0.66,
      size,
      size
    );

    ctx.restore();
    return;
  }
  ctx.save();
  ctx.translate(comet.x, comet.y);

  // Orange tail above the falling rock
  ctx.fillStyle = "#ff713b";
  ctx.beginPath();
  ctx.moveTo(-9, -4);
  ctx.lineTo(2, -37);
  ctx.lineTo(10, -5);
  ctx.closePath();
  ctx.fill();

  // Jagged rock with a bright outline
  ctx.fillStyle = "#30283f";
  ctx.strokeStyle = "#ff9470";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-15, -3);
  ctx.lineTo(-8, -13);
  ctx.lineTo(0, -9);
  ctx.lineTo(10, -14);
  ctx.lineTo(15, 2);
  ctx.lineTo(7, 14);
  ctx.lineTo(-7, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function keepOnCarpet(x) {
  return Math.max(basketHalfWidth, Math.min(width - basketHalfWidth, x));
}

function moveToPointer(event) {
  const rect = canvas.getBoundingClientRect();

  const newTargetX = keepOnCarpet(
    (event.clientX - rect.left) * width / rect.width
  );

  if (
    event.pointerType === "touch" &&
    Math.abs(newTargetX - (targetX ?? kokkyX)) < 4
  ) return;

  targetX = newTargetX;
}

canvas.addEventListener("pointerdown", event => {
    if (paused) {
    resumeGame();
    return;
  }
    if (gameOver) {
    restartRound();
    return;
  }
  if (activePointer !== null) return;
  activePointer = event.pointerId;
  canvas.setPointerCapture(activePointer);
  moveToPointer(event);
});

canvas.addEventListener("pointermove", event => {
  if (event.pointerId === activePointer) moveToPointer(event);
});

canvas.addEventListener("lostpointercapture", event => {
  if (event.pointerId !== activePointer) return;
  activePointer = null;
  targetX = null;
});

window.addEventListener("keydown", event => {
  if (playerPicker.open) return;

  if (event.code === "Space") {
    event.preventDefault();

    if (!event.repeat) {
      if (paused) {
        resumeGame();
      } else if (gameOver) {
        restartRound();
      }
    }

    return;
  }

  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;

  event.preventDefault();
  keys[event.key] = true;
});

window.addEventListener("keyup", event => {
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    keys[event.key] = false;
  }
});

function resumeGame() {
  if (!paused || gameOver || playerPicker.open || document.hidden) return;

  paused = false;
  previousTime = null;

  cancelAnimationFrame(animationFrameId);
  animationFrameId = requestAnimationFrame(animate);
}

function pauseGame() {
  if (gameOver || paused || playerPicker.open || !playerId) return;

  paused = true;

  keys.ArrowLeft = false;
  keys.ArrowRight = false;
  targetX = null;

  if (activePointer !== null && canvas.hasPointerCapture(activePointer)) {
    canvas.releasePointerCapture(activePointer);
  }

  activePointer = null;
}

window.addEventListener("blur", pauseGame);

document.addEventListener("visibilitychange", () => {
  if (document.hidden) pauseGame();
});

function maybeSpawnLoneStar() {
  if (
    starDrops <= 2 ||
    dropKind !== "star" ||
    cometActive ||
    loneStar.active ||
    Math.random() >= 1 / 8
  ) return;

  const margin = loneStar.radius + 8;
  const minDistance = width * 0.35;

  if (star.x < width / 2) {
    const minX = Math.max(width / 2, star.x + minDistance);
    loneStar.x = minX + Math.random() * (width - margin - minX);
  } else {
    const maxX = Math.min(width / 2, star.x - minDistance);
    loneStar.x = margin + Math.random() * (maxX - margin);
  }

  loneStar.y = -loneStar.radius;
  loneStar.active = true;
}

function updateScoreAndRank() {
  const nextRank = STARFALL_RANKS[currentRankIndex + 1];

  if (nextRank && score >= nextRank.score) {
    currentRankIndex++;
    achievementRank = nextRank;
    achievementStart = performance.now();
  }

  if (score > bestScore) {
    bestScore = score;
    bestDisplay.textContent = bestScore;
    playerScores[playerId] = bestScore;

    localStorage.setItem(scoresKey, JSON.stringify(playerScores));

    const scoredPlayerId = playerId;
    const scoredBest = bestScore;

    import("./online-scores.js")
      .then(({ submitOnlineScore }) =>
        submitOnlineScore(scoredPlayerId, scoredBest)
      )
      .catch((error) =>
        console.warn("Online score could not be saved:", error)
      );
  }

  scoreDisplay.textContent = score;
}

function startPinkStarRush() {
  rushActive = true;
  rushTimeLeft = RUSH_DURATION;
  
    if (nextRushScore === 75) {
    nextRushScore = 150;
  } else {
    nextRushScore += RUSH_INTERVAL;
  }

  cometActive = false;
  loneStar.active = false;
  pinkStars.length = 0;

  const margin = 24;
  const spacing = height * 0.25;

  for (let i = 0; i < RUSH_STAR_COUNT; i++) {
    pinkStars.push({
      x: margin + Math.random() * (width - margin * 2),
      y: -PINK_STAR_SIZE - i * spacing,
      radius: PINK_STAR_SIZE / 2
    });
  }
}

function resetStar() {
    if (rushActive) return;

  if (score >= nextRushScore) {
    if (nextRushScore !== 75) {
      nextGoldenCarrotScore = nextRushScore + 50;
    }

    startPinkStarRush();
    return;
  }
  
  const margin = star.radius + 8;
  star.x = margin + Math.random() * (width - margin * 2);
  star.y = -star.radius;
  starDrops++;
    if (score >= nextGoldenCarrotScore && !cometActive) {
    dropKind = "goldenCarrot";
    nextGoldenCarrotScore += 50;
    maybeSpawnComet();
    return;
  }
    dropKind = starDrops > 2 && !cometActive && Math.random() < 1 / 7
    ? "carrot"
    : "star";

  maybeSpawnComet();
  maybeSpawnLoneStar();
}

const starSprite = new Image();
starSprite.src = "./starfall-star.png";

const carrotSprite = new Image();
carrotSprite.src = "./starfall-carrot.png";

const goldenCarrotSprite = new Image();
goldenCarrotSprite.src = "./starfall-golden-carrot.png";

function drawCarrot() {
  const golden = dropKind === "goldenCarrot";
  const sprite = golden ? goldenCarrotSprite : carrotSprite;
  const size = golden ? 27 : 21;
  const time = performance.now() / 1000;

  ctx.save();
  ctx.translate(star.x, star.y);

  if (!reducedMotion.matches) {

    // Golden Carrot aura
    if (golden) {
      const pulse = 1 + Math.sin(time * 6) * 0.12;
      const radius = 28 * pulse;

      const glow = ctx.createRadialGradient(
        0, 0, 0, 0, 0, radius
      );

      glow.addColorStop(0, "rgba(255, 245, 140, 0.8)");
      glow.addColorStop(0.5, "rgba(255, 210, 30, 0.4)");
      glow.addColorStop(1, "rgba(255, 180, 0, 0)");

      ctx.fillStyle = glow;
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
    }

    // Glitter trail
    const particleCount = golden ? 22 : 14;
    const trailLength = golden ? 105 : 75;

    for (let i = 0; i < particleCount; i++) {
      const progress =
        (star.y / trailLength + i / particleCount) % 1;

      if (progress < 0) continue;

      const x = Math.sin(i * 17.3) * (4 + progress * 10);
      const y = -progress * trailLength;
      const particleSize = 0.8 + (i % 3) * 0.5;

      ctx.globalAlpha = (1 - progress) * 0.95;

      if (golden) {
        ctx.fillStyle = i % 2 === 0 ? "#fff7bf" : "#ffd400";
      } else {
        ctx.fillStyle = i % 3 === 0 ? "#83e641" : "#ff9829";
      }

      ctx.beginPath();
      ctx.arc(x, y, particleSize, 0, Math.PI * 2);
      ctx.fill();
    }

    // Extra sparkles for the Golden Carrot
    if (golden) {
      for (let i = 0; i < 5; i++) {
        const angle = i * 1.257 + time * 0.7;
        const x = Math.cos(angle) * 16;
        const y = Math.sin(angle) * 19;
        const twinkle = Math.max(0, Math.sin(time * 7 + i * 2));
        const s = 5 * twinkle;

        ctx.globalAlpha = twinkle;
        ctx.fillStyle = "#fffde0";

        ctx.beginPath();
        ctx.moveTo(x, y - s);
        ctx.lineTo(x + s * 0.2, y - s * 0.2);
        ctx.lineTo(x + s, y);
        ctx.lineTo(x + s * 0.2, y + s * 0.2);
        ctx.lineTo(x, y + s);
        ctx.lineTo(x - s * 0.2, y + s * 0.2);
        ctx.lineTo(x - s, y);
        ctx.lineTo(x - s * 0.2, y - s * 0.2);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.globalAlpha = 1;
    ctx.rotate(Math.sin(star.y / 65) * 0.16);
  }

  if (sprite.complete && sprite.naturalWidth > 0) {
    ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
  } else {
    ctx.font = "26px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    if (golden) {
      ctx.shadowColor = "#ffd966";
      ctx.shadowBlur = 18;
    }

    ctx.fillText("🥕", 0, 0);
  }

  ctx.restore();
}

const loneStarSprite = new Image();
loneStarSprite.src = "./starfall-lone-star.png";

function updatePinkStarRush(dt, basketY, basketHalfWidth) {
  rushTimeLeft = Math.max(0, rushTimeLeft - dt);

  updatePinkStars(dt, basketY, basketHalfWidth);

  if (rushTimeLeft <= 0 && pinkStars.length === 0) {
    rushActive = false;
    resetStar();
  }
}

function updatePinkStars(dt, basketY, basketHalfWidth) {
  for (let i = pinkStars.length - 1; i >= 0; i--) {
    const pink = pinkStars[i];
    const previousBottom = pink.y + pink.radius;

    pink.y += PINK_STAR_SPEED * dt;

    const crossedBasket =
      previousBottom <= basketY &&
      pink.y + pink.radius >= basketY;

    const caught =
      crossedBasket &&
      Math.abs(pink.x - kokkyX) <= basketHalfWidth;

    if (caught) {
      score += 2;

      catchEffect = {
        x: kokkyX,
        y: basketY,
        text: "+2",
        color: "#ff85d5",
        start: performance.now()
      };

      updateScoreAndRank();
    }

    if (caught || pink.y - pink.radius > height) {
      if (rushTimeLeft > 0) {
        pink.x = 24 + Math.random() * (width - 48);
        pink.y = -PINK_STAR_SIZE;
      } else {
        pinkStars.splice(i, 1);
      }
    }
  }
}

function drawPinkStars() {
  const time = performance.now() / 1000;

  for (const pink of pinkStars) {
    if (pink.y < -PINK_STAR_SIZE) continue;

    ctx.save();
    ctx.translate(pink.x, pink.y);

    if (!reducedMotion.matches) {
      // Pink light trail
      const trail = ctx.createLinearGradient(0, 0, 0, -100);

      trail.addColorStop(0, "rgba(255, 155, 220, 0.7)");
      trail.addColorStop(0.4, "rgba(255, 45, 160, 0.35)");
      trail.addColorStop(1, "rgba(255, 45, 160, 0)");

      ctx.fillStyle = trail;
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(0, -100);
      ctx.lineTo(6, 0);
      ctx.closePath();
      ctx.fill();

      // Pink and white glitter
      for (let i = 0; i < 16; i++) {
        const progress =
          (pink.y / 100 + i / 16) % 1;

        if (progress < 0) continue;

        const x = Math.sin(i * 17.3) * (4 + progress * 8);
        const y = -progress * 100;
        const sparkleSize = 0.7 + (i % 3) * 0.5;

        ctx.globalAlpha = (1 - progress) * 0.95;
        ctx.fillStyle = i % 2 === 0 ? "#ffffff" : "#ff72ce";

        ctx.beginPath();
        ctx.arc(x, y, sparkleSize, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      ctx.rotate(Math.sin(time * 6 + pink.x) * 0.22);
    }

    const size = PINK_STAR_SIZE;

    if (pinkStarSprite.complete && pinkStarSprite.naturalWidth > 0) {
      ctx.drawImage(
        pinkStarSprite,
        -size / 2, -size / 2,
        size, size
      );
    } else {
      ctx.font = "21px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ff72ce";
      ctx.fillText("★", 0, 0);
    }

    ctx.restore();
  }
}

function drawLoneStar() {
  if (!loneStar.active) return;

  const size = 23;
  const time = performance.now() / 1000;

  ctx.save();
  ctx.translate(loneStar.x, loneStar.y);

  if (!reducedMotion.matches) {
    // Icy blue light trail
    const trail = ctx.createLinearGradient(0, 0, 0, -125);

    trail.addColorStop(0, "rgba(160, 240, 255, 0.65)");
    trail.addColorStop(0.4, "rgba(70, 190, 255, 0.3)");
    trail.addColorStop(1, "rgba(70, 190, 255, 0)");

    ctx.fillStyle = trail;
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.lineTo(0, -125);
    ctx.lineTo(7, 0);
    ctx.closePath();
    ctx.fill();

    // Silver and blue glitter
    for (let i = 0; i < 24; i++) {
      const progress =
        (loneStar.y / 125 + i / 24) % 1;

      if (progress < 0) continue;

      const x = Math.sin(i * 17.3) * (4 + progress * 10);
      const y = -progress * 125;
      const sparkleSize = 0.8 + (i % 3) * 0.5;

      ctx.globalAlpha = (1 - progress) * 0.95;
      ctx.fillStyle = i % 2 === 0 ? "#ffffff" : "#70eaff";

      ctx.beginPath();
      ctx.arc(x, y, sparkleSize, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    ctx.rotate(Math.sin(time * 5) * 0.25);
  }

  if (loneStarSprite.complete && loneStarSprite.naturalWidth > 0) {
    ctx.drawImage(loneStarSprite, -size / 2, -size / 2, size, size);
  } else {
    ctx.font = "23px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#99eaff";
    ctx.fillText("★", 0, 0);
  }

  ctx.restore();
}

function drawStar() {
  if (starSprite.complete && starSprite.naturalWidth > 0) {
    const size = 21;
    const time = performance.now() / 1000;

    ctx.save();
    ctx.translate(star.x, star.y);

    if (!reducedMotion.matches) {
      // Golden light trail
      const trailLength = 95;
      const trail = ctx.createLinearGradient(0, -trailLength, 0, 0);

      trail.addColorStop(0, "rgba(255, 215, 60, 0)");
      trail.addColorStop(0.5, "rgba(255, 215, 60, 0.20)");
      trail.addColorStop(1, "rgba(255, 235, 100, 0.65)");

      ctx.fillStyle = trail;
      ctx.beginPath();
      ctx.moveTo(0, -trailLength);
      ctx.lineTo(7, 0);
      ctx.lineTo(-7, 0);
      ctx.closePath();
      ctx.fill();

      // Scattered golden glitter
      for (let i = 0; i < 22; i++) {
        const progress = (star.y / 110 + i / 22) % 1;
        if (progress < 0) continue;

        const x = Math.sin(i * 19.7) * (4 + progress * 12);
        const y = -progress * 110;
        const fade = 1 - progress;
        const glitterSize = 0.7 + (i % 3) * 0.5;

        ctx.globalAlpha = fade * 0.95;
        ctx.fillStyle = i % 3 === 0 ? "#fff9d6" : "#ffda45";

        ctx.beginPath();
        ctx.arc(x, y, glitterSize, 0, Math.PI * 2);
        ctx.fill();
      }

      // Twinkling sparkles along the trail
      for (let i = 0; i < 6; i++) {
        const progress = (star.y / 100 + i / 6) % 1;
        if (progress < 0) continue;

        const x = Math.sin(i * 13.7) * 10;
        const y = -progress * 100;
        const twinkle = 0.5 + 0.5 * Math.sin(time * 8 + i * 3);
        const s = (2 + twinkle * 3) * (1 - progress);

        ctx.globalAlpha = (1 - progress) * twinkle;
        ctx.fillStyle = "#fff6b0";

        ctx.beginPath();
        ctx.moveTo(x, y - s);
        ctx.lineTo(x + s * 0.2, y - s * 0.2);
        ctx.lineTo(x + s, y);
        ctx.lineTo(x + s * 0.2, y + s * 0.2);
        ctx.lineTo(x, y + s);
        ctx.lineTo(x - s * 0.2, y + s * 0.2);
        ctx.lineTo(x - s, y);
        ctx.lineTo(x - s * 0.2, y - s * 0.2);
        ctx.closePath();
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      ctx.rotate(Math.sin(star.y / 60) * 0.21);
    }

    ctx.drawImage(starSprite, -size / 2, -size / 2, size, size);
    ctx.restore();
    return;
  }

  ctx.beginPath();
  
  for (let point = 0; point < 10; point++) {
    const angle = -Math.PI / 2 + point * Math.PI / 5;
    const radius = point % 2 === 0 ? star.radius : star.radius * 0.46;
    const x = star.x + Math.cos(angle) * radius;
    const y = star.y + Math.sin(angle) * radius;
    if (point === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = "#ffd966";
  ctx.strokeStyle = "#553173";
  ctx.lineWidth = 2;
  ctx.fill();
  ctx.stroke();
}

const cameraFlashSpots = [
  [0.12, 0.89],
  [0.29, 0.90],
  [0.46, 0.90],
  [0.60, 0.90],
  [0.77, 0.89],
  [0.94, 0.89]
];
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let nextCameraFlashAt = 0;
let cameraFlashStartedAt = -Infinity;
let cameraFlashSpot = cameraFlashSpots[0];

// Pre-rendered paparazzi flash
const flashCanvas = document.createElement("canvas");
flashCanvas.width = 128;
flashCanvas.height = 128;

function prepareCameraFlash() {
  const flashCtx = flashCanvas.getContext("2d");
  const radius = 64;

  flashCtx.save();
  flashCtx.translate(radius, radius);

  // Cool white-blue outer glow
  const glow = flashCtx.createRadialGradient(
    0, 0, 0, 0, 0, radius
  );

  glow.addColorStop(0, "rgba(255, 255, 255, 1)");
  glow.addColorStop(0.15, "rgba(240, 248, 255, 0.95)");
  glow.addColorStop(0.4, "rgba(190, 220, 255, 0.6)");
  glow.addColorStop(0.7, "rgba(150, 200, 255, 0.2)");
  glow.addColorStop(1, "rgba(150, 200, 255, 0)");

  flashCtx.fillStyle = glow;
  flashCtx.fillRect(-radius, -radius, 128, 128);

  // Four-point flash rays
  const rayLength = radius * 0.95;
  const rayWidth = radius * 0.12;

  flashCtx.fillStyle = "#ffffff";
  flashCtx.beginPath();
  flashCtx.moveTo(0, -rayLength);
  flashCtx.lineTo(rayWidth, -rayWidth);
  flashCtx.lineTo(rayLength, 0);
  flashCtx.lineTo(rayWidth, rayWidth);
  flashCtx.lineTo(0, rayLength);
  flashCtx.lineTo(-rayWidth, rayWidth);
  flashCtx.lineTo(-rayLength, 0);
  flashCtx.lineTo(-rayWidth, -rayWidth);
  flashCtx.closePath();
  flashCtx.fill();

  // Bright white core
  flashCtx.beginPath();
  flashCtx.arc(0, 0, radius * 0.18, 0, Math.PI * 2);
  flashCtx.fill();

  flashCtx.restore();
}

prepareCameraFlash();

function getFlashInterval() {
  if (score >= 250) return 800 + Math.random() * 700;
  if (score >= 100) return 1000 + Math.random() * 1000;
  if (score >= 50) return 1200 + Math.random() * 1200;
  if (score >= 25) return 1400 + Math.random() * 1300;

  return 1500 + Math.random() * 1500;
}

function drawCameraFlash(now) {
  if (reducedMotion.matches) return;

  if (nextCameraFlashAt === 0) {
    nextCameraFlashAt = now + getFlashInterval();
  }

  if (now >= nextCameraFlashAt) {
    cameraFlashSpot = cameraFlashSpots[
      Math.floor(Math.random() * cameraFlashSpots.length)
    ];

    cameraFlashStartedAt = now;
    nextCameraFlashAt = now + getFlashInterval();
  }

  const fade = 1 - (now - cameraFlashStartedAt) / 250;
  if (fade <= 0) return;

  const [spotX, spotY] = cameraFlashSpot;
  const x = spotX * width;
  const y = spotY * height;
  const radius = width * 0.06;

  ctx.save();
  ctx.globalAlpha = fade;

  ctx.drawImage(
    flashCanvas,
    x - radius,
    y - radius,
    radius * 2,
    radius * 2
  );

  ctx.restore();
}

function drawCatchEffect(now) {
  if (!catchEffect) return;

  const elapsed = Math.max(0, now - catchEffect.start);
  const duration = 600;
  const progress = elapsed / duration;

  if (progress >= 1) {
    catchEffect = null;
    return;
  }

  const { x, y, text, color } = catchEffect;
  const fade = 1 - progress * progress;

  ctx.save();

  // Sparkle burst around the cup
  if (!reducedMotion.matches) {
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const distance = (12 + progress * 32) * (0.8 + (i % 3) * 0.15);

      const px = x + Math.cos(angle) * distance;
      const py = y + Math.sin(angle) * distance - progress * 18;
      const size = (3 + i % 3) * (1 - progress);

      ctx.globalAlpha = fade;
      ctx.fillStyle = i % 2 === 0 ? color : "#fff9dc";

      ctx.beginPath();
      ctx.moveTo(px, py - size);
      ctx.lineTo(px + size * 0.25, py - size * 0.25);
      ctx.lineTo(px + size, py);
      ctx.lineTo(px + size * 0.25, py + size * 0.25);
      ctx.lineTo(px, py + size);
      ctx.lineTo(px - size * 0.25, py + size * 0.25);
      ctx.lineTo(px - size, py);
      ctx.lineTo(px - size * 0.25, py - size * 0.25);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Floating points
  const rise = reducedMotion.matches ? 0 : progress * 42;
  const fontSize = text === "+1" ? 16 : 17;

  ctx.globalAlpha = fade;
  ctx.font = `bold ${fontSize}px "Barlow Condensed", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const halfWidth = ctx.measureText(text).width / 2 + 6;
  const textX = Math.max(halfWidth, Math.min(width - halfWidth, x));
  const textY = y - 24 - rise;

  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#291537";
  ctx.strokeText(text, textX, textY);

  ctx.shadowColor = color;
  ctx.shadowBlur = 10;
  ctx.fillStyle = color;
  ctx.fillText(text, textX, textY);

  ctx.restore();
}

function drawGameOver() {
  ctx.save();

  const centerX = width / 2;
  const centerY = height * 0.25;

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Game Over heading
  ctx.font = 'bold 40px "Barlow Condensed", sans-serif';
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "#a975ff";
  ctx.shadowBlur = 16;
  ctx.fillText("GAME OVER", centerX, centerY);

  // Final score
  ctx.font = 'bold 30px "Barlow Condensed", sans-serif';
  ctx.fillStyle = "#ffffff";
  ctx.shadowBlur = 0;
  ctx.fillText(`Score: ${score}`, centerX, centerY + 46);

  // Earned title
  if (currentRankIndex >= 0) {
    const rank = STARFALL_RANKS[currentRankIndex];

    ctx.font = 'bold 26px "Barlow Condensed", sans-serif';
    ctx.fillStyle = rank.color;
    ctx.shadowColor = rank.color;
    ctx.shadowBlur = 14;
    ctx.fillText(
      `✦ ${rank.name} ✦`,
      centerX, centerY + 84, width * 0.9
    );
  }

  // Retry instructions
  ctx.shadowBlur = 0;
  ctx.font = '20px "Barlow Condensed", sans-serif';
  ctx.fillStyle = "#eee5ff";

  const retryY = centerY + (currentRankIndex >= 0 ? 130 : 94);

  ctx.fillText(
    "Tap to play again!",
    centerX, retryY, width * 0.9
  );

  ctx.restore();
}

function drawAchievement(now) {
  if (!achievementRank) return;

  const elapsed = Math.max(0, now - achievementStart);
  const duration = 2000;

  if (elapsed >= duration) {
    achievementRank = null;
    return;
  }

  const fadeIn = Math.min(elapsed / 250, 1);
  const fadeOut = Math.min((duration - elapsed) / 500, 1);
  const opacity = Math.min(fadeIn, fadeOut);

  const zoom = reducedMotion.matches
    ? 1
    : 0.8 + 0.2 * fadeIn;

  ctx.save();
  ctx.translate(width / 2, height * 0.28);
  ctx.scale(zoom, zoom);
  ctx.globalAlpha = opacity;

  // Golden sparkles
  if (!reducedMotion.matches) {
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2;
      const x = Math.cos(angle) * width * 0.36;
      const y = Math.sin(angle) * 38;

      const twinkle = 0.5 + 0.5 *
        Math.sin(elapsed * 0.008 + i * 2.4);

      const size = 2 + twinkle * 4;

      ctx.globalAlpha = opacity * twinkle;
      ctx.fillStyle = "#fff3ad";

      ctx.beginPath();
      ctx.moveTo(x, y - size);
      ctx.lineTo(x + size * 0.2, y - size * 0.2);
      ctx.lineTo(x + size, y);
      ctx.lineTo(x + size * 0.2, y + size * 0.2);
      ctx.lineTo(x, y + size);
      ctx.lineTo(x - size * 0.2, y + size * 0.2);
      ctx.lineTo(x - size, y);
      ctx.lineTo(x - size * 0.2, y - size * 0.2);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Rank title
  ctx.globalAlpha = opacity;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.font = 'bold 30px "Barlow Condensed", sans-serif';
  ctx.shadowColor = achievementRank.color;
  ctx.shadowBlur = 16;
  ctx.fillStyle = achievementRank.color;

  ctx.fillText(
    achievementRank.name.toUpperCase(),
    0, -10, width * 0.65
  );

  // Achievement message
  ctx.font = 'bold 18px "Barlow Condensed", sans-serif';
  ctx.shadowBlur = 8;
  ctx.fillStyle = "#fff5d6";
  ctx.fillText("ACHIEVED!", 0, 17);

  ctx.restore();
}

let lastPointerRunAt = -Infinity;
let lastRunDirection = 1;

function animate(now) {
    if (paused) {
    ctx.save();

    // Dim the game
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.fillRect(0, 0, width, height);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Pause heading
    ctx.font = 'bold 40px "Barlow Condensed", sans-serif';
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "#a975ff";
    ctx.shadowBlur = 16;
    ctx.fillText("PAUSED", width / 2, height * 0.25);

    // Resume instructions
    ctx.shadowBlur = 0;
    ctx.font = '20px "Barlow Condensed", sans-serif';
    ctx.fillStyle = "#eee5ff";

    ctx.fillText(
      "Tap to resume!",
      width / 2,
      height * 0.25 + 46,
      width * 0.9
    );

    ctx.restore();

    animationFrameId = null;
    return;
  }
  
  const dt = previousTime === null ? 0 : Math.min((now - previousTime) / 1000, 0.05);
  previousTime = now;

  const previousX = kokkyX;
  if (targetX !== null) {
    const step = 500 * dt;
    kokkyX += Math.max(-step, Math.min(step, targetX - kokkyX));
  } else {
    const direction = Number(keys.ArrowRight) - Number(keys.ArrowLeft);
    kokkyX = keepOnCarpet(kokkyX + direction * 300 * dt);
  }

  const movement = kokkyX - previousX;

  const actuallyMoving = Math.abs(movement) > 0.1;

  if (actuallyMoving) {
    lastRunDirection = Math.sign(movement);

    if (targetX !== null) {
      lastPointerRunAt = now;
    } else {
      lastPointerRunAt = -Infinity;
    }
  }

  const moving = actuallyMoving ||
    (runTime > 0 && now - lastPointerRunAt < 90);

  runTime = moving ? runTime + dt : 0;

  const frame = moving
    ? 1 + Math.floor(runTime / 0.075) % 4
    : 0;

    if (rushActive) {
    updatePinkStarRush(dt, basketY, basketHalfWidth);
  } else {
      
  // Lone Star movement and collision
  if (loneStar.active) {
    const previousBottom = loneStar.y + loneStar.radius;

    loneStar.y += loneStar.speed * dt;

    const crossedCup =
      previousBottom <= basketY &&
      loneStar.y + loneStar.radius >= basketY;

    if (crossedCup && Math.abs(loneStar.x - kokkyX) <= basketHalfWidth) {
      score += 10;
      loneStar.active = false;

      catchEffect = {
        x: kokkyX,
        y: basketY,
        text: "+10",
        color: "#99eaff",
        start: performance.now()
      };

      const nextRank = STARFALL_RANKS[currentRankIndex + 1];

      if (nextRank && score >= nextRank.score) {
        currentRankIndex++;
        achievementRank = nextRank;
        achievementStart = performance.now();
      }

      scoreDisplay.textContent = score;

      if (score > bestScore) {
        bestScore = score;
        bestDisplay.textContent = bestScore;
        playerScores[playerId] = bestScore;

        localStorage.setItem(scoresKey, JSON.stringify(playerScores));

        const scoredPlayerId = playerId;
        const scoredBest = bestScore;

        import("./online-scores.js")
          .then(({ submitOnlineScore }) =>
            submitOnlineScore(scoredPlayerId, scoredBest)
          )
          .catch((error) =>
            console.warn("Online score could not be saved:", error)
          );
      }

    } else if (loneStar.y - loneStar.radius > height) {
      loneStar.active = false;
    }
  }
  
  const previousStarBottom = star.y + star.radius;
  const starFallSpeed = starsCaught < 50
  ? 200 + Math.floor(starsCaught / 5) * 10
  : Math.min(
      300 + Math.floor((starsCaught - 50) / 100) * 10,
      340
    );
  star.y += starFallSpeed * dt;

  const crossedBasket = previousStarBottom <= basketY && star.y + star.radius >= basketY;
  if (crossedBasket && Math.abs(star.x - kokkyX) <= basketHalfWidth) {
    let effectText;
    let effectColor;

    if (dropKind === "goldenCarrot") {
      effectText = lives < 3 ? "+1 LIFE" : "FULL HP";
      effectColor = lives < 3 ? "#91ffad" : "#ffd966";
      lives = Math.min(lives + 1, 3);

    } else if (dropKind === "carrot") {
      effectText = "+5";
      effectColor = "#ffad42";
      score += 5;

    } else {
      effectText = "+1";
      effectColor = "#ffd966";
      score++;
      starsCaught++;
    }

    catchEffect = {
      x: kokkyX,
      y: basketY,
      text: effectText,
      color: effectColor,
      start: performance.now()
    };
    
    updateScoreAndRank();
    resetStar();
    } else if (star.y - star.radius > height) {
    if (dropKind === "star") {
      lives--;
      lifeLostAt = now;
    }
    if (lives === 0) {
      gameOver = true;
    } else {
      resetStar();
    }
  }

  if (cometActive && !gameOver) {
  const previousCometBottom = comet.y + comet.radius;
  comet.y += (starFallSpeed - 15) * dt;

  const crossedBasket =
    previousCometBottom <= basketY && comet.y + comet.radius >= basketY;

  if (crossedBasket && Math.abs(comet.x - kokkyX) <= basketHalfWidth) {
    gameOver = true;
  } else if (comet.y - comet.radius > height) {
    cometActive = false;
  }
}
}
  
  ctx.clearRect(0, 0, width, height);
  if (rushActive) {
    drawPinkStars();
  } else {
    if (dropKind === "carrot" || dropKind === "goldenCarrot") {
      drawCarrot();
    } else {
      drawStar();
    }

    drawLoneStar();
  }
  
  ctx.save();

  const lifeSize = 20;

  for (let index = 0; index < 3; index++) {
    const x = width / 2 + (index - 1) * 25;
    const y = height * 0.13;

    const timeSinceLoss = now - lifeLostAt;
    const flashing = index === lives &&
      timeSinceLoss < 400 &&
      !gameOver &&
      !reducedMotion.matches;

    ctx.shadowBlur = 0;

    if (flashing) {
      const intensity = 1 - timeSinceLoss / 400;

      ctx.globalAlpha = intensity * 0.65;
      ctx.fillStyle = "#ff3030";
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.25 + 0.75 * intensity;
    } else {
      ctx.globalAlpha = index < lives ? 1 : 0.25;
    }

    if (starSprite.complete && starSprite.naturalWidth > 0) {
      ctx.drawImage(
        starSprite,
        x - lifeSize / 2,
        y - lifeSize / 2,
        lifeSize,
        lifeSize
      );
    } else {
      ctx.font = "20px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffd966";
      ctx.fillText("★", x, y);
    }
  }

  ctx.restore();

  if (rushActive && rushTimeLeft > 0) {
    ctx.save();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Pink Star Rush announcement
    ctx.font = 'bold 26px "Barlow Condensed", sans-serif';
    ctx.fillStyle = "#ffb3e2";
    ctx.shadowColor = "#ff1593";
    ctx.shadowBlur = 14;

    ctx.fillText(
      "STAR RUSH!",
      width / 2,
      height * 0.13 + 34
    );

    // Countdown
    ctx.font = 'bold 21px "Barlow Condensed", sans-serif';
    ctx.fillStyle = rushTimeLeft <= 3 ? "#ff7070" : "#ffffff";
    ctx.shadowColor = rushTimeLeft <= 3 ? "#ff3030" : "#ff62bf";
    ctx.shadowBlur = 10;

    ctx.fillText(
      Math.ceil(rushTimeLeft) + "s",
      width / 2,
      height * 0.13 + 60
    );

    ctx.restore();
  }
  
  if (gameOver) {
    const gameOverSprite = lives === 0 ? outOfLivesSprite : hitSprite;

  if (gameOverSprite.complete && gameOverSprite.naturalWidth > 0) {
    const hitSize = kokkySize * 1.05;
    const feetY = kokkyTop + kokkySize * 0.95;
    ctx.drawImage(
      gameOverSprite,
      kokkyX - hitSize / 2,
      feetY - hitSize * 0.94,
      hitSize,
      hitSize
    );
  } else {
    ctx.drawImage(
      kokkySheet, 0, 0, frameSize, frameSize,
      kokkyX - kokkySize / 2, kokkyTop, kokkySize, kokkySize
    );
  }

    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.fillRect(0, 0, width, height);
    drawGameOver();
    return;
}

if (cometActive) drawComet();
  
  ctx.save();
  ctx.translate(kokkyX, kokkyTop);
  
  if (!moving && !gameOver) {
  const breath = (1 - Math.cos(performance.now() * 2 * Math.PI / 2000)) / 2;
  const stretch = 1 + breath * 0.012;

  ctx.translate(0, kokkySize);
  ctx.scale(1, stretch);
  ctx.translate(0, -kokkySize);
}
  if (moving && lastRunDirection < 0) ctx.scale(-1, 1);
  ctx.drawImage(
    kokkySheet, frame * frameSize, 0, frameSize, frameSize,
    -kokkySize / 2, 0, kokkySize, kokkySize
  );
  ctx.restore();

  drawCameraFlash(now);
  drawCatchEffect(now);
  drawAchievement(now);
  animationFrameId = requestAnimationFrame(animate);
}

const kokkySheet = new Image();
kokkySheet.onload = openPlayerPicker;
kokkySheet.onerror = () => {
  ctx.fillStyle = "#fff5e2";
  ctx.font = "16px system-ui";
  ctx.textAlign = "center";
  ctx.fillText("Could not load kokky-sprites.png", width / 2, height / 2);
};
kokkySheet.src = "./kokky-sprites-5.webp";
