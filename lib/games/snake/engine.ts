// Motor de Snake: estado, entrada, dibujo, sonido y bucle.
// No importa React: el estado vive dentro de cada instancia y se avisa por callbacks.

import {
  DEFAULT_SKIN,
  type GameCallbacks,
  type GameEngine,
  type GameStats,
  type Skin,
  type SkinOptions,
} from "../types";
import {
  CELL,
  COLS,
  GROWTH_PER_CORE,
  HUD_HEIGHT,
  REMAINS_BLINK,
  ROWS,
  START_DELAY,
  START_LIVES,
  addScore,
  corePoints,
  createSnake,
  isInStartRow,
  isOnCore,
  levelForCores,
  molt,
  moltPoints,
  moltSize,
  pickCore,
  queueTurn,
  stepSnake,
  stepsPerSecond,
  tickRemains,
  type Cell,
  type Direction,
  type Remains,
} from "./entities";
import { SNAKE_SKINS } from "./skins";

// Coordenadas lógicas
const WIDTH = COLS * CELL; // 800
const HEIGHT = HUD_HEIGHT + ROWS * CELL; // 600

type State = "ready" | "playing" | "gameover";

const GAMEOVER_RESTART_DELAY = 1000; // ms sin reinicio con Espacio tras el fin
const BLINK_RATE = 8; // cambios por segundo de un resto a punto de irse
const SCROLL_KEYS = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Space",
]);
const DIRECTION_KEYS: Record<string, Direction> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  KeyW: "up",
  KeyS: "down",
  KeyA: "left",
  KeyD: "right",
};
const INTERACTIVE = 'input, textarea, select, button, [contenteditable="true"]';
const VOLUME = 0.12;

export type SnakeEngine = GameEngine & { setSkin: (skin: Skin) => void };

