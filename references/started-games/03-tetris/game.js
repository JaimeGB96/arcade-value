'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const COLORS = [
  null,
  '#4dd0e1', // I - cyan
  '#ffd54f', // O - yellow
  '#ba68c8', // T - purple
  '#81c784', // S - green
  '#e57373', // Z - red
  '#7986cb', // J - indigo
  '#ffb74d', // L - orange
  '#fff59d', // Rayo - power-up
];

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                               // O
  [[0,3,0],[3,3,3],[0,0,0]],                  // T
  [[0,4,4],[4,4,0],[0,0,0]],                  // S
  [[5,5,0],[0,5,5],[0,0,0]],                  // Z
  [[6,0,0],[6,6,6],[0,0,0]],                  // J
  [[0,0,7],[7,7,7],[0,0,0]],                  // L
  [[8]],                                       // Rayo (power-up)
];

const LINE_SCORES = [0, 100, 300, 500, 800];
const RAYO = 8;
const POWER_EVERY = 5;
const RAYO_CELL_SCORE = 10;

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const restartBtn = document.getElementById('restart-btn');
const themeToggle = document.getElementById('theme-toggle');
const resumeBtn = document.getElementById('resume-btn');
const menuRestartBtn = document.getElementById('menu-restart-btn');
const controlsBtn = document.getElementById('controls-btn');
const menuControls = document.getElementById('menu-controls');
const startLevelEl = document.getElementById('start-level');
const levelDownBtn = document.getElementById('level-down');
const levelUpBtn = document.getElementById('level-up');

const MAX_START_LEVEL = 10;
const RESUME_INPUT_LOCK = 250; // ms sin aceptar teclas del juego tras reanudar
let startLevel = 1;
let inputLockUntil = 0;
const overlayMsg = document.getElementById('overlay-msg');
const nameForm = document.getElementById('name-form');
const nameInput = document.getElementById('name-input');
const recordsBox = document.getElementById('records');
const recordsList = document.getElementById('records-list');
const recordsStats = document.getElementById('records-stats');
const resetRecordsBtn = document.getElementById('reset-records');

const RECORDS_KEY = 'tetris-records';
const TOP_SIZE = 5;
const NAME_MAX = 12;
const skinSelect = document.getElementById('skin-select');

const THEME_KEY = 'tetris-theme';
let gridColor = '#22222e';

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;
let nextPowerAt, pendingPower;
let combo, bestComboRun, records, pendingEntry;

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function randomPiece() {
  const type = Math.floor(Math.random() * 7) + 1;
  const shape = PIECES[type].map(row => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
}

function rayoPiece() {
  const shape = PIECES[RAYO].map(row => [...row]);
  return { type: RAYO, shape, x: Math.floor(COLS / 2), y: 0 };
}

function collide(shape, ox, oy) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function rotateCW(shape) {
  const rows = shape.length, cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      result[c][rows - 1 - r] = shape[r][c];
  return result;
}

function tryRotate() {
  const rotated = rotateCW(current.shape);
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collide(rotated, current.x + kick, current.y)) {
      current.shape = rotated;
      current.x += kick;
      return;
    }
  }
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        board[current.y + r][current.x + c] = current.shape[r][c];
}

function loadRecords() {
  const empty = { top: [], bestCombo: 0, maxLines: 0 };
  try {
    const data = JSON.parse(localStorage.getItem(RECORDS_KEY));
    if (!data || !Array.isArray(data.top)) return empty;
    return {
      top: data.top
        .filter(e => e && Number.isFinite(e.score))
        .map(e => ({ name: String(e.name || 'Anónimo').slice(0, NAME_MAX), score: e.score, lines: Number(e.lines) || 0 }))
        .slice(0, TOP_SIZE),
      bestCombo: Number(data.bestCombo) || 0,
      maxLines: Number(data.maxLines) || 0,
    };
  } catch (e) {
    return empty;
  }
}

function saveRecords() {
  try { localStorage.setItem(RECORDS_KEY, JSON.stringify(records)); } catch (e) { /* almacenamiento no disponible */ }
}

// Posición (0-based) que ocuparía la puntuación en el top, o -1 si no entra
function recordRank(s) {
  if (s <= 0) return -1;
  const idx = records.top.findIndex(e => s > e.score);
  if (idx !== -1) return idx;
  return records.top.length < TOP_SIZE ? records.top.length : -1;
}

