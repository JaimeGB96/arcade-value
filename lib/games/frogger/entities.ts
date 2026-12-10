// Constantes, tipos y carriles de FROGGER. Las posiciones y anchos van en celdas.

export const COLS = 16;
export const ROWS = 14;
export const CELL = 40; // px
export const CANVAS_W = COLS * CELL; // 640
export const CANVAS_H = ROWS * CELL; // 560

// Zonas (índice de fila, 0 = arriba)
export const ROW_GOALS = 0;
export const ROW_RIVER_TOP = 1;
export const ROW_RIVER_BOT = 6;
export const ROW_SAFE_MID = 7;
export const ROW_ROAD_TOP = 8;
export const ROW_ROAD_BOT = 12;
export const ROW_START = 13;
export const START_COL = 7;

export const GOAL_COLS = [1, 4, 7, 10, 13]; // columna izquierda de cada boca
export const GOAL_WIDTH = 2;

export const START_LIVES = 3;
export const HOP_TIME = 0.12; // s
export const TURTLE_VISIBLE = 3; // s
export const TURTLE_SUBMERGED = 1.5; // s

export const POINTS_ROW = 10;
export const POINTS_GOAL = 50;
export const POINTS_SECOND = 10; // por segundo entero restante al ocupar una boca
export const POINTS_ROUND = 200;
export const MAX_SCORE = 10_000_000;

const LEVEL_SPEEDUP = 1.15;
const BASE_TIME = 15;
const MIN_TIME = 8;

export type Direction = "up" | "down" | "left" | "right";

export type EntityType = "car" | "truck" | "log" | "turtle";

export type Entity = {
  col: number; // borde izquierdo
  width: number;
  type: EntityType;
  variant: number; // color del vehículo
  phase: number; // desfase del ciclo de inmersión (s)
  submerged: boolean;
};

export type Lane = {
  row: number;
  speed: number; // px por fotograma a 60 Hz
  dir: 1 | -1;
  period: number; // celdas que recorre un elemento antes de repetir posición
  entities: Entity[];
};

export type Frog = {
  col: number; // fraccionaria cuando la arrastra el río
  row: number;
  facing: Direction;
  animating: boolean;
  animT: number; // s transcurridos del salto
  targetCol: number;
  targetRow: number;
};

type LaneSpec = {
  row: number;
  speed: number;
  dir: 1 | -1;
  type: EntityType;
  items: [width: number, gap: number][]; // elemento y hueco que le sigue
};

// Carretera: huecos de 3 celdas o más. Río: huecos de 1 a 3 celdas.
const LANES: LaneSpec[] = [
  // Río (de arriba abajo)
  {
    row: 1,
    speed: 1.8,
    dir: 1,
    type: "log",
    items: [
      [4, 3],
      [3, 3],
      [4, 3],
    ],
  },
  {
    row: 2,
    speed: 1.4,
    dir: -1,
    type: "turtle",
    items: [
      [3, 2],
      [2, 3],
      [3, 2],
      [2, 3],
    ],
  },
  {
    row: 3,
    speed: 3,
    dir: 1,
    type: "log",
    items: [
      [4, 3],
      [3, 3],
      [4, 3],
    ],
  },
  {
    row: 4,
    speed: 1,
    dir: 1,
    type: "log",
    items: [
      [2, 3],
      [3, 2],
      [2, 3],
      [3, 2],
    ],
  },
  {
    row: 5,
    speed: 2,
    dir: -1,
    type: "turtle",
    items: [
      [3, 2],
      [3, 2],
      [2, 3],
      [3, 2],
    ],
  },
  {
    row: 6,
    speed: 1.2,
    dir: 1,
    type: "log",
    items: [
      [3, 2],
      [2, 3],
      [3, 2],
      [2, 3],
    ],
  },
  // Carretera
  {
    row: 8,
    speed: 2.5,
    dir: -1,
    type: "truck",
    items: [
      [3, 7],
      [2, 8],
    ],
  },
  {
    row: 9,
    speed: 4,
    dir: 1,
    type: "car",
    items: [
      [1, 9],
      [1, 9],
    ],
  },
  {
    row: 10,
    speed: 2,
    dir: -1,
    type: "car",
    items: [
      [1, 5],
      [1, 6],
      [1, 6],
    ],
  },
  {
    row: 11,
    speed: 1.5,
    dir: 1,
    type: "truck",
    items: [
      [2, 5],
      [2, 4],
      [2, 5],
    ],
  },
  {
    row: 12,
    speed: 1.8,
    dir: -1,
    type: "car",
    items: [
      [1, 5],
      [1, 6],
      [1, 6],
    ],
  },
];

export function isRiverRow(row: number): boolean {
  return row >= ROW_RIVER_TOP && row <= ROW_RIVER_BOT;
}

export function isSubmerged(phase: number, time: number): boolean {
  return (time + phase) % (TURTLE_VISIBLE + TURTLE_SUBMERGED) >= TURTLE_VISIBLE;
}

export function roundTime(level: number): number {
  return Math.max(MIN_TIME, BASE_TIME - (level - 1));
}

export function buildLanes(level: number): Lane[] {
  const factor = LEVEL_SPEEDUP ** (level - 1);

  return LANES.map(({ row, speed, dir, type, items }) => {
    let col = (row * 3) % COLS; // desfase para que los carriles no arranquen alineados
    const period = items.reduce((sum, [width, gap]) => sum + width + gap, 0);
    const entities = items.map(([width, gap], i): Entity => {
      const phase = i * 1.5 + row; // cada grupo se sumerge a su ritmo
      const entity: Entity = {
        col: wrapCol(col, period),
        width,
        type,
        variant: (row + i) % 3,
        phase,
        submerged: type === "turtle" && isSubmerged(phase, 0),
      };
      col += width + gap;
      return entity;
    });
    return { row, speed: speed * factor, dir, period, entities };
  });
}

// Mantiene `col` en [-MAX_WIDTH, period - MAX_WIDTH). Con period >= COLS + MAX_WIDTH
// el salto al lado opuesto ocurre siempre fuera de la pantalla.
const MAX_WIDTH = 4;

export function wrapCol(col: number, period: number): number {
  return ((((col + MAX_WIDTH) % period) + period) % period) - MAX_WIDTH;
}

/** Tronco o tortugas visibles bajo el centro de la rana, o `null`. */
export function getSupport(frog: Frog, lanes: Lane[]): Entity | null {
  const lane = lanes.find((l) => l.row === frog.row);
  const center = frog.col + 0.5;
  return (
    lane?.entities.find(
      (e) => !e.submerged && center >= e.col && center < e.col + e.width,
    ) ?? null
  );
}
