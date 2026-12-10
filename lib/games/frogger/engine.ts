// Motor de Frogger: estado, entrada, dibujo y bucle.
// No importa React: el estado vive dentro de cada instancia y se avisa por callbacks.

import {
  DEFAULT_SKIN,
  type GameCallbacks,
  type GameEngine,
  type GameKey,
  type GameStats,
  type Skin,
  type SkinOptions,
} from "../types";
import {
  CANVAS_H,
  CANVAS_W,
  CELL,
  COLS,
  GOAL_COLS,
  GOAL_WIDTH,
  HOP_TIME,
  MAX_SCORE,
  POINTS_GOAL,
  POINTS_ROUND,
  POINTS_ROW,
  POINTS_SECOND,
  ROWS,
  ROW_GOALS,
  ROW_RIVER_BOT,
  ROW_RIVER_TOP,
  ROW_ROAD_BOT,
  ROW_ROAD_TOP,
  ROW_SAFE_MID,
  ROW_START,
  START_COL,
  START_LIVES,
  buildLanes,
  getSupport,
  isRiverRow,
  isSubmerged,
  roundTime,
  wrapCol,
  type Direction,
  type Entity,
  type Frog,
  type Lane,
} from "./entities";
import { FROGGER_SKINS } from "./skins";

type State = "ready" | "playing" | "gameover";

const GAMEOVER_RESTART_DELAY = 1000; // ms sin reinicio con Espacio tras el fin
const INTERACTIVE = 'input, textarea, select, button, [contenteditable="true"]';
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
};
const STEPS: Record<Direction, [col: number, row: number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};
// El dibujo de la rana mira hacia arriba y se gira (en vueltas de π)
const ANGLES: Record<Direction, number> = {
  up: 0,
  right: 0.5,
  down: 1,
  left: 1.5,
};

export type FroggerEngine = GameEngine & { setSkin: (skin: Skin) => void };

