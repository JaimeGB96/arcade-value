// Motor del juego Asteroides, portado de references/started-games/02-asteroids/game.js.
// No importa React: el estado vive dentro de cada instancia y se avisa por callbacks.

import {
  Asteroid,
  Bullet,
  H,
  Particle,
  POINTS,
  POWERUP_DROP_CHANCE,
  POWERUP_DURATION,
  PowerUp,
  Ship,
  W,
  dist,
  rand,
  type Keys,
} from "./entities";
import { ASTEROIDS_SKINS } from "./skins";
import {
  DEFAULT_SKIN,
  type GameCallbacks,
  type GameEngine,
  type GameStats,
  type Phase,
  type Skin,
  type SkinOptions,
} from "../types";

export type {
  Phase,
  GameStats as AsteroidsStats,
  GameCallbacks as AsteroidsCallbacks,
};

export type AsteroidsEngine = GameEngine & { setSkin: (skin: Skin) => void };

// Estado interno: `dead` es la espera hasta reaparecer tras perder una vida.
type State = "ready" | "playing" | "dead" | "gameover";

const GAMEOVER_RESTART_DELAY = 1000; // ms sin reinicio con Espacio tras el fin
const GAME_KEYS = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Space",
]);
const INTERACTIVE = 'input, textarea, select, button, [contenteditable="true"]';

