// Reglas de Reactor: ángulos, anillos, placas, colisiones polares, cápsulas y puntos.
// Funciones sin canvas ni estado propio; el azar se puede inyectar.

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

// ── Tablero ─────────────────────────────────────────────────────────────────

export const CENTER_X = 400;
export const CENTER_Y = 300;

export const ORBIT_RADIUS = 270;
export const LOST_RADIUS = 290;

export const PADDLE_THICKNESS = 12;
export const PADDLE_ARC = 50 * DEG;
export const WIDE_PADDLE_ARC = 80 * DEG;
export const PADDLE_SPEED = 240 * DEG; // por segundo
export const MAX_BOUNCE_ANGLE = 55 * DEG;

export const BALL_RADIUS = 7;
export const MAX_SUBSTEP = 4; // px; evita que la pelota atraviese nada
/** Distancia al centro de una pelota apoyada en la cara interior de la paleta. */
export const PADDLE_CONTACT_RADIUS =
  ORBIT_RADIUS - PADDLE_THICKNESS / 2 - BALL_RADIUS;

export const CORE_RADIUS = 30;
export const CORE_HITS = 3;

export const RING_THICKNESS = 22;
const RING_LAYOUT = [
  { inner: 60, plates: 8 },
  { inner: 90, plates: 12 },
  { inner: 120, plates: 16 },
  { inner: 150, plates: 20 },
];

export const START_LIVES = 3;
export const MAX_LIVES = 5;
export const LEVEL_CLEAR_TIME = 1.5; // segundos
export const MAX_SCORE = 10_000_000;

// ── Ángulos ─────────────────────────────────────────────────────────────────
// En radianes, como el canvas: 0 a la derecha y creciendo en sentido horario.

/** Lleva cualquier ángulo al rango [0, 2π). */
export function normalizeAngle(angle: number): number {
  const result = ((angle % TAU) + TAU) % TAU;
  return result === TAU ? 0 : result; // un negativo diminuto redondea a 2π
}

/** Giro más corto de `from` a `to`, en (-π, π]. */
export function angleDiff(to: number, from: number): number {
  const diff = normalizeAngle(to - from);
  return diff > Math.PI ? diff - TAU : diff;
}

export function polarToPoint(angle: number, radius: number) {
  return {
    x: CENTER_X + Math.cos(angle) * radius,
    y: CENTER_Y + Math.sin(angle) * radius,
  };
}

export function pointToPolar(x: number, y: number) {
  const dx = x - CENTER_X;
  const dy = y - CENTER_Y;
  return {
    angle: normalizeAngle(Math.atan2(dy, dx)),
    radius: Math.hypot(dx, dy),
  };
}

// ── Niveles ─────────────────────────────────────────────────────────────────

export const ringCount = (level: number) => (level < 3 ? 2 : level < 6 ? 3 : 4);

/** Giro de los anillos, en radianes por segundo. */
export const ringSpin = (level: number) =>
  Math.min(45, 12 + 3 * (level - 1)) * DEG;

/** Velocidad de la pelota, en px por segundo. */
export const ballSpeed = (level: number) =>
  Math.min(440, 260 + 15 * (level - 1));

export const armoredChance = (level: number) =>
  level < 3 ? 0 : Math.min(30, 10 + 3 * (level - 3)) / 100;

export const explosiveChance = (level: number) => (level < 2 ? 0 : 0.06);

// ── Anillos y placas ────────────────────────────────────────────────────────

export type PlateKind = "normal" | "armored" | "explosive";

export type Plate = { kind: PlateKind; hits: number }; // golpes que le quedan

export type Ring = {
  inner: number;
  outer: number;
  rotation: number; // ángulo donde empieza la placa 0
  direction: 1 | -1;
  plates: (Plate | null)[];
};

export function createPlate(kind: PlateKind): Plate {
  return { kind, hits: kind === "armored" ? 2 : 1 };
}