function renderRecords(highlightIdx, preview) {
  const rows = records.top.map(e => ({ name: e.name, score: e.score }));
  if (preview) rows.splice(highlightIdx, 0, { name: '← tú', score: preview.score });
  recordsList.textContent = '';
  if (!rows.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'Sin records todavía';
    recordsList.appendChild(li);
  }
  rows.slice(0, TOP_SIZE).forEach((e, i) => {
    const li = document.createElement('li');
    if (i === highlightIdx) li.className = 'highlight';
    for (const [cls, text] of [['rank', `${i + 1}.`], ['name', e.name], ['pts', e.score.toLocaleString()]]) {
      const span = document.createElement('span');
      span.className = cls;
      span.textContent = text;
      li.appendChild(span);
    }
    recordsList.appendChild(li);
  });
  recordsStats.textContent = `Mejor combo: ${records.bestCombo} · Líneas máx.: ${records.maxLines}`;
}

function commitPendingEntry() {
  if (!pendingEntry) return;
  const name = nameInput.value.trim().slice(0, NAME_MAX) || 'Anónimo';
  const rank = recordRank(pendingEntry.score);
  if (rank !== -1) {
    records.top.splice(rank, 0, { name, score: pendingEntry.score, lines: pendingEntry.lines });
    records.top = records.top.slice(0, TOP_SIZE);
    saveRecords();
  }
  pendingEntry = null;
  nameForm.classList.add('hidden');
  overlayMsg.textContent = rank !== -1 ? '¡Record guardado!' : '';
  renderRecords(rank);
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(v => v !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  if (cleared) {
    lines += cleared;
    if (lines >= nextPowerAt) {
      pendingPower = true;
      while (nextPowerAt <= lines) nextPowerAt += POWER_EVERY;
    }
    score += (LINE_SCORES[cleared] || 0) * level;
    level = startLevel + Math.floor(lines / 10);
    dropInterval = intervalForLevel(level);
    updateHUD();
  }
  return cleared;
}

function intervalForLevel(lv) {
  return Math.max(100, 1000 - (lv - 1) * 90);
}

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const gy = ghostY();
  score += (gy - current.y) * 2;
  current.y = gy;
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

function applyRayo() {
  const r = current.y, c = current.x;
  let cells = 0;
  for (let i = 0; i < ROWS; i++) {
    if (board[i][c]) { cells++; board[i][c] = 0; }
  }
  cells += board[r].filter(v => v !== 0).length;
  board.splice(r, 1);
  board.unshift(new Array(COLS).fill(0));
  score += cells * RAYO_CELL_SCORE * level;
  updateHUD();
}

function lockPiece() {
  if (current.type === RAYO) {
    applyRayo();
  } else {
    merge();
    if (clearLines()) {
      combo++;
      bestComboRun = Math.max(bestComboRun, combo);
    } else {
      combo = 0;
    }
  }
  spawn();
}

function spawn() {
  current = next;
  next = pendingPower ? rayoPiece() : randomPiece();
  pendingPower = false;
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
  drawNext();
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
}

function roundRectPath(context, x, y, w, h, r) {
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + w, y, x + w, y + h, r);
  context.arcTo(x + w, y + h, x, y + h, r);
  context.arcTo(x, y + h, x, y, r);
  context.arcTo(x, y, x + w, y, r);
  context.closePath();
}

const SKINS = {
  retro: {
    colors: COLORS,
    draw(context, px, py, size, color) {
      context.fillStyle = color;
      context.fillRect(px + 1, py + 1, size - 2, size - 2);
      context.fillStyle = 'rgba(255,255,255,0.12)';
      context.fillRect(px + 1, py + 1, size - 2, 4);
    },
  },
  neon: {
    colors: [null, '#00f0ff', '#fff700', '#d400ff', '#39ff14', '#ff1744', '#4d6bff', '#ff9100', '#ffffff'],
    draw(context, px, py, size, color) {
      context.shadowColor = color;
      context.shadowBlur = 12;
      context.strokeStyle = color;
      context.lineWidth = 2;
      context.strokeRect(px + 3, py + 3, size - 6, size - 6);
      context.shadowBlur = 0;
      context.fillStyle = color;
      context.globalAlpha *= 0.35;
      context.fillRect(px + 3, py + 3, size - 6, size - 6);
    },
  },
  pastel: {
    colors: [null, '#a8e6ef', '#fff1b8', '#e0c3f0', '#c5eac7', '#f7c1c1', '#c3c9f0', '#ffd9a8', '#fffbcf'],
    draw(context, px, py, size, color) {
      context.fillStyle = color;
      roundRectPath(context, px + 1.5, py + 1.5, size - 3, size - 3, size * 0.3);
      context.fill();
      context.fillStyle = 'rgba(255,255,255,0.45)';
      roundRectPath(context, px + size * 0.2, py + size * 0.15, size * 0.45, size * 0.18, size * 0.09);
      context.fill();
    },
  },
  pixel: {
    colors: COLORS,
    draw(context, px, py, size, color) {
      const s = size - 2, u = Math.max(2, Math.floor(s / 6));
      const x0 = px + 1, y0 = py + 1;
      context.fillStyle = color;
      context.fillRect(x0, y0, s, s);
      // textura: damero de píxeles oscuros
      context.fillStyle = 'rgba(0,0,0,0.18)';
      for (let i = 0; i * u < s; i++)
        for (let j = 0; j * u < s; j++)
          if ((i + j) % 2) context.fillRect(x0 + i * u, y0 + j * u, Math.min(u, s - i * u), Math.min(u, s - j * u));
      // bordes biselados
      context.fillStyle = 'rgba(255,255,255,0.5)';
      context.fillRect(x0, y0, s, u);
      context.fillRect(x0, y0, u, s);
      context.fillStyle = 'rgba(0,0,0,0.45)';
      context.fillRect(x0, y0 + s - u, s, u);
      context.fillRect(x0 + s - u, y0, u, s);
    },
  },
};