export function createFroggerEngine(
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
  options: SkinOptions = {},
): FroggerEngine {
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext("2d")!;

  // ── Estado de esta instancia ────────────────────────────────────────────────

  let palette = FROGGER_SKINS[options.skin ?? DEFAULT_SKIN];
  let lanes: Lane[] = buildLanes(1);
  let frog: Frog = createFrog();
  let goals: boolean[] = GOAL_COLS.map(() => false);
  let score = 0;
  let lives = START_LIVES;
  let level = 1;
  let timeLeft = roundTime(1);
  let bestRow = ROW_START; // fila más alta alcanzada en la ronda
  let pendingDir: Direction | null = null;
  let state: State = "ready";
  let clock = 0; // segundos, para el ciclo de las tortugas
  let gameOverAt = 0;
  let paused = false;
  let destroyed = false;
  let rafId = 0;
  let lastTime: number | null = null;
  let lastStats: GameStats | null = null;

  function createFrog(): Frog {
    return {
      col: START_COL,
      row: ROW_START,
      facing: "up",
      animating: false,
      animT: 0,
      targetCol: START_COL,
      targetRow: ROW_START,
    };
  }

  // ── Partida ─────────────────────────────────────────────────────────────────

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

  function resetWorld() {
    score = 0;
    lives = START_LIVES;
    level = 1;
    lanes = buildLanes(level);
    goals = GOAL_COLS.map(() => false);
    bestRow = ROW_START;
    respawn();
    clock = 0;
  }

  /** Rana nueva en la salida, con el tiempo completo. */
  function respawn() {
    frog = createFrog();
    timeLeft = roundTime(level);
    pendingDir = null;
  }

  function gameOver() {
    state = "gameover";
    gameOverAt = performance.now();
    pendingDir = null;
    emitStats(); // el modal se abre ya con la puntuación final
    callbacks.onPhase("gameover");
  }

  function startGame() {
    resetWorld();
    state = "playing";
    paused = false;
    lastTime = null;
    callbacks.onPhase("playing");
    emitStats();
  }

  // ── Reglas ──────────────────────────────────────────────────────────────────

  function addScore(points: number) {
    score = Math.min(MAX_SCORE, score + points);
  }

  function killFrog() {
    lives--;
    // En el fin de partida la rana se queda donde murió
    if (lives <= 0) return gameOver();
    respawn();
  }

  /** Puntos por las filas pisadas por primera vez en la ronda. */
  function scoreAdvance() {
    if (frog.row >= bestRow) return;
    addScore(POINTS_ROW * (bestRow - frog.row));
    bestRow = frog.row;
  }

  function completeRound() {
    addScore(POINTS_ROUND);
    level++;
    lanes = buildLanes(level);
    goals = GOAL_COLS.map(() => false);
    bestRow = ROW_START;
  }

  /** Llegada a la fila de las bocas: ocupa una libre o muere. */
  function reachGoal() {
    const center = frog.col + 0.5;
    const goal = GOAL_COLS.findIndex(
      (col) => center >= col && center < col + GOAL_WIDTH,
    );
    if (goal === -1 || goals[goal]) return killFrog();
    goals[goal] = true;
    scoreAdvance();
    addScore(POINTS_GOAL + POINTS_SECOND * Math.floor(timeLeft));
    if (goals.every(Boolean)) completeRound();
    respawn();
  }

  /** Atropello: también a mitad de un salto, en la casilla más cercana. */
  function isRunOver() {
    const t = frog.animating ? Math.min(1, frog.animT / HOP_TIME) : 0;
    const row = Math.round(frog.row + (frog.targetRow - frog.row) * t);
    if (row < ROW_ROAD_TOP || row > ROW_ROAD_BOT) return false;
    const col =
      frog.col +
      (frog.targetCol - (frog.animating ? frog.col : frog.targetCol)) * t;
    const lane = lanes.find((l) => l.row === row)!;
    // La rana ocupa algo menos que su celda: un roce no mata
    return lane.entities.some(
      (e) => col + 0.8 > e.col && col + 0.2 < e.col + e.width,
    );
  }

  function checkFrog() {
    if (isRunOver()) return killFrog();
    // En el aire no hay agua que valga
    if (frog.animating) return;
    if (frog.row === ROW_GOALS) return reachGoal();
    if (isRiverRow(frog.row)) {
      const center = frog.col + 0.5;
      if (center < 0 || center > COLS || !getSupport(frog, lanes)) {
        return killFrog();
      }
    }
    scoreAdvance();
  }

  // ── Update ──────────────────────────────────────────────────────────────────

  /** Celdas que avanza un carril en `dt` segundos (con signo). */
  const drift = (lane: Lane, dt: number) =>
    (lane.dir * lane.speed * 60 * dt) / CELL;

  function updateLanes(dt: number) {
    for (const lane of lanes) {
      for (const entity of lane.entities) {
        entity.col = wrapCol(entity.col + drift(lane, dt), lane.period);
        if (entity.type === "turtle") {
          entity.submerged = isSubmerged(entity.phase, clock);
        }
      }
    }
  }

  /** La rana sobre un tronco o unas tortugas viaja con ellos. */
  function carryFrog(dt: number) {
    if (!isRiverRow(frog.row) || !getSupport(frog, lanes)) return;
    // Un salto lateral se hace sobre el apoyo; uno vertical ya lo ha dejado
    if (frog.animating && frog.targetRow !== frog.row) return;
    const lane = lanes.find((l) => l.row === frog.row)!;
    frog.col += drift(lane, dt);
    if (frog.animating) frog.targetCol += drift(lane, dt);
  }

  function startHop(dir: Direction) {
    const [dx, dy] = STEPS[dir];
    const row = Math.min(ROW_START, Math.max(ROW_GOALS, frog.row + dy));
    let col = frog.col + dx;
    if (dx !== 0 && (col < 0 || col > COLS - 1)) col = frog.col;
    // Fuera del río la rana vuelve a la cuadrícula
    if (!isRiverRow(row) && row !== ROW_GOALS) {
      col = Math.min(COLS - 1, Math.max(0, Math.round(col)));
    }
    frog.facing = dir;
    if (row === frog.row && col === frog.col) return;
    frog.animating = true;
    frog.animT = 0;
    frog.targetCol = col;
    frog.targetRow = row;
  }

  function updateFrog(dt: number) {
    if (!frog.animating && pendingDir) {
      startHop(pendingDir);
      pendingDir = null;
    }
    carryFrog(dt);
    if (!frog.animating) return;
    frog.animT += dt;
    if (frog.animT >= HOP_TIME) {
      frog.col = frog.targetCol;
      frog.row = frog.targetRow;
      frog.animating = false;
    }
  }

  function update(dt: number) {
    clock += dt;
    if (state === "playing") updateFrog(dt);
    updateLanes(dt);
    if (state !== "playing") return;
    timeLeft = Math.max(0, timeLeft - dt);
    // Con la rana y los carriles ya movidos: se juzga lo que se va a dibujar
    checkFrog();
    if (state === "playing" && timeLeft === 0) killFrog();
  }

  // ── Draw ────────────────────────────────────────────────────────────────────

  /** Brillo de la skin; sin efecto si no tiene. */
  function glow(color: string) {
    if (!palette.glow) return;
    ctx.shadowColor = color;
    ctx.shadowBlur = palette.glow;
  }

  function noGlow() {
    ctx.shadowBlur = 0;
  }

  /** Rellena el trazado actual; con `outline`, relleno tenue y trazo fino. */
  function paint(color: string) {
    ctx.fillStyle = color;
    if (!palette.outline) return ctx.fill();
    ctx.globalAlpha = 0.28;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    glow(color);
    ctx.stroke();
    noGlow();
  }

  /** Rectángulo redondeado, o recto en las skins de bloque. */
  function box(x: number, y: number, w: number, h: number, radius: number) {
    ctx.beginPath();
    if (palette.blocky) ctx.rect(x, y, w, h);
    else ctx.roundRect(x, y, w, h, radius);
  }

  function drawBackground() {
    const band = (from: number, to: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, from * CELL, CANVAS_W, (to - from + 1) * CELL);
    };
    band(ROW_GOALS, ROW_GOALS, palette.goalRow);
    band(ROW_RIVER_TOP, ROW_RIVER_BOT, palette.river);
    band(ROW_SAFE_MID, ROW_SAFE_MID, palette.safe);
    band(ROW_SAFE_MID + 1, ROW_START - 1, palette.road);
    band(ROW_START, ROWS - 1, palette.safe);

    // Líneas discontinuas entre carriles
    ctx.fillStyle = palette.roadLine;
    for (let row = ROW_SAFE_MID + 2; row < ROW_START; row++) {
      for (let x = 8; x < CANVAS_W; x += CELL) {
        ctx.fillRect(x, row * CELL - 1, 22, 2);
      }
    }
  }

  function drawGoals() {
    GOAL_COLS.forEach((col, i) => {
      const x = col * CELL;
      const width = GOAL_WIDTH * CELL;
      // La franja superior queda libre para el HUD
      ctx.fillStyle = palette.goal;
      ctx.fillRect(x, 19, width, CELL - 19);
      ctx.strokeStyle = palette.goalBorder;
      ctx.lineWidth = 2;
      glow(palette.goalBorder);
      ctx.strokeRect(x + 1, 20, width - 2, CELL - 21);
      noGlow();
      if (goals[i]) drawFrogShape(x + width / 2, 30, "up", false, 0.65);
    });
  }

  function drawWheels(x: number, y: number, width: number) {
    const dot = (cx: number, cy: number, radius: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      if (palette.blocky) {
        ctx.rect(cx - radius, cy - radius, radius * 2, radius * 2);
      } else {
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      }
      ctx.fill();
    };
    for (const wx of [x + 9, x + width - 9]) {
      for (const wy of [y + 8, y + CELL - 8]) {
        dot(wx, wy, 5, palette.wheel);
        dot(wx, wy, 2, palette.wheelHub);
      }
    }
  }

  function drawCar(entity: Entity, x: number, y: number, dir: 1 | -1) {
    const width = entity.width * CELL;
    drawWheels(x, y, width);
    box(x + 2, y + 9, width - 4, CELL - 18, 7);
    paint(palette.cars[entity.variant]);
    // Parabrisas en el lado hacia el que avanza
    ctx.fillStyle = palette.glass;
    ctx.fillRect(x + width / 2 + dir * 7 - 4, y + 12, 8, CELL - 24);
  }

  function drawTruck(entity: Entity, x: number, y: number, dir: 1 | -1) {
    const width = entity.width * CELL;
    const cab = 24;
    const cabX = dir === 1 ? x + width - cab - 2 : x + 2;
    const cargoX = dir === 1 ? x + 2 : x + cab + 6;
    drawWheels(x, y, width);
    ctx.beginPath();
    ctx.rect(cargoX, y + 7, width - cab - 8, CELL - 14);
    paint(palette.truck);
    box(cabX, y + 9, cab, CELL - 18, 6);
    paint(palette.cab);
    ctx.fillStyle = palette.glass;
    ctx.fillRect(cabX + (dir === 1 ? cab - 9 : 3), y + 12, 6, CELL - 24);
  }

  function drawLog(entity: Entity, x: number, y: number) {
    const width = entity.width * CELL;
    box(x + 1, y + 6, width - 2, CELL - 12, 10);
    paint(palette.log);
    ctx.fillStyle = palette.logLine;
    for (let lx = x + 14; lx < x + width - 24; lx += 30) {
      ctx.fillRect(lx, y + 13, 18, 2);
      ctx.fillRect(lx + 9, y + 25, 18, 2);
    }
    ctx.beginPath();
    if (palette.blocky) ctx.rect(x + width - 13, y + 10, 10, CELL - 20);
    else ctx.ellipse(x + width - 9, y + CELL / 2, 6, 11, 0, 0, Math.PI * 2);
    paint(palette.logEnd);
  }

  /** Tortuga de bloque: caparazón escalonado, cabeza y manchas cuadradas. */
  function drawBlockTurtle(cx: number, cy: number, dir: 1 | -1) {
    ctx.fillStyle = palette.turtle;
    ctx.fillRect(cx - 14, cy - 9, 28, 18);
    ctx.fillRect(cx - 9, cy - 14, 18, 28);
    ctx.fillRect(cx + dir * 17 - 4, cy - 4, 8, 8); // cabeza
    ctx.fillStyle = palette.shell;
    ctx.fillRect(cx - 4, cy - 4, 8, 8);
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        ctx.fillRect(cx + sx * 8 - 2, cy + sy * 8 - 2, 4, 4);
      }
    }
  }

  function drawTurtles(entity: Entity, x: number, y: number, dir: 1 | -1) {
    const cy = y + CELL / 2;
    for (let i = 0; i < entity.width; i++) {
      const cx = x + i * CELL + CELL / 2;
      if (entity.submerged) {
        ctx.strokeStyle = palette.sunk;
        ctx.lineWidth = 2;
        if (palette.blocky) {
          ctx.setLineDash([4, 4]);
          ctx.strokeRect(cx - 12, cy - 12, 24, 24);
          ctx.setLineDash([]);
        } else {
          ctx.beginPath();
          ctx.arc(cx, cy, 14, 0, Math.PI * 2);
          ctx.stroke();
        }
        continue;
      }
      if (palette.blocky) {
        drawBlockTurtle(cx, cy, dir);
        continue;
      }
      ctx.beginPath();
      ctx.arc(cx + dir * 15, cy, 5, 0, Math.PI * 2); // cabeza
      ctx.arc(cx, cy, 15, 0, Math.PI * 2);
      paint(palette.turtle);
      // Escamas: un hexágono central y sus radios
      ctx.strokeStyle = palette.shell;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let k = 0; k <= 6; k++) {
        const a = (k * Math.PI) / 3;
        ctx.lineTo(cx + 7 * Math.cos(a), cy + 7 * Math.sin(a));
      }
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        ctx.moveTo(cx + 7 * Math.cos(a), cy + 7 * Math.sin(a));
        ctx.lineTo(cx + 14 * Math.cos(a), cy + 14 * Math.sin(a));
      }
      ctx.stroke();
    }
  }

  function drawLanes() {
    for (const lane of lanes) {
      const y = lane.row * CELL;
      for (const entity of lane.entities) {
        const x = entity.col * CELL;
        if (entity.type === "car") drawCar(entity, x, y, lane.dir);
        else if (entity.type === "truck") drawTruck(entity, x, y, lane.dir);
        else if (entity.type === "log") drawLog(entity, x, y);
        else drawTurtles(entity, x, y, lane.dir);
      }
    }
  }

  /** Rana de píxeles: patas y cuerpo de bloques, con borde para destacarla. */
  function drawBlockFrog(hopping: boolean) {
    const legs: [number, number, number, number][] = [];
    for (const side of [-1, 1]) {
      const at = (x: number, w: number) => (side === 1 ? x : -x - w);
      legs.push(
        [at(9, 8), hopping ? -16 : -11, 8, 5], // mano
        [at(9, 9), 5, 9, 5], // muslo
        [at(12, 6), 8, 6, hopping ? 12 : 7], // pie
      );
    }
    const body: [number, number, number, number][] = [
      [-11, -9, 22, 20],
      [-7, -13, 14, 28],
    ];
    const parts = [...legs, ...body];
    if (palette.frogEdge) {
      ctx.fillStyle = palette.frogEdge;
      for (const [x, y, w, h] of parts)
        ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    }
    ctx.fillStyle = palette.frog;
    for (const [x, y, w, h] of parts) ctx.fillRect(x, y, w, h);
    for (const side of [-1, 1]) {
      ctx.fillStyle = palette.eye;
      ctx.fillRect(side * 6 - 4, -13, 8, 8);
      ctx.fillStyle = palette.pupil;
      ctx.fillRect(side * 6 - 2, -12, 4, 4);
    }
  }

  function drawFrogShape(
    x: number,
    y: number,
    facing: Direction,
    hopping: boolean,
    scale = 1,
  ) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.rotate(ANGLES[facing] * Math.PI);

    if (palette.blocky) {
      drawBlockFrog(hopping);
      ctx.restore();
      return;
    }

    glow(palette.frog);
    // Patas: recogidas en reposo, estiradas durante el salto
    ctx.strokeStyle = palette.frogDark;
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    const reach = hopping ? 18 : 13;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 9, -5);
      ctx.lineTo(side * 16, hopping ? -15 : -8);
      ctx.moveTo(side * 9, 6);
      ctx.lineTo(side * 17, 9);
      ctx.lineTo(side * 12, reach);
      ctx.stroke();
    }

    ctx.fillStyle = palette.frog;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    noGlow();

    for (const side of [-1, 1]) {
      ctx.fillStyle = palette.eye;
      ctx.beginPath();
      ctx.arc(side * 6, -9, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = palette.pupil;
      ctx.beginPath();
      ctx.arc(side * 6, -10, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFrog() {
    const t = frog.animating ? Math.min(1, frog.animT / HOP_TIME) : 0;
    const col = frog.col + (frog.targetCol - frog.col) * t;
    const row = frog.row + (frog.targetRow - frog.row) * t;
    drawFrogShape(
      col * CELL + CELL / 2,
      row * CELL + CELL / 2,
      frog.facing,
      frog.animating,
    );
  }

  function drawHUD() {
    const ratio = timeLeft / roundTime(level);
    ctx.fillStyle =
      ratio > 0.5
        ? palette.timeOk
        : ratio > 0.25
          ? palette.timeLow
          : palette.timeOut;
    ctx.fillRect(0, 0, CANVAS_W * ratio, 3);

    ctx.fillStyle = palette.hud;
    ctx.font = "bold 16px monospace";
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    ctx.fillText(String(score), 8, 17);
    ctx.textAlign = "center";
    ctx.fillText(`NIVEL ${level}`, CANVAS_W / 2, 17);
    // Un icono por vida, alineados a la derecha
    for (let i = 0; i < lives; i++) {
      drawFrogShape(CANVAS_W - 14 - i * 20, 11, "up", false, 0.45);
    }
  }

  function drawGameOver() {
    ctx.fillStyle = palette.overlay;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = palette.hud;
    ctx.font = "bold 46px monospace";
    ctx.fillText("GAME OVER", CANVAS_W / 2, CANVAS_H / 2 - 18);
    ctx.font = "18px monospace";
    ctx.fillStyle = palette.hudDim;
    ctx.fillText(
      `PUNTAJE: ${score}   —   ESPACIO PARA REINICIAR`,
      CANVAS_W / 2,
      CANVAS_H / 2 + 22,
    );
  }

  function drawScanlines() {
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    for (let y = 0; y < CANVAS_H; y += 4) ctx.fillRect(0, y, CANVAS_W, 1);
  }

  function draw() {
    drawBackground();
    drawGoals();
    drawLanes();
    drawFrog();
    drawHUD();
    if (state === "gameover") drawGameOver();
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
    // Cada pulsación es un salto: mantener o soltar la tecla no hace nada
    if (!down || repeat) return;

    if (code === "KeyP" || code === "Escape") {
      if (state === "playing") callbacks.onPauseToggle();
      return;
    }

    if (paused) return;

    if (state !== "playing") {
      const canStart =
        state === "ready" ||
        performance.now() - gameOverAt >= GAMEOVER_RESTART_DELAY;
      if (code === "Space" && canStart) startGame();
      return;
    }

    // Solo se recuerda el último salto pedido
    if (Object.hasOwn(DIRECTION_KEYS, code)) pendingDir = DIRECTION_KEYS[code];
  }

  function onKeyDown(e: KeyboardEvent) {
    // Con el foco en un campo o botón, la tecla actúa sobre él
    if (isInteractive(e.target)) return;
    // Los atajos del navegador no son jugadas
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (state !== "gameover" && SCROLL_KEYS.has(e.code)) e.preventDefault();
    handleKey(e.code, true, e.repeat);
  }

  /** El salto pendiente no sobrevive a una pausa ni a perder el foco. */
  function clearInput() {
    pendingDir = null;
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("blur", clearInput);

  // ── Arranque ────────────────────────────────────────────────────────────────

  emitStats();
  callbacks.onPhase("ready");
  rafId = requestAnimationFrame(loop);

  return {
    start: startGame,

    setSkin(skin) {
      palette = FROGGER_SKINS[skin];
    },

    // Botones táctiles: no pasan por el foco ni por `INTERACTIVE`
    input(key: GameKey, down: boolean) {
      handleKey(key, down, false);
    },

    setPaused(value) {
      paused = value;
      clearInput();
      lastTime = null;
    },

    end() {
      if (state !== "playing") return;
      paused = false;
      gameOver();
    },

    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("blur", clearInput);
    },
  };
}