export function randomPlate(
  level: number,
  random: () => number = Math.random,
): Plate {
  const roll = random();
  const explosive = explosiveChance(level);
  if (roll < explosive) return createPlate("explosive");
  if (roll < explosive + armoredChance(level)) return createPlate("armored");
  return createPlate("normal");
}

/** Anillos de un nivel, de dentro afuera y girando en sentidos alternos. */
export function createRings(
  level: number,
  random: () => number = Math.random,
): Ring[] {
  return RING_LAYOUT.slice(0, ringCount(level)).map((layout, i) => ({
    inner: layout.inner,
    outer: layout.inner + RING_THICKNESS,
    rotation: 0,
    direction: i % 2 === 0 ? 1 : -1,
    plates: Array.from({ length: layout.plates }, () =>
      randomPlate(level, random),
    ),
  }));
}

export function rotateRings(rings: Ring[], level: number, dt: number): void {
  const turn = ringSpin(level) * dt;
  for (const ring of rings)
    ring.rotation = normalizeAngle(ring.rotation + ring.direction * turn);
}

export const plateSpan = (ring: Ring) => TAU / ring.plates.length;

export const plateStart = (ring: Ring, index: number) =>
  normalizeAngle(ring.rotation + index * plateSpan(ring));

export type BrokenPlate = { ring: number; index: number; plate: Plate };

/**
 * Golpea una placa. Devuelve las que se rompen, en orden: ninguna si solo se
 * agrieta, y varias si hay explosión.
 */
export function hitPlate(
  rings: Ring[],
  ringIndex: number,
  index: number,
): BrokenPlate[] {
  const { plates } = rings[ringIndex];
  const target = plates[index];
  if (!target) return [];
  if (target.hits > 1) {
    target.hits--;
    return [];
  }

  const broken: BrokenPlate[] = [{ ring: ringIndex, index, plate: target }];
  plates[index] = null;

  // La lista crece mientras se recorre: cada explosiva rota añade sus vecinas,
  // aunque sean blindadas.
  for (let i = 0; i < broken.length; i++) {
    if (broken[i].plate.kind !== "explosive") continue;
    for (const side of [-1, 1]) {
      const next = (broken[i].index + side + plates.length) % plates.length;
      const plate = plates[next];
      if (!plate) continue;
      plates[next] = null;
      broken.push({ ring: ringIndex, index: next, plate });
    }
  }
  return broken;
}

// ── Pelota y colisiones ─────────────────────────────────────────────────────

/** `dx`, `dy` es la dirección unitaria; la velocidad la pone el nivel. */
export type Ball = { x: number; y: number; dx: number; dy: number };

type Contact = {
  gap: number; // del centro de la pelota a la superficie; negativo si está dentro
  nx: number; // normal hacia fuera del obstáculo
  ny: number;
};

function coreContact(ball: Ball): Contact | null {
  const { angle, radius } = pointToPolar(ball.x, ball.y);
  const gap = radius - CORE_RADIUS;
  if (gap >= BALL_RADIUS) return null;
  return { gap, nx: Math.cos(angle), ny: Math.sin(angle) };
}