const SKIN_KEY = 'tetris-skin';
let skinName = 'retro';

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  const skin = SKINS[skinName];
  const color = skin.colors[colorIndex];
  context.globalAlpha = alpha ?? 1;
  skin.draw(context, x * size, y * size, size, color);
  context.globalAlpha = alpha ?? 1;
  if (colorIndex === RAYO) {
    context.fillStyle = skinName === 'neon' ? '#000' : '#333';
    context.font = `${Math.floor(size * 0.7)}px sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('⚡', x * size + size / 2, y * size + size / 2 + 1);
  }
  context.globalAlpha = 1;
}

function drawGrid() {
  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * BLOCK, 0);
    ctx.lineTo(c * BLOCK, ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * BLOCK);
    ctx.lineTo(COLS * BLOCK, r * BLOCK);
    ctx.stroke();
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      drawBlock(ctx, c, r, board[r][c], BLOCK);

  // ghost
  const gy = ghostY();
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, 0.2);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);
}

function drawNext() {
  const NB = 30;
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  const shape = next.shape;
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB);
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  showResults();
}

function showResults() {
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()}`;
  overlay.dataset.mode = 'gameover';
  restartBtn.textContent = 'Reiniciar';
  recordsBox.classList.remove('hidden');

  const msgs = [];
  if (bestComboRun > records.bestCombo) { records.bestCombo = bestComboRun; msgs.push(`¡Nuevo mejor combo: ${bestComboRun}!`); }
  if (lines > records.maxLines) { records.maxLines = lines; msgs.push(`¡Nuevo máximo de líneas: ${lines}!`); }
  if (msgs.length) saveRecords();

  const rank = recordRank(score);
  if (rank !== -1) {
    pendingEntry = { score, lines };
    msgs.unshift(`¡Entras en el top 5! Puesto #${rank + 1}`);
    nameForm.classList.remove('hidden');
    nameInput.value = '';
    renderRecords(rank, pendingEntry);
  } else {
    renderRecords(-1);
  }
  overlayMsg.textContent = msgs.join(' ');
  overlay.classList.remove('hidden');
  if (rank !== -1) nameInput.focus();
}

function showStart() {
  gameOver = true;
  board = createBoard();
  pendingEntry = null;
  overlayTitle.textContent = 'TETRIS';
  overlayScore.textContent = '';
  overlayMsg.textContent = '';
  nameForm.classList.add('hidden');
  recordsBox.classList.remove('hidden');
  restartBtn.textContent = 'Jugar';
  renderRecords(-1);
  overlay.classList.remove('hidden');
}

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  if (!paused) {
    overlay.classList.add('hidden');
    if (document.activeElement) document.activeElement.blur();
    inputLockUntil = performance.now() + RESUME_INPUT_LOCK;
    lastTime = performance.now();
    loop(lastTime);
  } else {
    cancelAnimationFrame(animId);
    overlayTitle.textContent = 'PAUSA';
    overlayScore.textContent = '';
    overlay.dataset.mode = 'pause';
    setControlsOpen(false);
    renderStartLevel();
    overlayMsg.textContent = '';
    nameForm.classList.add('hidden');
    recordsBox.classList.add('hidden');
    overlay.classList.remove('hidden');
    resumeBtn.focus();
  }
}

function setControlsOpen(open) {
  menuControls.hidden = !open;
  controlsBtn.setAttribute('aria-expanded', String(open));
  controlsBtn.textContent = open ? 'Ocultar controles' : 'Ver controles';
}