export function createAsteroidsEngine(
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
  options: SkinOptions = {},
): AsteroidsEngine {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // ── Estado de esta instancia ────────────────────────────────────────────────

  let palette = ASTEROIDS_SKINS[options.skin ?? DEFAULT_SKIN];

  const keys: Keys = {};
  const justPressed: Keys = {};

  let ship = new Ship();
  let bullets: Bullet[] = [];
  let asteroids: Asteroid[] = [];
  let particles: Particle[] = [];
  let powerUps: PowerUp[] = [];
  let score = 0;
  let lives = 3;
  let level = 1;
  let state: State = "ready";
  let deadTimer = 0;
  let powerUpSpawned = false;
  let killsSinceSpawn = 0;
  let gameOverAt = 0;
  let paused = false;
  let destroyed = false;
  let rafId = 0;
  let lastTime: number | null = null;
  let lastStats: GameStats | null = null;

  // ── Utilidades de estado ────────────────────────────────────────────────────

  function pressed(code: string) {
    const val = justPressed[code];
    justPressed[code] = false;
    return val;
  }

  function clearKeys() {
    for (const code of Object.keys(keys)) keys[code] = false;
    for (const code of Object.keys(justPressed)) justPressed[code] = false;
  }

  function emitStats() {
    if (
      lastStats &&
      lastStats.score === score &&
      lastStats.lives === lives &&
      lastStats.level === level
    )
      return;
    lastStats = { score, lives, level };
    callbacks.onStats(lastStats);
  }

  function spawnAsteroids(count: number) {
    const SAFE_DIST = 130;
    for (let i = 0; i < count; i++) {
      let x: number, y: number;
      do {
        x = rand(0, W);
        y = rand(0, H);
      } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
      asteroids.push(new Asteroid(x, y, 3));
    }
  }

  function resetWorld() {
    ship = new Ship();
    bullets = [];
    asteroids = [];
    particles = [];
    powerUps = [];
    powerUpSpawned = false;
    killsSinceSpawn = 0;
    score = 0;
    lives = 3;
    level = 1;
    spawnAsteroids(4);
  }

  function nextLevel() {
    level++;
    bullets = [];
    particles = [];
    powerUps = [];
    powerUpSpawned = false;
    killsSinceSpawn = 0;
    ship.reset();
    spawnAsteroids(3 + level);
  }

  function explode(x: number, y: number, count = 8) {
    for (let i = 0; i < count; i++) particles.push(new Particle(x, y));
  }

  function gameOver() {
    state = "gameover";
    gameOverAt = performance.now();
    callbacks.onPhase("gameover");
  }

  function killShip() {
    explode(ship.x, ship.y, 14);
    ship.dead = true;
    lives--;
    if (lives <= 0) {
      gameOver();
    } else {
      state = "dead";
      deadTimer = 2;
    }
  }

  function startGame() {
    resetWorld();
    justPressed["Space"] = false;
    state = "playing";
    lastTime = null;
    callbacks.onPhase("playing");
    emitStats();
  }

  // ── Update ──────────────────────────────────────────────────────────────────

  function update(dt: number) {
    if (state === "ready") {
      asteroids.forEach((a) => a.update(dt));
      return;
    }

    if (state === "gameover") {
      particles.forEach((p) => p.update(dt));
      particles = particles.filter((p) => !p.dead);
      return;
    }

    if (state === "dead") {
      deadTimer -= dt;
      particles.forEach((p) => p.update(dt));
      particles = particles.filter((p) => !p.dead);
      asteroids.forEach((a) => a.update(dt));
      if (deadTimer <= 0) {
        state = "playing";
        ship.reset();
      }
      return;
    }

    // Disparar
    if (pressed("Space")) {
      bullets.push(...ship.tryShoot());
    }

    ship.update(dt, keys);
    bullets.forEach((b) => b.update(dt));
    asteroids.forEach((a) => a.update(dt));
    particles.forEach((p) => p.update(dt));
    powerUps.forEach((p) => p.update(dt));

    bullets = bullets.filter((b) => !b.dead);
    particles = particles.filter((p) => !p.dead);
    powerUps = powerUps.filter((p) => !p.dead);

    for (const p of powerUps) {
      if (!p.dead && dist(ship, p) < ship.radius + p.radius) {
        p.dead = true;
        ship.tripleShot = POWERUP_DURATION;
      }
    }

    // Bala vs asteroide
    const newAsteroids: Asteroid[] = [];
    for (const b of bullets) {
      for (const a of asteroids) {
        if (!a.dead && !b.dead && dist(b, a) < a.radius) {
          b.dead = true;
          a.dead = true;
          score += POINTS[a.size];
          explode(a.x, a.y, a.size * 5);
          newAsteroids.push(...a.split());
          if (!powerUpSpawned) {
            killsSinceSpawn++;
            const guaranteed = killsSinceSpawn >= 5;
            if (guaranteed || Math.random() < POWERUP_DROP_CHANCE) {
              powerUps.push(new PowerUp(a.x, a.y));
              powerUpSpawned = true;
            }
          }
        }
      }
    }
    asteroids = asteroids.filter((a) => !a.dead).concat(newAsteroids);
    bullets = bullets.filter((b) => !b.dead);

    // Nave vs asteroide
    if (ship.invincible <= 0) {
      for (const a of asteroids) {
        if (dist(ship, a) < ship.radius + a.radius * 0.82) {
          killShip();
          break;
        }
      }
    }

    // Nivel completado
    if (state === "playing" && asteroids.length === 0) nextLevel();
  }

  // ── Draw ────────────────────────────────────────────────────────────────────

  function drawLifeIcon(x: number, y: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-Math.PI / 2);
    ctx.strokeStyle = palette.hud;
    ctx.lineWidth = 1.2 * palette.lineScale;
    ctx.lineJoin = palette.blocky ? "miter" : "round";
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-6, -5);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-6, 5);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  function drawHUD() {
    ctx.save();
    ctx.shadowColor = palette.hud;
    ctx.shadowBlur = palette.glow;
    ctx.fillStyle = palette.hud;
    ctx.font = "15px monospace";
    ctx.textBaseline = "alphabetic";

    ctx.textAlign = "left";
    ctx.fillText(`SCORE  ${score}`, 14, 26);

    ctx.textAlign = "center";
    ctx.fillText(`NIVEL ${level}`, W / 2, 26);

    for (let i = 0; i < lives; i++) drawLifeIcon(W - 16 - i * 22, 18);

    if (ship.tripleShot > 0) {
      ctx.textAlign = "left";
      ctx.fillStyle = palette.powerUp;
      ctx.fillText(`3x  ${ship.tripleShot.toFixed(1)}s`, 14, 46);
    }
    ctx.restore();
  }

  function drawOverlay(title: string, sub: string) {
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.save();
    ctx.shadowColor = palette.hud;
    ctx.shadowBlur = palette.glow;
    ctx.fillStyle = palette.hud;
    ctx.font = "bold 46px monospace";
    ctx.fillText(title, W / 2, H / 2 - 18);
    ctx.font = "18px monospace";
    ctx.fillStyle = palette.hudDim;
    ctx.fillText(sub, W / 2, H / 2 + 22);
    ctx.restore();
  }

  function drawScanlines() {
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    for (let y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1);
  }

  function draw() {
    ctx.fillStyle = palette.background;
    ctx.fillRect(0, 0, W, H);

    particles.forEach((p) => p.draw(ctx, palette));
    asteroids.forEach((a) => a.draw(ctx, palette));
    powerUps.forEach((p) => p.draw(ctx, palette));
    bullets.forEach((b) => b.draw(ctx, palette));
    ship.draw(ctx, palette);

    drawHUD();

    if (state === "gameover")
      drawOverlay(
        "GAME OVER",
        `PUNTAJE: ${score}   —   ESPACIO PARA REINICIAR`,
      );

    if (palette.scanlines) drawScanlines();
  }

  // ── Bucle principal ─────────────────────────────────────────────────────────

  function loop(ts: number) {
    if (destroyed) return;
    if (paused) {
      lastTime = null;
    } else {
      const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
      lastTime = ts;
      update(dt);
      emitStats();
    }
    draw();
    rafId = requestAnimationFrame(loop);
  }

  // ── Entrada ─────────────────────────────────────────────────────────────────

  function isInteractive(target: EventTarget | null) {
    return target instanceof Element && target.closest(INTERACTIVE) !== null;
  }

  /** Reglas de una tecla, compartidas por el teclado y por `input`. */
  function handleKey(code: string, down: boolean, repeat: boolean) {
    if (!down) {
      keys[code] = false;
      return;
    }

    if ((code === "KeyP" || code === "Escape") && !repeat) {
      if (state === "playing" || state === "dead") callbacks.onPauseToggle();
      return;
    }

    if (paused) return;

    if (code === "Space" && !repeat) {
      if (state === "ready") {
        startGame();
        keys[code] = true; // sin disparar: no se marca justPressed
        return;
      }
      if (
        state === "gameover" &&
        performance.now() - gameOverAt >= GAMEOVER_RESTART_DELAY
      ) {
        startGame();
        keys[code] = true;
        return;
      }
    }

    if (!keys[code]) justPressed[code] = true;
    keys[code] = true;
  }

  function onKeyDown(e: KeyboardEvent) {
    // Con el foco en un campo o botón, la tecla actúa sobre él
    if (isInteractive(e.target)) return;
    if (state !== "gameover" && GAME_KEYS.has(e.code)) e.preventDefault();
    handleKey(e.code, true, e.repeat);
  }

  function onKeyUp(e: KeyboardEvent) {
    handleKey(e.code, false, false);
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", clearKeys);

  // ── Arranque ────────────────────────────────────────────────────────────────

  resetWorld();
  emitStats();
  callbacks.onPhase("ready");
  rafId = requestAnimationFrame(loop);

  return {
    start: startGame,

    setSkin(skin) {
      palette = ASTEROIDS_SKINS[skin];
    },

    // Botones táctiles: no pasan por el foco ni por `INTERACTIVE`
    input(key, down) {
      handleKey(key, down, false);
    },

    setPaused(value) {
      paused = value;
      clearKeys();
      lastTime = null;
    },

    end() {
      if (state !== "playing" && state !== "dead") return;
      paused = false;
      explode(ship.x, ship.y, 14);
      ship.dead = true;
      gameOver();
    },

    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearKeys);
    },
  };
}