/** Contacto entre la pelota y un sector de anillo. */
function plateContact(ball: Ball, ring: Ring, index: number): Contact | null {
  const { angle, radius } = pointToPolar(ball.x, ball.y);
  if (radius <= ring.inner - BALL_RADIUS || radius >= ring.outer + BALL_RADIUS)
    return null;

  const span = plateSpan(ring);
  const start = plateStart(ring, index);
  const offset = normalizeAngle(angle - start);
  const radialX = Math.cos(angle);
  const radialY = Math.sin(angle);

  if (offset <= span) {
    if (radius < ring.inner)
      return { gap: ring.inner - radius, nx: -radialX, ny: -radialY };
    if (radius > ring.outer)
      return { gap: radius - ring.outer, nx: radialX, ny: radialY };

    // El centro está dentro (el anillo ha girado sobre la pelota): sale por la
    // cara libre más cercana. Un canto solo lo es si falta la placa vecina.
    const count = ring.plates.length;
    const exits: Contact[] = [
      { gap: ring.inner - radius, nx: -radialX, ny: -radialY },
      { gap: radius - ring.outer, nx: radialX, ny: radialY },
    ];
    if (!ring.plates[(index + count - 1) % count])
      exits.push({
        gap: -radius * Math.sin(Math.min(offset, Math.PI / 2)),
        nx: Math.sin(start),
        ny: -Math.cos(start),
      });
    if (!ring.plates[(index + 1) % count])
      exits.push({
        gap: -radius * Math.sin(Math.min(span - offset, Math.PI / 2)),
        nx: -Math.sin(start + span),
        ny: Math.cos(start + span),
      });
    return exits.reduce((best, exit) => (exit.gap > best.gap ? exit : best));
  }

  // Fuera de su arco: solo puede tocar uno de los dos cantos
  let nearest: Contact | null = null;
  for (const edge of [start, start + span]) {
    const along = radius * Math.cos(angle - edge);
    const t = Math.max(ring.inner, Math.min(ring.outer, along));
    const point = polarToPoint(edge, t);
    const gap = Math.hypot(ball.x - point.x, ball.y - point.y);
    if (gap >= BALL_RADIUS || gap === 0) continue;
    if (!nearest || gap < nearest.gap)
      nearest = {
        gap,
        nx: (ball.x - point.x) / gap,
        ny: (ball.y - point.y) / gap,
      };
  }
  return nearest;
}

export type Hit =
  { type: "core" } | { type: "plate"; ring: number; index: number };

/**
 * Resuelve el contacto más profundo con el núcleo o las placas: saca la pelota y
 * refleja su dirección. Devuelve el golpe, o `null` si no lo hay o si la pelota
 * ya se estaba alejando (un canto que la alcanza por detrás no cuenta).
 */
export function collideBall(ball: Ball, rings: Ring[]): Hit | null {
  let contact = coreContact(ball);
  let hit: Hit = { type: "core" };

  rings.forEach((ring, r) => {
    ring.plates.forEach((plate, index) => {
      if (!plate) return;
      const found = plateContact(ball, ring, index);
      if (found && (!contact || found.gap < contact.gap)) {
        contact = found;
        hit = { type: "plate", ring: r, index };
      }
    });
  });

  // El tipo se repite porque TypeScript no sigue la asignación del callback
  const resolved = contact as Contact | null;
  if (!resolved) return null;

  const { gap, nx, ny } = resolved;
  const push = BALL_RADIUS - gap;
  ball.x += nx * push;
  ball.y += ny * push;

  const dot = ball.dx * nx + ball.dy * ny;
  if (dot >= 0) return null;
  ball.dx -= 2 * dot * nx;
  ball.dy -= 2 * dot * ny;
  return hit;
}

/** Deja la pelota apoyada en mitad de la paleta, apuntando al centro. */
export function stickToPaddle(ball: Ball, paddleAngle: number): void {
  const { x, y } = polarToPoint(paddleAngle, PADDLE_CONTACT_RADIUS);
  ball.x = x;
  ball.y = y;
  ball.dx = -Math.cos(paddleAngle);
  ball.dy = -Math.sin(paddleAngle);
}

export function paddleCovers(
  angle: number,
  paddleAngle: number,
  arc: number,
  margin = 0,
): boolean {
  return Math.abs(angleDiff(angle, paddleAngle)) <= arc / 2 + margin;
}

/**
 * Rebote en la paleta: recto al centro desde el medio y hasta 55° en los
 * extremos, hacia el lado del contacto. Devuelve `true` si ha rebotado.
 */
