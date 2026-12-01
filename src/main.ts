import './style.css';
import { generateLevel, hashSeed } from './core/level.ts';
import { Game, type GhostTrail } from './core/game.ts';
import { Storage } from './core/storage.ts';
import type { Difficulty } from './core/types.ts';
import { Renderer } from './ui/render.ts';

const params = new URLSearchParams(window.location.search);
const seedParam = params.get('seed');
const seed = seedParam !== null ? hashSeed(seedParam) : Math.floor(Math.random() * 0xffffffff);

const storage = Storage.fromLocalStorage();
const settings = storage.getSettings();
let difficulty: Difficulty = settings.difficulty;

const canvasEl = document.querySelector<HTMLCanvasElement>('#game');
if (!canvasEl) throw new Error('Canvas #game not found');
const canvas: HTMLCanvasElement = canvasEl;
const renderer = new Renderer(canvas);

let game = new Game(generateLevel(seed, difficulty), { ghosts: storage.getGhosts() });

function setDifficulty(next: Difficulty): void {
  if (next === difficulty) return;
  difficulty = next;
  storage.setSettings({ difficulty: next });
  syncDifficultyButtons();
  restart();
}

function syncDifficultyButtons(): void {
  document.querySelectorAll<HTMLButtonElement>('#difficulty-controls button').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.difficulty === difficulty));
  });
}
let lastTime = 0;
let runEnded = false;

function currentGhosts(): GhostTrail[] {
  return storage.getGhosts();
}

function endRun(): void {
  if (runEnded) return;
  runEnded = true;
  const ghost = game.getGhost();
  storage.addGhost(ghost);
  storage.recordRun(game.score, seed, difficulty);
}

function restart(): void {
  runEnded = false;
  game = new Game(generateLevel(seed, difficulty), { ghosts: currentGhosts() });
}

function frame(time: number): void {
  const dt = lastTime === 0 ? 0 : Math.min((time - lastTime) / 1000, 0.05);
  lastTime = time;
  if (game.status === 'running') {
    game.tick(dt);
    const st: string = game.status;
    if (st === 'finished' || st === 'crashed') endRun();
  }
  const settingsNow = storage.getSettings();
  renderer.render(game, {
    reducedMotion: settingsNow.reducedMotion,
    timeMs: time,
    best: storage.getBest(),
  });
  requestAnimationFrame(frame);
}

function onKeyDown(e: KeyboardEvent): void {
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
    e.preventDefault();
    game.shift(-1);
  } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
    e.preventDefault();
    game.shift(1);
  } else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
    game.togglePause();
  } else if (e.key === 'r' || e.key === 'R' || e.key === 'Enter' || e.key === ' ') {
    if (game.status === 'finished' || game.status === 'crashed') restart();
    else if (game.status === 'paused' && e.key !== ' ') game.resume();
  }
}

// Tap/click on canvas: left/right halves shift; tap while paused/finished resumes/restarts.
function onCanvasPointer(e: PointerEvent): void {
  if (game.status === 'paused') { game.resume(); return; }
  if (game.status === 'finished' || game.status === 'crashed') { restart(); return; }
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  game.shift(x < rect.width / 2 ? -1 : 1);
}

document.querySelectorAll<HTMLButtonElement>('#difficulty-controls button').forEach((btn) => {
  btn.addEventListener('click', () => {
    const d = btn.dataset.difficulty as Difficulty | undefined;
    if (d === 'easy' || d === 'medium' || d === 'hard') setDifficulty(d);
  });
});
syncDifficultyButtons();

const btnLeft = document.querySelector<HTMLButtonElement>('#btn-left');
const btnRight = document.querySelector<HTMLButtonElement>('#btn-right');
btnLeft?.addEventListener('pointerdown', (e) => { e.preventDefault(); game.shift(-1); });
btnRight?.addEventListener('pointerdown', (e) => { e.preventDefault(); game.shift(1); });

window.addEventListener('keydown', onKeyDown);
canvas.addEventListener('pointerdown', onCanvasPointer);
window.addEventListener('resize', () => renderer.resize());

renderer.resize();
requestAnimationFrame(frame);

// Expose for smoke tests / debugging.
(window as unknown as { __vaultRunner: unknown }).__vaultRunner = {
  get game() { return game; },
  restart,
  setDifficulty,
  seed,
  get difficulty() { return difficulty; },
};
