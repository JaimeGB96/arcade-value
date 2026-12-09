// Motor de Reactor: estado, entrada, dibujo, sonido y bucle.
// No importa React: el estado vive dentro de cada instancia y se avisa por callbacks.

import {
  DEFAULT_SKIN,
  type GameCallbacks,
  type GameEngine,
  type GameStats,
  type Skin,
  type SkinOptions,
} from "../types";
import { REACTOR_SKINS } from "./skins";
import {
  BALL_RADIUS,
  CENTER_X,
  CENTER_Y,
  CORE_HITS,
  CORE_RADIUS,
  LEVEL_CLEAR_TIME,
  LOST_RADIUS,
  MAX_COMBO,
  MAX_LIVES,
  MAX_SUBSTEP,
  ORBIT_RADIUS,
  PADDLE_SPEED,
  PADDLE_THICKNESS,
  SLOW_TIME,
  START_LIVES,
  WIDE_TIME,
  addScore,
  applyCapsule,
  bounceOnPaddle,
  collideBall,
  corePoints,
  createEffects,
  createRings,
  currentBallSpeed,
  dropCapsule,
  hitPlate,
  isBallLost,
  moveCapsule,
  normalizeAngle,
  paddleArc,
  plateSpan,
  plateStart,
  polarToPoint,
  rotateRings,
  scoreBreaks,
  stickToPaddle,
  tickEffects,
  type Ball,
  type BrokenPlate,
  type Capsule,
  type CapsuleKind,
  type Plate,
  type Ring,
} from "./entities";

// Coordenadas lógicas
const WIDTH = 800;
const HEIGHT = 600;
const LEFT_PANEL_X = 66;
const RIGHT_PANEL_X = WIDTH - LEFT_PANEL_X;

const CAPSULE_LETTERS: Record<CapsuleKind, string> = {
  wide: "A",
  slow: "L",
  life: "V",
};

const START_ANGLE = Math.PI / 2; // la paleta empieza abajo
const TRAIL_LENGTH = 6;
const FLASH_TIME = 0.25;

// Estado interno: `clearing` es la animación entre el núcleo roto y el nivel siguiente
type State = "ready" | "playing" | "clearing" | "gameover";

/** Resto luminoso de una placa recién rota. */
type Flash = {
  inner: number;
  outer: number;
  start: number;
  span: number;
  color: string;
  time: number;
};

const GAMEOVER_RESTART_DELAY = 1000; // ms sin reinicio con Espacio tras el fin
const SCROLL_KEYS = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Space",
]);
const INTERACTIVE = 'input, textarea, select, button, [contenteditable="true"]';
const VOLUME = 0.12;

export type ReactorEngine = GameEngine & { setSkin: (skin: Skin) => void };

