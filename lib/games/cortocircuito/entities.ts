// Reglas de Cortocircuito: fichas, tablero, circuitos, caída y puntos.
// Funciones sin canvas ni estado propio; el azar se puede inyectar.

export const COLS = 8;
export const ROWS = 10;
export const SPAWN_ROW = 0;
export const SPAWN_COL = 3;

export const START_FUSES = 3;
export const CLEARED_ROWS_ON_BURN = 5;
export const CIRCUITS_PER_LEVEL = 5;
export const MAX_SCORE = 10_000_000;

export const BASE_FALL_INTERVAL = 0.8; // segundos por fila en el nivel 1
export const FALL_SPEEDUP = 0.85; // factor por nivel
export const MIN_FALL_INTERVAL = 0.12;
export const SOFT_DROP_INTERVAL = 0.05;
export const DISCHARGE_TIME = 0.4;

const CELL_POINTS = 10;
const LONG_CIRCUIT_FROM = 8; // a partir de la novena celda hay extra
const LONG_CIRCUIT_BONUS = 25;
const INSULATOR_POINTS = 50;

// ── Fichas ──────────────────────────────────────────────────────────────────

// Lados abiertos como máscara de bits, en el sentido de las agujas del reloj
export const N = 1;
export const E = 2;
export const S = 4;
export const W = 8;

export type PieceKind = "straight" | "elbow" | "tee" | "cross" | "insulator";

export type Piece = { kind: PieceKind; sides: number };

export const BASE_SIDES: Record<PieceKind, number> = {
  straight: N | S,
  elbow: N | E,
  tee: N | E | S,
  cross: N | E | S | W,
  insulator: 0,
};

// Probabilidades entre las fichas de cable (suman 1)
const WIRE_WEIGHTS: [PieceKind, number][] = [
  ["straight", 0.35],
  ["elbow", 0.4],
  ["tee", 0.2],
  ["cross", 0.05],
];

/** Gira 90°: `turn` 1 a la derecha, -1 a la izquierda. */
export function rotate(sides: number, turn: 1 | -1): number {
  return turn === 1
    ? ((sides << 1) | (sides >> 3)) & 15
    : ((sides >> 1) | (sides << 3)) & 15;
}

export function insulatorChance(level: number): number {
  if (level < 3) return 0;
  return Math.min(20, 8 + 2 * (level - 3)) / 100;
}

export function randomPiece(
  level: number,
  random: () => number = Math.random,
): Piece {
  // El aislante se sortea antes que el tipo de cable
  if (random() < insulatorChance(level)) return { kind: "insulator", sides: 0 };

  let roll = random();
  let kind: PieceKind = "cross";
  for (const [candidate, weight] of WIRE_WEIGHTS) {
    if (roll < weight) {
      kind = candidate;
      break;
    }
    roll -= weight;
  }

  let sides = BASE_SIDES[kind];
  for (let turns = Math.floor(random() * 4); turns > 0; turns--)
    sides = rotate(sides, 1);
  return { kind, sides };
}

// ── Tablero ─────────────────────────────────────────────────────────────────

export type Board = (Piece | null)[][]; // board[fila][columna], fila 0 arriba

export type Cell = { row: number; col: number };

export function createBoard(): Board {
  return Array.from({ length: ROWS }, () =>
    Array<Piece | null>(COLS).fill(null),
  );
}

export function isFree(board: Board, row: number, col: number): boolean {
  return (
    row >= 0 && row < ROWS && col >= 0 && col < COLS && board[row][col] === null
  );
}

/** Fila donde acabaría una ficha soltada desde `row`. */
export function dropRow(board: Board, row: number, col: number): number {
  while (isFree(board, row + 1, col)) row++;
  return row;
}

export function clearTop(board: Board, rows = CLEARED_ROWS_ON_BURN): void {
  for (let row = 0; row < rows; row++) board[row].fill(null);
}

/** Cada ficha suelta cae hasta apoyarse, sin cambiar de columna ni de orden. */
export function applyGravity(board: Board): void {
  for (let col = 0; col < COLS; col++) {
    let target = ROWS - 1;
    for (let row = ROWS - 1; row >= 0; row--) {
      const piece = board[row][col];
      if (!piece) continue;
      board[row][col] = null;
      board[target--][col] = piece;
    }
  }
}

