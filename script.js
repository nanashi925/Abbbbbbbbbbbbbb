const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const COLORS = {
  I: '#00f0f0', O: '#f0f000', T: '#a000f0', S: '#00f000', Z: '#f00000', J: '#0000f0', L: '#f0a000'
};

const SHAPES = {
  I: [[1, 1, 1, 1]],
  O: [[1, 1], [1, 1]],
  T: [[0, 1, 0], [1, 1, 1]],
  S: [[0, 1, 1], [1, 1, 0]],
  Z: [[1, 1, 0], [0, 1, 1]],
  J: [[1, 0, 0], [1, 1, 1]],
  L: [[0, 0, 1], [1, 1, 1]],
};

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const levelEl = document.getElementById('level');
const linesEl = document.getElementById('lines');
const restartBtn = document.getElementById('restart');

let board;
let current;
let score;
let lines;
let level;
let dropCounter;
let dropInterval;
let lastTime;
let gameOver;
let paused;

function createBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
}

function randomType() {
  const types = Object.keys(SHAPES);
  return types[(Math.random() * types.length) | 0];
}

function spawn() {
  const type = randomType();
  const shape = SHAPES[type].map((row) => [...row]);
  return {
    x: ((COLS - shape[0].length) / 2) | 0,
    y: 0,
    shape,
    type,
  };
}

function collide(piece, ox = 0, oy = 0, shape = piece.shape) {
  for (let y = 0; y < shape.length; y++) {
    for (let x = 0; x < shape[y].length; x++) {
      if (!shape[y][x]) continue;
      const nx = piece.x + x + ox;
      const ny = piece.y + y + oy;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function rotate(shape) {
  const h = shape.length;
  const w = shape[0].length;
  const out = Array.from({ length: w }, () => Array(h).fill(0));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      out[x][h - y - 1] = shape[y][x];
    }
  }
  return out;
}

function merge(piece) {
  piece.shape.forEach((row, y) => {
    row.forEach((v, x) => {
      if (v && piece.y + y >= 0) board[piece.y + y][piece.x + x] = piece.type;
    });
  });
}

function clearLines() {
  let cleared = 0;
  for (let y = ROWS - 1; y >= 0; y--) {
    if (board[y].every(Boolean)) {
      board.splice(y, 1);
      board.unshift(Array(COLS).fill(0));
      cleared++;
      y++;
    }
  }
  if (cleared > 0) {
    const points = [0, 100, 300, 500, 800];
    score += points[cleared] * level;
    lines += cleared;
    level = 1 + Math.floor(lines / 10);
    dropInterval = Math.max(120, 800 - (level - 1) * 60);
    updateStats();
  }
}

function updateStats() {
  scoreEl.textContent = score;
  levelEl.textContent = level;
  linesEl.textContent = lines;
}

function drawCell(x, y, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x * BLOCK, y * BLOCK, BLOCK, BLOCK);
  ctx.strokeStyle = '#111';
  ctx.strokeRect(x * BLOCK, y * BLOCK, BLOCK, BLOCK);
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const cell = board[y][x];
      if (cell) drawCell(x, y, COLORS[cell]);
    }
  }
  current.shape.forEach((row, y) => {
    row.forEach((v, x) => {
      if (v) drawCell(current.x + x, current.y + y, COLORS[current.type]);
    });
  });

  if (gameOver || paused) {
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 36px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(gameOver ? 'GAME OVER' : 'PAUSED', canvas.width / 2, canvas.height / 2);
    ctx.font = '16px sans-serif';
    if (gameOver) ctx.fillText('Rでリスタート', canvas.width / 2, canvas.height / 2 + 30);
  }
}

function step(time = 0) {
  if (gameOver || paused) {
    draw();
    requestAnimationFrame(step);
    return;
  }

  const delta = time - lastTime;
  lastTime = time;
  dropCounter += delta;

  if (dropCounter > dropInterval) {
    drop();
  }

  draw();
  requestAnimationFrame(step);
}

function drop() {
  if (!collide(current, 0, 1)) {
    current.y++;
  } else {
    merge(current);
    clearLines();
    current = spawn();
    if (collide(current)) gameOver = true;
  }
  dropCounter = 0;
}

function hardDrop() {
  while (!collide(current, 0, 1)) current.y++;
  drop();
}

function move(dir) {
  if (!collide(current, dir, 0)) current.x += dir;
}

function spin() {
  const rotated = rotate(current.shape);
  if (!collide(current, 0, 0, rotated)) {
    current.shape = rotated;
    return;
  }
  for (const kick of [-1, 1, -2, 2]) {
    if (!collide(current, kick, 0, rotated)) {
      current.x += kick;
      current.shape = rotated;
      return;
    }
  }
}

function reset() {
  board = createBoard();
  current = spawn();
  score = 0;
  lines = 0;
  level = 1;
  dropCounter = 0;
  dropInterval = 800;
  lastTime = 0;
  gameOver = false;
  paused = false;
  updateStats();
}

document.addEventListener('keydown', (e) => {
  if (e.code === 'KeyP') {
    paused = !paused;
    return;
  }
  if (gameOver && e.code === 'KeyR') {
    reset();
    return;
  }
  if (gameOver || paused) return;

  if (e.code === 'ArrowLeft') move(-1);
  else if (e.code === 'ArrowRight') move(1);
  else if (e.code === 'ArrowDown') drop();
  else if (e.code === 'ArrowUp') spin();
  else if (e.code === 'Space') hardDrop();
});

restartBtn.addEventListener('click', reset);

reset();
step();