function renderStartLevel() {
  startLevelEl.textContent = startLevel;
  levelDownBtn.disabled = startLevel <= 1;
  levelUpBtn.disabled = startLevel >= MAX_START_LEVEL;
}

function changeStartLevel(delta) {
  startLevel = Math.min(MAX_START_LEVEL, Math.max(1, startLevel + delta));
  renderStartLevel();
}

function loop(ts) {
  const dt = ts - lastTime;
  lastTime = ts;
  dropAccum += dt;
  if (dropAccum >= dropInterval) {
    dropAccum = 0;
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
    } else {
      lockPiece();
    }
  }
  draw();
  if (gameOver) return;
  animId = requestAnimationFrame(loop);
}

function init() {
  commitPendingEntry();
  combo = 0;
  bestComboRun = 0;
  board = createBoard();
  score = 0;
  lines = 0;
  level = startLevel;
  paused = false;
  gameOver = false;
  dropInterval = intervalForLevel(level);
  dropAccum = 0;
  nextPowerAt = POWER_EVERY;
  pendingPower = false;
  lastTime = performance.now();
  next = randomPiece();
  spawn();
  updateHUD();
  overlay.classList.add('hidden');
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (!e.repeat) togglePause();
    return;
  }
  if (paused || gameOver) return;
  if (performance.now() < inputLockUntil) {
    if (e.code === 'Space') e.preventDefault();
    return;
  }
  switch (e.code) {
    case 'ArrowLeft':
      if (!collide(current.shape, current.x - 1, current.y)) current.x--;
      break;
    case 'ArrowRight':
      if (!collide(current.shape, current.x + 1, current.y)) current.x++;
      break;
    case 'ArrowDown':
      softDrop();
      break;
    case 'ArrowUp':
    case 'KeyX':
      tryRotate();
      break;
    case 'Space':
      e.preventDefault();
      hardDrop();
      break;
  }
  updateHUD();
});

function restartGame() {
  inputLockUntil = performance.now() + RESUME_INPUT_LOCK;
  if (document.activeElement) document.activeElement.blur();
  init();
}

restartBtn.addEventListener('click', restartGame);
menuRestartBtn.addEventListener('click', restartGame);
resumeBtn.addEventListener('click', togglePause);
controlsBtn.addEventListener('click', () => setControlsOpen(menuControls.hidden));
levelDownBtn.addEventListener('click', () => changeStartLevel(-1));
levelUpBtn.addEventListener('click', () => changeStartLevel(1));

nameForm.addEventListener('submit', e => {
  e.preventDefault();
  commitPendingEntry();
});

resetRecordsBtn.addEventListener('click', () => {
  if (!confirm('¿Borrar todos los records?')) return;
  records = { top: [], bestCombo: 0, maxLines: 0 };
  saveRecords();
  if (pendingEntry) renderRecords(recordRank(pendingEntry.score), pendingEntry);
  else renderRecords(-1);
});

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  gridColor = getComputedStyle(document.documentElement).getPropertyValue('--grid').trim() || gridColor;
  themeToggle.setAttribute('aria-checked', String(theme === 'light'));
}

function setTheme(theme) {
  applyTheme(theme);
  try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* almacenamiento no disponible */ }
  if (current) { draw(); drawNext(); }
}

themeToggle.addEventListener('click', () => {
  setTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
  themeToggle.blur(); // evita que Espacio/Enter reactiven el botón durante la partida
});

function applySkin(name) {
  skinName = name;
  document.documentElement.dataset.skin = name;
  gridColor = getComputedStyle(document.documentElement).getPropertyValue('--grid').trim() || gridColor;
  skinSelect.value = name;
}

function setSkin(name) {
  applySkin(name);
  try { localStorage.setItem(SKIN_KEY, name); } catch (e) { /* almacenamiento no disponible */ }
  if (current) { draw(); drawNext(); }
}

skinSelect.addEventListener('change', () => {
  setSkin(skinSelect.value);
  skinSelect.blur(); // evita que las flechas cambien el skin durante la partida
});

let savedSkin = null;
try { savedSkin = localStorage.getItem(SKIN_KEY); } catch (e) { /* ignorar */ }

let savedTheme = null;
try { savedTheme = localStorage.getItem(THEME_KEY); } catch (e) { /* ignorar */ }
applyTheme(savedTheme === 'light' ? 'light' : 'dark');
applySkin(savedSkin in SKINS ? savedSkin : 'retro');

records = loadRecords();
showStart();