export function bounceOnPaddle(
  ball: Ball,
  paddleAngle: number,
  arc: number,
): boolean {
  const { angle, radius } = pointToPolar(ball.x, ball.y);
  if (
    radius < PADDLE_CONTACT_RADIUS ||
    radius > ORBIT_RADIUS + PADDLE_THICKNESS / 2
  )
    return false;

  const outward = ball.dx * Math.cos(angle) + ball.dy * Math.sin(angle);
  const margin = BALL_RADIUS / ORBIT_RADIUS;
  if (outward <= 0 || !paddleCovers(angle, paddleAngle, arc, margin))
    return false;

  const side = Math.max(
    -1,
    Math.min(1, angleDiff(angle, paddleAngle) / (arc / 2)),
  );
  const direction = angle + Math.PI - side * MAX_BOUNCE_ANGLE;
  ball.dx = Math.cos(direction);
  ball.dy = Math.sin(direction);

  const { x, y } = polarToPoint(angle, PADDLE_CONTACT_RADIUS);
  ball.x = x;
  ball.y = y;
  return true;
}

export const isBallLost = (ball: Ball) =>
  pointToPolar(ball.x, ball.y).radius > LOST_RADIUS;

// ── Puntos ──────────────────────────────────────────────────────────────────

export const MAX_COMBO = 8;
const PLATE_POINTS = 10;
const CORE_POINTS = 500;

export const addScore = (score: number, points: number) =>
  Math.min(MAX_SCORE, score + points);

/** Suma las placas rotas una a una: cada una sube el combo antes de puntuar. */
export function scoreBreaks(
  score: number,
  combo: number,
  count: number,
  level: number,
) {
  for (let i = 0; i < count; i++) {
    combo++;
    score = addScore(score, PLATE_POINTS * level * Math.min(combo, MAX_COMBO));
  }
  return { score, combo };
}

export const corePoints = (level: number) => CORE_POINTS * level;

// ── Cápsulas y efectos ──────────────────────────────────────────────────────

export const CAPSULE_CHANCE = 0.1;
export const CAPSULE_SPEED = 90; // px por segundo
export const WIDE_TIME = 12;
export const SLOW_TIME = 8;
export const SLOW_FACTOR = 0.7;

export type CapsuleKind = "wide" | "slow" | "life";

export type Capsule = { kind: CapsuleKind; angle: number; radius: number };

export type Effects = { wide: number; slow: number }; // segundos que quedan

export const createEffects = (): Effects => ({ wide: 0, slow: 0 });

export const paddleArc = (effects: Effects) =>
  effects.wide > 0 ? WIDE_PADDLE_ARC : PADDLE_ARC;

export const currentBallSpeed = (level: number, effects: Effects) =>
  ballSpeed(level) * (effects.slow > 0 ? SLOW_FACTOR : 1);

/** Cápsula que suelta una placa recién rota, si toca y no hay otra en vuelo. */
export function dropCapsule(
  ring: Ring,
  index: number,
  inFlight: boolean,
  random: () => number = Math.random,
): Capsule | null {
  if (inFlight || random() >= CAPSULE_CHANCE) return null;
  const roll = random();
  return {
    kind: roll < 0.45 ? "wide" : roll < 0.85 ? "slow" : "life",
    angle: normalizeAngle(plateStart(ring, index) + plateSpan(ring) / 2),
    radius: ring.inner + RING_THICKNESS / 2,
  };
}

/**
 * Mueve la cápsula hacia fuera. Al llegar a la órbita se atrapa o se pierde,
 * según si la paleta cubre su ángulo en ese momento.
 */
export function moveCapsule(
  capsule: Capsule,
  dt: number,
  paddleAngle: number,
  arc: number,
): "flying" | "caught" | "lost" {
  capsule.radius += CAPSULE_SPEED * dt;
  if (capsule.radius < ORBIT_RADIUS) return "flying";
  return paddleCovers(capsule.angle, paddleAngle, arc) ? "caught" : "lost";
}

/** Aplica la cápsula y devuelve las vidas resultantes. */
export function applyCapsule(
  kind: CapsuleKind,
  effects: Effects,
  lives: number,
): number {
  if (kind === "wide") effects.wide = WIDE_TIME;
  else if (kind === "slow") effects.slow = SLOW_TIME;
  else return Math.min(MAX_LIVES, lives + 1);
  return lives;
}

export function tickEffects(effects: Effects, dt: number): void {
  effects.wide = Math.max(0, effects.wide - dt);
  effects.slow = Math.max(0, effects.slow - dt);
}
