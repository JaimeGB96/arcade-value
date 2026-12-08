// Reglas de Snake: rejilla, serpiente, muda, restos, núcleos y puntos.
// Funciones sin canvas ni React; el motor decide cuándo llamarlas y las dibuja.

export const COLS = 32;
export const ROWS = 22;
export const CELL = 25; // px lógicos
export const HUD_HEIGHT = 50;

export const START_LENGTH = 4;
export const START_LIVES = 3;
export const START_DELAY = 1.5; // s quieta al empezar la partida y cada vida
export const MAX_TURNS = 2; // giros pendientes, uno por paso

export const GROWTH_PER_CORE = 2;
export const CORES_PER_LEVEL = 5;
const CORE_POINTS = 10;

const BASE_SPEED = 7; // celdas por segundo en el nivel 1
const SPEED_PER_LEVEL = 0.8;
const MAX_SPEED = 16;

export const MIN_MOLT_LENGTH = 8;
const MOLT_FACTOR = 5;
export const REMAINS_TIME = 6; // s que un resto sigue en el tablero
export const REMAINS_BLINK = 1.5; // s finales con parpadeo

const MAX_SCORE = 10_000_000;

const START_ROW = Math.floor(ROWS / 2);
const START_HEAD_X = Math.floor(COLS / 2);

export type Cell = { x: number; y: number };

export type Direction = "up" | "down" | "left" | "right";

export type Snake = {
  body: Cell[]; // la cabeza es body[0]
  direction: Direction;
  turns: Direction[]; // pendientes de aplicar
  growth: number; // segmentos que aún faltan por aparecer
};

/** Piel soltada en una muda: obstáculo con su propio tiempo. */
export type Remains = { cells: Cell[]; time: number };

export type Crash = "wall" | "body" | "remains";

const VECTORS: Record<Direction, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const OPPOSITES: Record<Direction, Direction> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

const sameCell = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y;

export function createSnake(): Snake {
  return {
    body: Array.from({ length: START_LENGTH }, (_, i) => ({
      x: START_HEAD_X - i,
      y: START_ROW,
    })),
    direction: "right",
    turns: [],
    growth: 0,
  };
}

/**
 * Encola un giro. Se valida contra el último encolado, no contra la dirección
 * actual: así dos teclas entre pasos no invierten la serpiente.
 */
export function queueTurn(snake: Snake, direction: Direction): void {
  const last = snake.turns.at(-1) ?? snake.direction;
  if (snake.turns.length >= MAX_TURNS) return;
  if (direction === last || direction === OPPOSITES[last]) return;
  snake.turns.push(direction);
}

/** Avanza una celda. Si choca, devuelve contra qué y la serpiente no se mueve. */
export function stepSnake(snake: Snake, remains: Remains[]): Crash | null {
  snake.direction = snake.turns.shift() ?? snake.direction;
  const vector = VECTORS[snake.direction];
  const head = {
    x: snake.body[0].x + vector.x,
    y: snake.body[0].y + vector.y,
  };

  if (head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS) {
    return "wall";
  }
  // Si no está creciendo, la cola libera su celda en este mismo paso
  const solid = snake.growth > 0 ? snake.body : snake.body.slice(0, -1);
  if (solid.some((cell) => sameCell(cell, head))) return "body";
  if (remains.some((r) => r.cells.some((cell) => sameCell(cell, head)))) {
    return "remains";
  }

  snake.body.unshift(head);
  if (snake.growth > 0) snake.growth -= 1;
  else snake.body.pop();
  return null;
}

export function stepsPerSecond(level: number): number {
  return Math.min(MAX_SPEED, BASE_SPEED + SPEED_PER_LEVEL * (level - 1));
}

export const corePoints = (level: number) => CORE_POINTS * level;

export const levelForCores = (eaten: number) =>
  1 + Math.floor(eaten / CORES_PER_LEVEL);

export const addScore = (score: number, points: number) =>
  Math.min(MAX_SCORE, score + points);

export const isOnCore = (snake: Snake, core: Cell) =>
  sameCell(snake.body[0], core);

/**
 * Elige al azar una celda libre para el núcleo, o null si no queda ninguna.
 * Con `avoidStartRow` descarta la fila de reaparición.
 */
export function pickCore(
  snake: Snake,
  remains: Remains[],
  { avoidStartRow = false, random = Math.random } = {},
): Cell | null {
  const taken = new Set(
    [...snake.body, ...remains.flatMap((r) => r.cells)].map(
      (cell) => cell.y * COLS + cell.x,
    ),
  );
  const free: Cell[] = [];
  for (let y = 0; y < ROWS; y++) {
    if (avoidStartRow && y === START_ROW) continue;
    for (let x = 0; x < COLS; x++) {
      if (!taken.has(y * COLS + x)) free.push({ x, y });
    }
  }
  return free[Math.floor(random() * free.length)] ?? null;
}

export const isInStartRow = (cell: Cell) => cell.y === START_ROW;

// ── Muda ──────────────────────────────────────────────────────────────────────

/** Segmentos que soltaría una muda ahora; 0 si aún es demasiado corta. */
export function moltSize(snake: Snake): number {
  const { length } = snake.body;
  return length < MIN_MOLT_LENGTH ? 0 : Math.floor(length / 2);
}

export const moltPoints = (size: number) => MOLT_FACTOR * size * size;

/**
 * Suelta la mitad trasera y la devuelve como resto. El crecimiento pendiente no
 * cuenta y se conserva.
 */
export function molt(snake: Snake): Remains | null {
  const size = moltSize(snake);
  if (size === 0) return null;
  return { cells: snake.body.splice(-size), time: REMAINS_TIME };
}

/** Descuenta `dt` a cada resto y quita los que se agotan. */
export function tickRemains(remains: Remains[], dt: number): Remains[] {
  for (const r of remains) r.time -= dt;
  return remains.filter((r) => r.time > 0);
}