export function createReactorEngine(
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
  options: SkinOptions = {},
): ReactorEngine {
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d")!;

  // ── Estado de esta instancia ────────────────────────────────────────────────

  let palette = REACTOR_SKINS[options.skin ?? DEFAULT_SKIN];
  /** Radio de brillo según la skin (0 = sin brillo). */
  const glow = (blur: number) => blur * palette.glow;

  let rings: Ring[] = [];
  const ball: Ball = { x: 0, y: 0, dx: 0, dy: 0 };
  let stuck = true; // pelota pegada a la paleta
  let paddle = START_ANGLE;
  let capsule: Capsule | null = null;
  let effects = createEffects();
  let combo = 0;
  let coreHits = 0;
  let score = 0;
  let lives = START_LIVES;
  let level = 1;
  let state: State = "ready";
  let clearTimer = 0;
  let clock = 0; // segundos de juego, para las animaciones
  let trail: { x: number; y: number }[] = [];
  let flashes: Flash[] = [];
  let leftHeld = false;
  let rightHeld = false;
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
    paddle: () => tone("triangle", 220, 330, 0.08),
    // Un semitono y medio más agudo por cada paso del combo
    plate: (step: number) => {
      const pitch = 2 ** ((Math.min(step, MAX_COMBO) - 1) / 8);
      tone("square", 440 * pitch, 660 * pitch, 0.07);
    },
    // Estallido grave: dos ondas ásperas que se hunden
    explosion: () => {
      tone("sawtooth", 420, 40, 0.35);
      tone("square", 130, 35, 0.3, 0.03);
    },
    capsule: () => {
      [523, 784, 1047].forEach((note, i) =>
        tone("sine", note, note, 0.1, i * 0.06),
      );
    },
    // Sobrecarga que sube mientras la onda barre el tablero
    core: () => {
      tone("sawtooth", 110, 880, 0.8);
      tone("triangle", 220, 1760, 0.8, 0.12);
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

  /** Pelota a la paleta, sin combo, cápsulas ni efectos. */
  function resetBall() {
    stuck = true;
    combo = 0;
    capsule = null;
    effects = createEffects();
    trail = [];
    stickToPaddle(ball, paddle);
  }

  function startLevel(next: number) {
    level = next;
    rings = createRings(level);
    coreHits = 0;
    flashes = [];
    state = "playing";
    resetBall();
  }

  function resetWorld() {
    score = 0;
    lives = START_LIVES;
    paddle = START_ANGLE;
    clock = 0;
    leftHeld = false;
    rightHeld = false;
    startLevel(1);
  }

  function gameOver() {
    state = "gameover";
    gameOverAt = performance.now();
    leftHeld = false;
    rightHeld = false;
    sounds.gameOver();
    emitStats(); // el modal se abre ya con la puntuación final
    callbacks.onPhase("gameover");
  }

  function startGame() {
    resetWorld();
    paused = false;
    if (audio) wakeAudio();
    lastTime = null;
    callbacks.onPhase("playing");
    emitStats();
  }

  function loseLife() {
    lives--;
    resetBall();
    if (lives <= 0) gameOver();
    else sounds.life();
  }

  function breakPlates(broken: BrokenPlate[]) {
    if (!broken.length) return; // una blindada que solo se agrieta
    ({ score, combo } = scoreBreaks(score, combo, broken.length, level));
    if (broken.some(({ plate }) => plate.kind === "explosive"))
      sounds.explosion();
    else sounds.plate(combo);
    for (const { ring, index, plate } of broken) {
      const { inner, outer } = rings[ring];
      flashes.push({
        inner,
        outer,
        start: plateStart(rings[ring], index),
        span: plateSpan(rings[ring]),
        color: palette.plates[plate.kind],
        time: FLASH_TIME,
      });
      capsule ??= dropCapsule(rings[ring], index, false);
    }
  }

  function hitCore() {
    coreHits++;
    if (coreHits < CORE_HITS) return;
    score = addScore(score, corePoints(level));
    sounds.core();
    state = "clearing";
    clearTimer = LEVEL_CLEAR_TIME;
    capsule = null;
    effects = createEffects();
    trail = [];
  }

  // ── Update ──────────────────────────────────────────────────────────────────

  function movePaddle(dt: number) {
    const direction = Number(rightHeld) - Number(leftHeld);
    paddle = normalizeAngle(paddle + direction * PADDLE_SPEED * dt);
  }

  /** Avanza la pelota en subpasos cortos para que no atraviese nada. */
  function moveBall(dt: number) {
    const speed = currentBallSpeed(level, effects);
    const steps = Math.max(1, Math.ceil((speed * dt) / MAX_SUBSTEP));
    const step = dt / steps;

    for (let i = 0; i < steps; i++) {
      movePaddle(step);
      rotateRings(rings, level, step);
      ball.x += ball.dx * speed * step;
      ball.y += ball.dy * speed * step;

      if (bounceOnPaddle(ball, paddle, paddleArc(effects))) {
        combo = 0;
        sounds.paddle();
      }

      const hit = collideBall(ball, rings);
      if (hit?.type === "plate")
        breakPlates(hitPlate(rings, hit.ring, hit.index));
      else if (hit?.type === "core") {
        hitCore();
        if (state !== "playing") return;
      }

      if (isBallLost(ball)) {
        loseLife();
        return;
      }
    }

    trail.push({ x: ball.x, y: ball.y });
    if (trail.length > TRAIL_LENGTH) trail.shift();
  }

  function updateCapsule(dt: number) {
    if (!capsule) return;
    const result = moveCapsule(capsule, dt, paddle, paddleArc(effects));
    if (result === "flying") return;
    if (result === "caught") {
      lives = applyCapsule(capsule.kind, effects, lives);
      sounds.capsule();
    }
    capsule = null;
  }

  function update(dt: number) {
    if (state !== "playing" && state !== "clearing") return;
    clock += dt;
    for (const flash of flashes) flash.time -= dt;
    flashes = flashes.filter((flash) => flash.time > 0);

    if (state === "clearing") {
      movePaddle(dt);
      clearTimer -= dt;
      if (clearTimer <= 0) startLevel(level + 1);
      return;
    }

    if (stuck) {
      movePaddle(dt);
      rotateRings(rings, level, dt);
      stickToPaddle(ball, paddle);
      return;
    }

    tickEffects(effects, dt);
    moveBall(dt);
    // Si la pelota se ha perdido o el núcleo ha caído, ya no hay cápsula
    updateCapsule(dt);
  }

  // ── Draw ────────────────────────────────────────────────────────────────────

  /** Sector de anillo con una separación de `gap` px entre vecinas. */
  function sectorPath(
    inner: number,
    outer: number,
    start: number,
    span: number,
    gap = 1.5,
  ) {
    const innerGap = gap / inner;
    const outerGap = gap / outer;
    ctx.beginPath();
    ctx.arc(
      CENTER_X,
      CENTER_Y,
      outer,
      start + outerGap,
      start + span - outerGap,
    );
    ctx.arc(
      CENTER_X,
      CENTER_Y,
      inner,
      start + span - innerGap,
      start + innerGap,
      true,
    );
    ctx.closePath();
  }

  function drawPlate(ring: Ring, index: number, plate: Plate) {
    const start = plateStart(ring, index);
    const span = plateSpan(ring);
    const middle = (ring.inner + ring.outer) / 2;

    const color = palette.plates[plate.kind];
    const baseAlpha = ctx.globalAlpha;
    sectorPath(ring.inner, ring.outer, start, span);
    ctx.fillStyle = color;
    ctx.globalAlpha = baseAlpha * palette.fillAlpha;
    ctx.fill();
    ctx.globalAlpha = baseAlpha;
    if (palette.outline) {
      ctx.strokeStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = glow(8);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    if (plate.kind === "armored") {
      // Doble borde: una segunda chapa remachada dentro
      sectorPath(ring.inner + 4, ring.outer - 4, start, span, 5.5);
      ctx.strokeStyle = palette.armoredEdge;
      ctx.lineWidth = 2;
      ctx.stroke();
      if (plate.hits === 1) {
        // Grieta en zigzag de cara a cara
        ctx.beginPath();
        [0.5, 0.36, 0.62, 0.44, 0.54].forEach((at, i) => {
          const radius = ring.inner + ((ring.outer - ring.inner) * i) / 4;
          const point = polarToPoint(start + span * at, radius);
          if (i === 0) ctx.moveTo(point.x, point.y);
          else ctx.lineTo(point.x, point.y);
        });
        ctx.strokeStyle = palette.crack;
        ctx.stroke();
      }
    } else if (plate.kind === "explosive") {
      const point = polarToPoint(start + span / 2, middle);
      ctx.fillStyle = palette.mark;
      drawDot(point.x, point.y, 5);
    }
  }

  function drawRings(alpha: number) {
    ctx.save();
    ctx.globalAlpha = alpha;
    for (const ring of rings)
      ring.plates.forEach((plate, index) => {
        if (plate) drawPlate(ring, index, plate);
      });
    ctx.restore();
  }

  function drawFlashes() {
    ctx.save();
    for (const { inner, outer, start, span, color, time } of flashes) {
      const left = time / FLASH_TIME;
      const swell = (1 - left) * 6;
      ctx.globalAlpha = left * 0.8;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      sectorPath(inner - swell, outer + swell, start, span);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawOrbit() {
    ctx.save();
    ctx.strokeStyle = palette.orbit;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 8]);
    ctx.beginPath();
    ctx.arc(CENTER_X, CENTER_Y, ORBIT_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  /** Esfera rodeada de arcos de contención: uno menos por cada golpe. */
  function drawCore() {
    const arcs = CORE_HITS - coreHits;
    if (arcs <= 0) return;
    // Cuanto más dañado, más deprisa late
    const pulse = 0.5 + 0.5 * Math.sin(clock * (3 + coreHits * 5));

    ctx.save();
    ctx.shadowColor = palette.core;
    ctx.shadowBlur = glow(12 + pulse * 14);
    ctx.fillStyle = palette.core;
    drawDot(CENTER_X, CENTER_Y, 15 + pulse * 3);

    ctx.strokeStyle = palette.core;
    ctx.lineWidth = 5;
    for (let i = 0; i < CORE_HITS; i++) {
      const start = clock * 0.8 + (i * Math.PI * 2) / CORE_HITS;
      ctx.globalAlpha = i < arcs ? 1 : 0.15;
      ctx.shadowBlur = i < arcs ? glow(8) : 0;
      ctx.beginPath();
      ctx.arc(
        CENTER_X,
        CENTER_Y,
        CORE_RADIUS - 2.5,
        start + 0.2,
        start + (Math.PI * 2) / CORE_HITS - 0.2,
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Onda que barre el tablero al destruir el núcleo. */
  function drawShockwave(progress: number) {
    ctx.save();
    ctx.strokeStyle = palette.core;
    ctx.shadowColor = palette.core;
    ctx.shadowBlur = glow(24);
    for (const delay of [0, 0.18]) {
      const t = Math.min(1, Math.max(0, (progress - delay) / (1 - delay)));
      if (t === 0 || t === 1) continue;
      const eased = 1 - (1 - t) ** 3;
      ctx.globalAlpha = 1 - t;
      ctx.lineWidth = 2 + 14 * (1 - t);
      ctx.beginPath();
      ctx.arc(
        CENTER_X,
        CENTER_Y,
        CORE_RADIUS + eased * (LOST_RADIUS - CORE_RADIUS),
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPaddle() {
    const arc = paddleArc(effects);
    ctx.save();
    ctx.strokeStyle = palette.hud;
    ctx.shadowColor = palette.hud;
    ctx.shadowBlur = glow(14);
    ctx.lineWidth = PADDLE_THICKNESS;
    ctx.beginPath();
    ctx.arc(
      CENTER_X,
      CENTER_Y,
      ORBIT_RADIUS,
      paddle - arc / 2,
      paddle + arc / 2,
    );
    ctx.stroke();
    // Marca del centro: ahí la pelota sale recta
    ctx.shadowBlur = 0;
    ctx.strokeStyle = palette.mark;
    ctx.beginPath();
    ctx.arc(CENTER_X, CENTER_Y, ORBIT_RADIUS, paddle - 0.006, paddle + 0.006);
    ctx.stroke();
    ctx.restore();
  }

  /** Punto redondo, o cuadrado si la skin es de bloques. */
  function drawDot(x: number, y: number, radius: number) {
    if (palette.blocky) {
      ctx.fillRect(
        Math.round(x - radius),
        Math.round(y - radius),
        radius * 2,
        radius * 2,
      );
      return;
    }
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBall() {
    ctx.save();
    ctx.fillStyle = palette.ball;
    trail.slice(0, -1).forEach((point, i) => {
      const age = (i + 1) / trail.length;
      ctx.globalAlpha = age * 0.35;
      drawDot(point.x, point.y, BALL_RADIUS * age);
    });
    ctx.globalAlpha = 1;
    ctx.shadowColor = palette.ball;
    ctx.shadowBlur = glow(10);
    drawDot(ball.x, ball.y, BALL_RADIUS);
    ctx.restore();
  }

  function drawCapsule() {
    if (!capsule) return;
    const { x, y } = polarToPoint(capsule.angle, capsule.radius);
    ctx.save();
    ctx.fillStyle = palette.core;
    ctx.shadowColor = palette.core;
    ctx.shadowBlur = glow(12);
    drawDot(x, y, 11);
    ctx.shadowBlur = 0;
    ctx.fillStyle = palette.capsuleText;
    ctx.font = "bold 15px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(CAPSULE_LETTERS[capsule.kind], x, y + 1);
    ctx.restore();
  }

  function drawLabel(text: string, x: number, y: number) {
    ctx.fillStyle = palette.hudDim;
    ctx.font = "14px monospace";
    ctx.fillText(text, x, y);
  }

  function drawValue(text: string, x: number, y: number) {
    ctx.fillStyle = palette.hud;
    ctx.font = "bold 26px monospace";
    ctx.fillText(text, x, y);
  }

  /** Nombre del efecto con los segundos y la barra que se vacía. */
  function drawEffect(name: string, left: number, total: number, y: number) {
    drawLabel(`${name} ${Math.ceil(left)}s`, RIGHT_PANEL_X, y);
    ctx.fillStyle = palette.effectBar;
    ctx.fillRect(RIGHT_PANEL_X - 40, y + 8, 80, 6);
    ctx.fillStyle = palette.core;
    ctx.fillRect(RIGHT_PANEL_X - 40, y + 8, (80 * left) / total, 6);
  }

  function drawHUD() {
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";

    drawLabel("PUNTOS", LEFT_PANEL_X, 52);
    drawValue(String(score), LEFT_PANEL_X, 82);
    drawLabel("NIVEL", LEFT_PANEL_X, 134);
    drawValue(String(level).padStart(2, "0"), LEFT_PANEL_X, 164);

    drawLabel("VIDAS", LEFT_PANEL_X, HEIGHT - 66);
    for (let i = 0; i < MAX_LIVES; i++) {
      ctx.fillStyle = i < lives ? palette.ball : palette.lifeOff;
      drawDot(LEFT_PANEL_X + (i - 2) * 20, HEIGHT - 44, BALL_RADIUS);
    }

    drawLabel("COMBO", RIGHT_PANEL_X, 52);
    ctx.save();
    if (combo === 0) ctx.globalAlpha = 0.35;
    drawValue(`x${Math.min(combo, MAX_COMBO)}`, RIGHT_PANEL_X, 82);
    ctx.restore();

    let y = 134;
    if (effects.wide > 0) {
      drawEffect("ANCHA", effects.wide, WIDE_TIME, y);
      y += 42;
    }
    if (effects.slow > 0) drawEffect("LENTA", effects.slow, SLOW_TIME, y);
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

  function drawMuted() {
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    drawLabel("SONIDO OFF", RIGHT_PANEL_X, HEIGHT - 40);
  }

  function draw() {
    ctx.fillStyle = palette.background;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Avance de la animación de nivel superado, de 0 a 1
    const progress =
      state === "clearing" ? 1 - clearTimer / LEVEL_CLEAR_TIME : 0;

    drawOrbit();
    drawRings(1 - progress);
    drawFlashes();
    drawCore();
    drawCapsule();
    drawPaddle();
    if (state === "clearing") drawShockwave(progress);
    else drawBall();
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
    if (!down) {
      if (code === "ArrowLeft") leftHeld = false;
      else if (code === "ArrowRight") rightHeld = false;
      return;
    }
    wakeAudio();

    if ((code === "KeyP" || code === "Escape") && !repeat) {
      if (state === "playing" || state === "clearing")
        callbacks.onPauseToggle();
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
      // Este Espacio solo empieza: la pelota sigue pegada
      if (code === "Space" && !repeat && canStart) startGame();
      return;
    }

    if (code === "ArrowLeft") leftHeld = true;
    else if (code === "ArrowRight") rightHeld = true;
    else if (code === "Space" && !repeat && state === "playing" && stuck) {
      stickToPaddle(ball, paddle);
      stuck = false;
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

  function onKeyUp(e: KeyboardEvent) {
    handleKey(e.code, false, false);
  }

  function releaseKeys() {
    leftHeld = false;
    rightHeld = false;
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", releaseKeys);

  // ── Arranque ────────────────────────────────────────────────────────────────

  // Tablero del nivel 1 de fondo tras la pantalla de inicio
  rings = createRings(1);
  stickToPaddle(ball, paddle);
  emitStats();
  callbacks.onPhase("ready");
  rafId = requestAnimationFrame(loop);

  return {
    start: startGame,

    setSkin(skin) {
      palette = REACTOR_SKINS[skin];
    },

    // Botones táctiles: no pasan por el foco ni por `INTERACTIVE`
    input(key, down) {
      handleKey(key, down, false);
    },

    setPaused(value) {
      paused = value;
      releaseKeys();
      lastTime = null;
      if (value) audio?.suspend().catch(() => {});
      else if (audio) wakeAudio();
    },

    end() {
      if (state !== "playing" && state !== "clearing") return;
      paused = false;
      if (audio) wakeAudio();
      gameOver();
    },

    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", releaseKeys);
      audio?.close().catch(() => {});
      audio = null;
    },
  };
}