// ── Conexiones y circuitos ──────────────────────────────────────────────────

const DIRECTIONS = [
  { side: N, back: S, dr: -1, dc: 0 },
  { side: E, back: W, dr: 0, dc: 1 },
  { side: S, back: N, dr: 1, dc: 0 },
  { side: W, back: E, dr: 0, dc: -1 },
];

export const cellKey = ({ row, col }: Cell) => row * COLS + col;

export type Group = {
  cells: Cell[];
  left: boolean; // toca el borne izquierdo
  right: boolean; // toca el borne derecho
};

/** Grupos de cable unidos entre sí. Los aislantes no forman parte de ninguno. */
export function findGroups(board: Board): Group[] {
  const seen = new Set<number>();
  const groups: Group[] = [];

  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      if (!board[row][col]?.sides || seen.has(cellKey({ row, col }))) continue;

      const group: Group = { cells: [], left: false, right: false };
      const pending: Cell[] = [{ row, col }];
      seen.add(cellKey({ row, col }));

      while (pending.length) {
        const cell = pending.pop()!;
        const { sides } = board[cell.row][cell.col]!;
        group.cells.push(cell);
        if (cell.col === 0 && sides & W) group.left = true;
        if (cell.col === COLS - 1 && sides & E) group.right = true;

        for (const { side, back, dr, dc } of DIRECTIONS) {
          if (!(sides & side)) continue;
          const next = { row: cell.row + dr, col: cell.col + dc };
          const piece = board[next.row]?.[next.col];
          if (!piece || !(piece.sides & back) || seen.has(cellKey(next)))
            continue;
          seen.add(cellKey(next));
          pending.push(next);
        }
      }
      groups.push(group);
    }
  }
  return groups;
}

// ── Descarga y puntos ───────────────────────────────────────────────────────

export function circuitPoints(
  size: number,
  level: number,
  chain: number,
): number {
  const base =
    CELL_POINTS * size +
    LONG_CIRCUIT_BONUS * Math.max(0, size - LONG_CIRCUIT_FROM);
  return base * level * chain;
}

export const insulatorPoints = (level: number, chain: number) =>
  INSULATOR_POINTS * level * chain;

export const addScore = (score: number, points: number) =>
  Math.min(MAX_SCORE, score + points);

export const levelFor = (circuits: number) =>
  1 + Math.floor(circuits / CIRCUITS_PER_LEVEL);

export const fallInterval = (level: number) =>
  Math.max(MIN_FALL_INTERVAL, BASE_FALL_INTERVAL * FALL_SPEEDUP ** (level - 1));

export type Discharge = {
  circuits: number;
  cells: Cell[]; // cables que desaparecen
  insulators: Cell[]; // aislantes pegados a ellos
  points: number;
};

/** Qué se descarga ahora mismo, sin tocar el tablero. `null` si no hay circuito. */
export function findDischarge(
  board: Board,
  level: number,
  chain: number,
): Discharge | null {
  const circuits = findGroups(board).filter((g) => g.left && g.right);
  if (!circuits.length) return null;

  const cells = circuits.flatMap((g) => g.cells);
  // Un aislante pegado a varias celdas cuenta una sola vez
  const insulators = new Map<number, Cell>();
  for (const cell of cells) {
    for (const { dr, dc } of DIRECTIONS) {
      const next = { row: cell.row + dr, col: cell.col + dc };
      if (board[next.row]?.[next.col]?.kind === "insulator")
        insulators.set(cellKey(next), next);
    }
  }

  let points = insulators.size * insulatorPoints(level, chain);
  for (const circuit of circuits)
    points += circuitPoints(circuit.cells.length, level, chain);

  return {
    circuits: circuits.length,
    cells,
    insulators: [...insulators.values()],
    points,
  };
}

/** Vacía las celdas descargadas y deja caer lo que quede suelto. */
export function applyDischarge(board: Board, discharge: Discharge): void {
  for (const { row, col } of [...discharge.cells, ...discharge.insulators])
    board[row][col] = null;
  applyGravity(board);
}
