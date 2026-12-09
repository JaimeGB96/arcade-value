// Motor de Cortocircuito: estado, entrada, dibujo, sonido y bucle.
// No importa React: el estado vive dentro de cada instancia y se avisa por callbacks.

import type { GameCallbacks, GameEngine, GameStats } from "../types";
import {
  COLS,
  DISCHARGE_TIME,
  E,
  N,
  ROWS,
  S,
  SOFT_DROP_INTERVAL,
  SPAWN_COL,
  SPAWN_ROW,
  START_FUSES,
  W,
  addScore,
  applyDischarge,
  cellKey,
  clearTop,
  createBoard,
  dropRow,
  fallInterval,
  findDischarge,
  findGroups,
  isFree,
  levelFor,
  randomPiece,
  rotate,
  type Discharge,
  type Piece,
} from "./entities";

// Coordenadas lógicas
const WIDTH = 800;
const HEIGHT = 600;
const CELL = 56;
const BOARD_W = COLS * CELL;
const BOARD_H = ROWS * CELL;
const BOARD_X = (WIDTH - BOARD_W) / 2;
const BOARD_Y = (HEIGHT - BOARD_H) / 2;
const LEFT_PANEL_X = BOARD_X / 2;
const RIGHT_PANEL_X = WIDTH - BOARD_X / 2;

const COLORS = {
  background: "#000",
  wire: "#00f5ff", // cables sin conexión y textos del HUD
  left: "#f5ff00", // borne izquierdo y lo unido a él
  right: "#ff006e", // borne derecho, lo unido a él y fusibles
  flash: "#00ff88",
  insulator: "#5a5a6e",
  plate: "#0e0e16",
};

// Estado interno: `discharge` es la animación entre fijar una ficha y la siguiente
type State = "ready" | "playing" | "discharge" | "gameover";

type Falling = { row: number; col: number; piece: Piece };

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