export function createSnakeEngine(
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
  options: SkinOptions = {},
): SnakeEngine {
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d")!;
  let palette = SNAKE_SKINS[options.skin ?? DEFAULT_SKIN];
  /** Radio de brillo según la skin (0 = sin brillo). */
  const glow = (blur: number) => blur * palette.glow;

  // ── Estado de esta instancia ────────────────────────────────────────────────

  let snake = createSnake();
  let remains: Remains[] = [];
  let core: Cell | null = null;
  let score = 0;
  let lives = START_LIVES;
  let level = 1;
  let eaten = 0; // núcleos comidos en la partida
  let state: State = "ready";
  let wait = 0; // segundos que la serpiente sigue quieta
  let pending = 0; // tiempo acumulado hacia el siguiente paso
  let clock = 0; // segundos, para las animaciones
  let gameOverAt = 0;
  let paused = false;
  let destroyed = false;
  let rafId = 0;
  let lastTime: number | null = null;
  let lastStats: GameStats | null = null;
  let audio: AudioContext | null = null;
  let master: GainNode | null = null;
  let muted = false;

  // ── Sonido ──────────────────────────────────────────────────────────────────

  /** Se llama al pulsar una tecla: el navegador exige un gesto para sonar. */
  function wakeAudio() {
    if (!audio) {
      try {
        audio = new AudioContext();
      } catch {
        return; // sin audio el juego funciona igual
      }
      master = audio.createGain();
      master.gain.value = muted ? 0 : VOLUME;
      master.connect(audio.destination);
    }
    if (!paused && audio.state === "suspended") audio.resume().catch(() => {});
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : VOLUME;
  }

  /** Una nota que se desliza de `from` a `to` Hz y se apaga. */
  function tone(
    type: OscillatorType,
    from: number,
    to: number,
    duration: number,
    delay = 0,
  ) {
    if (!audio || !master || muted) return;
    const start = audio.currentTime + delay;
    const oscillator = audio.createOscillator();
    const envelope = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);
    envelope.gain.setValueAtTime(1, start);
    envelope.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(envelope).connect(master);
    oscillator.start(start);
    oscillator.stop(start + duration);
  }

  const sounds = {
    core: () => tone("square", 520, 880, 0.07),
    // Un roce que cae: dura más cuanta más piel se suelta
    molt: (size: number) => {
      const duration = Math.min(1.5, 0.15 + size * 0.04);
      tone("sawtooth", 700, 90, duration);
      tone("triangle", 1040, 260, duration, 0.04);
    },
    levelUp: () => {
      [523, 659, 784, 1047].forEach((note, i) =>
        tone("square", note, note, 0.09, i * 0.07),
      );
    },
    life: () => tone("sawtooth", 330, 70, 0.45),
    gameOver: () => {
      [392, 294, 196].forEach((note, i) =>
        tone("triangle", note, note * 0.94, 0.3, i * 0.22),
      );
    },
  };

  // ── Reglas en marcha ────────────────────────────────────────────────────────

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

  /** Serpiente nueva en el centro, sin restos y con la espera inicial. */
  function respawn() {
    snake = createSnake();
    remains = [];
    pending = 0;
    wait = START_DELAY;
  }

  function resetWorld() {
    score = 0;
    lives = START_LIVES;
    level = 1;
    eaten = 0;
    respawn();
    core = pickCore(snake, remains);
  }

  function gameOver() {
    state = "gameover";
    gameOverAt = performance.now();
    snake.turns = [];
    sounds.gameOver();
    emitStats(); // el modal se abre ya con la puntuación final
    callbacks.onPhase("gameover");
  }

  function startGame() {
    resetWorld();
    state = "playing";
    paused = false;
    if (audio) wakeAudio();
    lastTime = null;
    callbacks.onPhase("playing");
    emitStats();
  }

  function loseLife() {
    lives--;
    // En el fin de partida la serpiente se queda donde chocó
    if (lives <= 0) return gameOver();
    sounds.life();
    respawn();
    // El núcleo no puede esperar justo delante de la serpiente nueva
    if (core && isInStartRow(core)) {
      core = pickCore(snake, remains, { avoidStartRow: true });
    }
  }

  function eatCore() {
    score = addScore(score, corePoints(level)); // con el nivel anterior
    eaten++;
    const next = levelForCores(eaten);
    if (next > level) sounds.levelUp();
    else sounds.core();
    level = next;
    snake.growth += GROWTH_PER_CORE;
    core = pickCore(snake, remains);
    if (!core) gameOver(); // tablero lleno
  }

  function shed() {
    const skin = molt(snake);
    if (!skin) return;
    score = addScore(score, moltPoints(skin.cells.length));
    remains.push(skin);
    sounds.molt(skin.cells.length);
  }

  // ── Update ──────────────────────────────────────────────────────────────────

  function step() {
    if (stepSnake(snake, remains)) loseLife();
    else if (core && isOnCore(snake, core)) eatCore();
  }

  function update(dt: number) {
    clock += dt;
    if (state !== "playing") return;
    remains = tickRemains(remains, dt);

    if (wait > 0) {
      wait -= dt;
      return;
    }

    // Paso fijo: la velocidad no depende de los fotogramas por segundo
    pending += dt;
    const stepTime = 1 / stepsPerSecond(level);
    if (pending >= stepTime) {
      pending -= stepTime;
      step();
    }
  }

  // ── Draw ────────────────────────────────────────────────────────────────────

  const left = (cell: Cell) => cell.x * CELL;
  const top = (cell: Cell) => HUD_HEIGHT + cell.y * CELL;

  function drawBorder() {
    ctx.strokeStyle = palette.hud;
    ctx.lineWidth = 2;
    ctx.strokeRect(1, HUD_HEIGHT + 1, WIDTH - 2, HEIGHT - HUD_HEIGHT - 2);
  }

  /** Piel vacía: cuadros huecos, que parpadean antes de desaparecer. */
  function drawRemains() {
    ctx.save();
    ctx.strokeStyle = palette.remains;
    ctx.shadowColor = palette.remains;
    ctx.shadowBlur = glow(8);
    ctx.lineWidth = 2;
    for (const { cells, time } of remains) {
      if (time < REMAINS_BLINK && Math.floor(time * BLINK_RATE) % 2) continue;
      ctx.beginPath();
      for (const cell of cells) {
        ctx.rect(left(cell) + 5, top(cell) + 5, CELL - 10, CELL - 10);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Bloques unidos por puentes más estrechos, rellenados de una sola vez. */
  function drawBody() {
    const pad = 3;
    const joint = 6;
    ctx.save();
    ctx.fillStyle = palette.body;
    ctx.shadowColor = palette.body;
    ctx.shadowBlur = glow(10);
    ctx.beginPath();
    snake.body.forEach((cell, i) => {
      if (i > 0) {
        ctx.rect(
          left(cell) + pad,
          top(cell) + pad,
          CELL - 2 * pad,
          CELL - 2 * pad,
        );
        const ahead = snake.body[i - 1];
        const x = (left(cell) + left(ahead)) / 2;
        const y = (top(cell) + top(ahead)) / 2;
        ctx.rect(x + joint, y + joint, CELL - 2 * joint, CELL - 2 * joint);
      }
    });
    if (palette.outline) {
      ctx.globalAlpha = 0.3;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = palette.body;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      ctx.fill();
    }
    ctx.restore();
  }

  function drawHead() {
    const head = snake.body[0];
    const x = left(head) + CELL / 2;
    const y = top(head) + CELL / 2;
    ctx.save();
    ctx.translate(x, y);
    // El dibujo mira a la derecha y se gira hacia donde avanza
    const angles = { right: 0, down: 0.5, left: 1, up: 1.5 };
    ctx.rotate(angles[snake.direction] * Math.PI);
    ctx.fillStyle = palette.head;
    ctx.shadowColor = palette.head;
    ctx.shadowBlur = glow(12);
    ctx.fillRect(-CELL / 2 + 2, -CELL / 2 + 2, CELL - 4, CELL - 4);
    ctx.shadowBlur = 0;
    ctx.fillStyle = palette.background;
    ctx.fillRect(2, -7, 5, 5);
    ctx.fillRect(2, 2, 5, 5);
    ctx.restore();
  }

  function drawCore() {
    if (!core) return;
    const x = left(core) + CELL / 2;
    const y = top(core) + CELL / 2;
    const pulse = (Math.sin(clock * 6) + 1) / 2;
    const radius = 8 + pulse * 3;
    ctx.save();
    ctx.fillStyle = palette.core;
    ctx.shadowColor = palette.core;
    ctx.shadowBlur = glow(10 + pulse * 10);
    ctx.beginPath();
    if (palette.blocky) {
      // Retro: cuadro sólido que parpadea en vez de rombo
      if (Math.floor(clock * 4) % 2 === 0) {
        ctx.rect(x - 8, y - 8, 16, 16);
      } else {
        ctx.rect(x - 6, y - 6, 12, 12);
      }
    } else {
      ctx.moveTo(x, y - radius);
      ctx.lineTo(x + radius, y);
      ctx.lineTo(x, y + radius);
      ctx.lineTo(x - radius, y);
      ctx.closePath();
    }
    if (palette.outline) {
      ctx.globalAlpha = 0.3;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = palette.core;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      ctx.fill();
    }
    ctx.restore();
  }

  /** Etiqueta pequeña con su valor debajo. */
  function drawStat(label: string, value: string, x: number, color: string) {
    ctx.fillStyle = palette.hudDim;
    ctx.font = "12px monospace";
    ctx.fillText(label, x, 18);
    ctx.fillStyle = color;
    ctx.font = "bold 22px monospace";
    ctx.fillText(value, x, 41);
  }

  function drawHUD() {
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    drawStat("PUNTOS", String(score), 16, palette.hud);
    drawStat("NIVEL", String(level).padStart(2, "0"), 192, palette.hud);
    drawStat("VIDAS", "", 296, palette.body);
    // Un cuadro suelto por vida, para que se cuenten de un vistazo
    for (let i = 0; i < lives; i++) ctx.fillRect(296 + i * 20, 27, 13, 13);
    drawStat("LONGITUD", String(snake.body.length), 420, palette.hud);
    const size = moltSize(snake);
    drawStat(
      "MUDA",
      size ? `+${moltPoints(size)}` : "—",
      552,
      size ? palette.remains : palette.hudDim,
    );
  }

  function drawMuted() {
    ctx.textAlign = "right";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = palette.hudDim;
    ctx.font = "12px monospace";
    ctx.fillText("SONIDO OFF", WIDTH - 16, 30);
  }

  function drawGameOver() {
    ctx.fillStyle = palette.overlay;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = palette.hud;
    ctx.font = "bold 46px monospace";
    ctx.fillText("GAME OVER", WIDTH / 2, HEIGHT / 2 - 18);
    ctx.font = "18px monospace";
    ctx.fillStyle = palette.hudDim;
    ctx.fillText(
      `PUNTAJE: ${score}   —   ESPACIO PARA REINICIAR`,
      WIDTH / 2,
      HEIGHT / 2 + 22,
    );
  }

  function draw() {
    ctx.fillStyle = palette.background;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    drawBorder();
    drawRemains();
    drawCore();
    // En la pantalla de inicio quedaría debajo de la lista de controles
    if (state !== "ready") {
      drawBody();
      drawHead();
    }
    drawHUD();
    if (state === "gameover") drawGameOver();
    // Encima de todo, para que se vea también al terminar
    if (muted) drawMuted();
    if (palette.scanlines) drawScanlines();
  }

  /** Líneas horizontales de monitor antiguo. */
  function drawScanlines() {
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    for (let y = 0; y < HEIGHT; y += 3) ctx.fillRect(0, y, WIDTH, 1);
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
    // Esta tecla solo actúa al pulsar: soltar no hace nada
    if (!down) return;
    wakeAudio();

    if ((code === "KeyP" || code === "Escape") && !repeat) {
      if (state === "playing") callbacks.onPauseToggle();
      return;
    }

    if (code === "KeyM" && !repeat) {
      toggleMute();
      return;
    }

    if (paused) return;

    if (state === "ready" || state === "gameover") {
      const canStart =
        state === "ready" ||
        performance.now() - gameOverAt >= GAMEOVER_RESTART_DELAY;
      // Este Espacio solo empieza: no muda
      if (code === "Space" && !repeat && canStart) startGame();
      return;
    }

    if (Object.hasOwn(DIRECTION_KEYS, code)) {
      queueTurn(snake, DIRECTION_KEYS[code]);
    } else if (code === "Space" && !repeat) {
      shed();
      emitStats();
    }
  }

  function onKeyDown(e: KeyboardEvent) {
    // Con el foco en un campo o botón, la tecla actúa sobre él
    if (isInteractive(e.target)) return;
    // Los atajos del navegador no son jugadas
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (state !== "gameover" && SCROLL_KEYS.has(e.code)) e.preventDefault();
    handleKey(e.code, true, e.repeat);
  }

  /** Los giros pendientes no sobreviven a una pausa ni a perder el foco. */
  function clearTurns() {
    snake.turns = [];
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("blur", clearTurns);

  // ── Arranque ────────────────────────────────────────────────────────────────

  // Tablero de fondo tras la pantalla de inicio
  core = pickCore(snake, remains);
  emitStats();
  callbacks.onPhase("ready");
  rafId = requestAnimationFrame(loop);

  return {
    start: startGame,

    // Botones táctiles: no pasan por el foco ni por `INTERACTIVE`
    input(key, down) {
      handleKey(key, down, false);
    },

    setPaused(value) {
      paused = value;
      clearTurns();
      lastTime = null;
      if (value) audio?.suspend().catch(() => {});
      else if (audio) wakeAudio();
    },

    end() {
      if (state !== "playing") return;
      paused = false;
      if (audio) wakeAudio();
      gameOver();
    },

    setSkin(skin) {
      palette = SNAKE_SKINS[skin];
    },

    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("blur", clearTurns);
      audio?.close().catch(() => {});
      audio = null;
    },
  };
}