export function createCortocircuitoEngine(
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
): GameEngine {
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d")!;

  // ── Estado de esta instancia ────────────────────────────────────────────────

  let board = createBoard();
  let current: Falling | null = null;
  let next: Piece = randomPiece(1);
  let score = 0;
  let fuses = START_FUSES;
  let circuits = 0;
  let level = 1;
  let state: State = "ready";
  let softDrop = false;
  let fallTimer = 0;
  let discharge: Discharge | null = null;
  let dischargeTimer = 0;
  let chain = 0;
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
    lock: () => tone("square", 180, 90, 0.07),
    // Cada eslabón de la cadena sube una tercera mayor
    discharge: (link: number) => {
      const pitch = 2 ** ((link - 1) / 3);
      tone("sawtooth", 330 * pitch, 990 * pitch, 0.28);
      tone("square", 660 * pitch, 1320 * pitch, 0.2, 0.08);
    },
    // Chasquido y zumbido que se hunde
    fuse: () => {
      tone("square", 1400, 100, 0.08);
      tone("sawtooth", 160, 40, 0.5, 0.06);
    },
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
      lastStats.lives === fuses &&
      lastStats.level === level
    )
      return;
    lastStats = { score, lives: fuses, level };
    callbacks.onStats(lastStats);
  }

  function resetWorld() {
    board = createBoard();
    current = null;
    next = randomPiece(1);
    score = 0;
    fuses = START_FUSES;
    circuits = 0;
    level = 1;
    softDrop = false;
    fallTimer = 0;
    discharge = null;
    chain = 0;
  }

  function gameOver() {
    state = "gameover";
    gameOverAt = performance.now();
    softDrop = false;
    sounds.gameOver();
    emitStats(); // el modal se abre ya con la puntuación final
    callbacks.onPhase("gameover");
  }

  /** Saca la siguiente ficha; con la celda ocupada se quema un fusible. */
  function spawn() {
    state = "playing";
    discharge = null;
    chain = 0;
    fallTimer = 0;

    if (!isFree(board, SPAWN_ROW, SPAWN_COL)) {
      fuses--;
      if (fuses <= 0) {
        current = null;
        gameOver();
        return;
      }
      sounds.fuse();
      clearTop(board);
    }

    current = { row: SPAWN_ROW, col: SPAWN_COL, piece: next };
    next = randomPiece(level);
  }

  /** Empieza la siguiente descarga de la cadena, si la hay. */
  function startDischarge(): boolean {
    const found = findDischarge(board, level, chain + 1);
    if (!found) return false;
    chain++;
    discharge = found;
    dischargeTimer = DISCHARGE_TIME;
    state = "discharge";
    score = addScore(score, found.points);
    sounds.discharge(chain);
    return true;
  }

  function finishDischarge() {
    applyDischarge(board, discharge!);
    circuits += discharge!.circuits;
    level = levelFor(circuits);
    if (!startDischarge()) spawn();
  }

  function lockPiece() {
    if (!current) return;
    board[current.row][current.col] = current.piece;
    current = null;
    chain = 0;
    sounds.lock();
    if (!startDischarge()) spawn();
  }

  function startGame() {
    resetWorld();
    paused = false;
    if (audio) wakeAudio();
    lastTime = null;
    spawn();
    callbacks.onPhase("playing");
    emitStats();
  }

  // ── Acciones del jugador ────────────────────────────────────────────────────

  function move(dc: number) {
    if (current && isFree(board, current.row, current.col + dc))
      current.col += dc;
  }

  function turn(direction: 1 | -1) {
    if (!current) return;
    const { piece } = current;
    current.piece = { ...piece, sides: rotate(piece.sides, direction) };
  }

  function hardDrop() {
    if (!current) return;
    current.row = dropRow(board, current.row, current.col);
    lockPiece();
  }

  // ── Update ──────────────────────────────────────────────────────────────────

  function update(dt: number) {
    if (state === "discharge") {
      dischargeTimer -= dt;
      if (dischargeTimer <= 0) finishDischarge();
      return;
    }
    if (state !== "playing" || !current) return;

    const interval = softDrop ? SOFT_DROP_INTERVAL : fallInterval(level);
    // Al empezar a acelerar no se arrastra la espera de la caída lenta
    fallTimer = Math.min(fallTimer, interval) + dt;
    if (fallTimer < interval) return;
    fallTimer -= interval;

    if (isFree(board, current.row + 1, current.col)) current.row++;
    else lockPiece();
  }

  // ── Draw ────────────────────────────────────────────────────────────────────

  const cellX = (col: number) => BOARD_X + col * CELL;
  const cellY = (row: number) => BOARD_Y + row * CELL;

  function drawPlate(x: number, y: number) {
    ctx.fillStyle = COLORS.plate;
    ctx.fillRect(x + 2, y + 2, CELL - 4, CELL - 4);
    ctx.strokeStyle = "rgba(255,255,255,0.09)";
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 2.5, y + 2.5, CELL - 5, CELL - 5);
  }

  function drawWire(
    x: number,
    y: number,
    sides: number,
    color: string,
    glow: number,
  ) {
    const cx = x + CELL / 2;
    const cy = y + CELL / 2;
    const half = CELL / 2;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = glow;
    ctx.lineWidth = 10;
    ctx.beginPath();
    for (const [side, dx, dy] of [
      [N, 0, -1],
      [E, 1, 0],
      [S, 0, 1],
      [W, -1, 0],
    ]) {
      if (!(sides & side)) continue;
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + dx * half, cy + dy * half);
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawInsulator(x: number, y: number) {
    ctx.fillStyle = COLORS.insulator;
    ctx.beginPath();
    ctx.roundRect(x + 10, y + 8, CELL - 20, CELL - 16, 8);
    ctx.fill();
    // Estrías de carrete cerámico
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    for (const offset of [18, 27, 36])
      ctx.fillRect(x + 10, y + offset, CELL - 20, 3);
  }

  function drawPiece(
    x: number,
    y: number,
    piece: Piece,
    color: string,
    glow = 0,
  ) {
    drawPlate(x, y);
    if (piece.kind === "insulator") drawInsulator(x, y);
    else drawWire(x, y, piece.sides, color, glow);
  }

  function drawGrid() {
    ctx.fillStyle = "rgba(0,245,255,0.22)";
    for (let row = 0; row <= ROWS; row++)
      for (let col = 0; col <= COLS; col++)
        ctx.fillRect(cellX(col) - 1, cellY(row) - 1, 2, 2);

    // Celda de aparición: si se tapa, salta un fusible
    ctx.save();
    ctx.strokeStyle = "rgba(255,0,110,0.45)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(
      cellX(SPAWN_COL) + 4.5,
      cellY(SPAWN_ROW) + 4.5,
      CELL - 9,
      CELL - 9,
    );
    ctx.restore();
  }

  function drawTerminal(side: "left" | "right") {
    const color = side === "left" ? COLORS.left : COLORS.right;
    const edge = side === "left" ? BOARD_X : BOARD_X + BOARD_W;
    const out = side === "left" ? -1 : 1;
    ctx.save();
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.fillRect(edge + out * 9 - 3, BOARD_Y, 6, BOARD_H);
    // Un contacto por fila
    for (let row = 0; row < ROWS; row++)
      ctx.fillRect(
        Math.min(edge, edge + out * 6),
        cellY(row) + CELL / 2 - 3,
        6,
        6,
      );
    ctx.restore();
  }

  function drawBoard() {
    // Cada cable toma el color del borne al que está unido
    const colors = new Map<number, string>();
    for (const group of findGroups(board)) {
      const color = group.left
        ? COLORS.left
        : group.right
          ? COLORS.right
          : null;
      if (color)
        for (const cell of group.cells) colors.set(cellKey(cell), color);
    }

    const flashing = new Set<number>();
    if (discharge)
      for (const cell of [...discharge.cells, ...discharge.insulators])
        flashing.add(cellKey(cell));
    // Dos parpadeos durante la animación
    const lit =
      Math.floor((dischargeTimer / DISCHARGE_TIME) * 4) % 2 === 1 ||
      dischargeTimer >= DISCHARGE_TIME;

    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const piece = board[row][col];
        if (!piece) continue;
        const x = cellX(col);
        const y = cellY(row);
        const key = cellKey({ row, col });

        if (flashing.has(key)) {
          drawPiece(x, y, piece, COLORS.flash, 18);
          ctx.fillStyle = `rgba(0,255,136,${lit ? 0.35 : 0.12})`;
          ctx.fillRect(x + 2, y + 2, CELL - 4, CELL - 4);
        } else {
          const color = colors.get(key);
          drawPiece(x, y, piece, color ?? COLORS.wire, color ? 10 : 0);
        }
      }
    }

    if (current)
      drawPiece(
        cellX(current.col),
        cellY(current.row),
        current.piece,
        COLORS.wire,
        6,
      );
  }

  function drawLabel(text: string, x: number, y: number) {
    ctx.fillStyle = "rgba(0,245,255,0.65)";
    ctx.font = "14px monospace";
    ctx.fillText(text, x, y);
  }

  function drawValue(text: string, x: number, y: number) {
    ctx.fillStyle = COLORS.wire;
    ctx.font = "bold 26px monospace";
    ctx.fillText(text, x, y);
  }

  /** Cartucho de vidrio: entero con filamento, o gris y con el filamento roto. */
  function drawFuse(x: number, y: number, alive: boolean) {
    const color = alive ? COLORS.right : COLORS.insulator;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = alive ? 8 : 0;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 10, y, 20, 44);
    ctx.fillRect(x - 11, y - 1, 22, 9);
    ctx.fillRect(x - 11, y + 36, 22, 9);
    ctx.beginPath();
    ctx.moveTo(x, y + 8);
    if (alive) {
      ctx.lineTo(x, y + 36);
    } else {
      ctx.lineTo(x - 4, y + 17);
      ctx.moveTo(x + 4, y + 28);
      ctx.lineTo(x, y + 36);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawHUD() {
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";

    drawLabel("PUNTOS", LEFT_PANEL_X, 52);
    drawValue(String(score), LEFT_PANEL_X, 82);
    drawLabel("NIVEL", LEFT_PANEL_X, 134);
    drawValue(String(level).padStart(2, "0"), LEFT_PANEL_X, 164);
    drawLabel("FUSIBLES", LEFT_PANEL_X, 216);
    for (let i = 0; i < START_FUSES; i++)
      drawFuse(LEFT_PANEL_X + (i - 1) * 34, 232, i < fuses);

    drawLabel("SIGUIENTE", RIGHT_PANEL_X, 52);
    const x = RIGHT_PANEL_X - CELL / 2;
    const y = 78;
    ctx.strokeStyle = "rgba(0,245,255,0.35)";
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 12.5, y - 12.5, CELL + 25, CELL + 25);
    if (state !== "ready") drawPiece(x, y, next, COLORS.wire);
  }

  function drawGameOver() {
    ctx.fillStyle = "rgba(0,0,0,0.72)";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = COLORS.wire;
    ctx.font = "bold 46px monospace";
    ctx.fillText("GAME OVER", WIDTH / 2, HEIGHT / 2 - 18);
    ctx.font = "18px monospace";
    ctx.fillStyle = "rgba(0,245,255,0.65)";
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
    ctx.fillStyle = COLORS.background;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    drawGrid();
    drawTerminal("left");
    drawTerminal("right");
    drawBoard();
    drawHUD();

    if (state === "gameover") drawGameOver();
    // Encima de todo, para que se vea también al terminar
    if (muted) drawMuted();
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
      if (code === "ArrowDown") softDrop = false;
      return;
    }
    wakeAudio();

    if ((code === "KeyP" || code === "Escape") && !repeat) {
      if (state === "playing" || state === "discharge")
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
      if (code === "Space" && !repeat && canStart) startGame();
      return;
    }

    // Durante la descarga no hay ficha que mover
    if (state !== "playing") return;

    if (code === "ArrowLeft") move(-1);
    else if (code === "ArrowRight") move(1);
    else if (code === "ArrowDown") softDrop = true;
    else if (!repeat) {
      if (code === "ArrowUp") turn(1);
      else if (code === "KeyZ") turn(-1);
      else if (code === "Space") hardDrop();
    }
    emitStats();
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
    softDrop = false;
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", releaseKeys);

  // ── Arranque ────────────────────────────────────────────────────────────────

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
      releaseKeys();
      lastTime = null;
      if (value) audio?.suspend().catch(() => {});
      else if (audio) wakeAudio();
    },

    end() {
      if (state !== "playing" && state !== "discharge") return;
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
