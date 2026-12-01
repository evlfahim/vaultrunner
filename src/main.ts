import './style.css';
import { generateLevel } from './core/level.ts';
import { resolveSeedParam, numericSeed, shareUrl } from './core/share.ts';
import { Game, type GhostTrail } from './core/game.ts';
import { Storage } from './core/storage.ts';
import type { Difficulty } from './core/types.ts';
import { Renderer } from './ui/render.ts';
import { SoundEngine } from './ui/sound.ts';

const seedParam = resolveSeedParam(window.location.search);
const seed = numericSeed(seedParam);
// Keep the URL shareable: reflect the effective seed (random or from URL).
try {
  const url = new URL(window.location.href);
  url.searchParams.set('seed', seedParam);
  window.history.replaceState(null, '', url.toString());
} catch { /* ignore */ }

const storage = Storage.fromLocalStorage();
const settings = storage.getSettings();
let difficulty: Difficulty = settings.difficulty;
const sound = new SoundEngine();
sound.muted = settings.muted;

// First-run: respect the OS reduced-motion preference.
try {
  if (!localStorage.getItem('vault-runner:settings') && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    storage.setSettings({ reducedMotion: true });
    sound.muted = storage.getSettings().muted;
  }
} catch { /* ignore */ }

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
syncToggleButtons();

function toggleMute(): void {
  const st = storage.getSettings();
  storage.setSettings({ muted: !st.muted });
  syncToggleButtons();
}

function toggleMotion(): void {
  const st = storage.getSettings();
  storage.setSettings({ reducedMotion: !st.reducedMotion });
  syncToggleButtons();
}

const shareBtn = document.querySelector<HTMLButtonElement>('#btn-share');
shareBtn?.addEventListener('click', async () => {
  const url = shareUrl(window.location.origin, window.location.pathname, seedParam);
  try {
    await navigator.clipboard.writeText(url);
    shareBtn.textContent = '✓';
    setTimeout(() => { shareBtn.textContent = '🔗'; }, 1200);
  } catch {
    window.prompt('Copy this link:', url);
  }
});

const muteBtn = document.querySelector<HTMLButtonElement>('#btn-mute');
const motionBtn = document.querySelector<HTMLButtonElement>('#btn-motion');
muteBtn?.addEventListener('click', () => { sound.unlock(); toggleMute(); });
motionBtn?.addEventListener('click', () => { sound.unlock(); toggleMotion(); });
  restart();
}

function syncToggleButtons(): void {
  const st = storage.getSettings();
  const shareBtn = document.querySelector<HTMLButtonElement>('#btn-share');
shareBtn?.addEventListener('click', async () => {
  const url = shareUrl(window.location.origin, window.location.pathname, seedParam);
  try {
    await navigator.clipboard.writeText(url);
    shareBtn.textContent = '✓';
    setTimeout(() => { shareBtn.textContent = '🔗'; }, 1200);
  } catch {
    window.prompt('Copy this link:', url);
  }
});

const muteBtn = document.querySelector<HTMLButtonElement>('#btn-mute');
  const motionBtn = document.querySelector<HTMLButtonElement>('#btn-motion');
  if (muteBtn) {
    muteBtn.setAttribute('aria-pressed', String(st.muted));
    muteBtn.textContent = st.muted ? '🔇' : '🔊';
  }
  if (motionBtn) {
    motionBtn.setAttribute('aria-pressed', String(st.reducedMotion));
    motionBtn.textContent = st.reducedMotion ? '🐢' : '🐇';
  }
  sound.muted = st.muted;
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
  for (const ev of game.drainEvents()) {
    if (ev === 'shift') sound.play('shift');
    else if (ev === 'clear') sound.play('clear');
    else if (ev === 'miss') sound.play('miss');
    else if (ev === 'finish') sound.play('finish');
  }
  renderer.render(game, {
    reducedMotion: settingsNow.reducedMotion,
    timeMs: time,
    best: storage.getBest(),
  });
  requestAnimationFrame(frame);
}

function onKeyDown(e: KeyboardEvent): void {
  sound.unlock();
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
    e.preventDefault();
    game.shift(-1);
  } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
    e.preventDefault();
    game.shift(1);
  } else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
    game.togglePause();
    sound.play('pause');
  } else if (e.key === 'm' || e.key === 'M') {
    toggleMute();
  } else if (e.key === 'v' || e.key === 'V') {
    toggleMotion();
  } else if (e.key === 'r' || e.key === 'R' || e.key === 'Enter' || e.key === ' ') {
    if (game.status === 'finished' || game.status === 'crashed') restart();
    else if (game.status === 'paused' && e.key !== ' ') game.resume();
  }
}

// Tap/click on canvas: left/right halves shift; tap while paused/finished resumes/restarts.
function onCanvasPointer(e: PointerEvent): void {
  sound.unlock();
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
syncToggleButtons();

function toggleMute(): void {
  const st = storage.getSettings();
  storage.setSettings({ muted: !st.muted });
  syncToggleButtons();
}

function toggleMotion(): void {
  const st = storage.getSettings();
  storage.setSettings({ reducedMotion: !st.reducedMotion });
  syncToggleButtons();
}

const shareBtn = document.querySelector<HTMLButtonElement>('#btn-share');
shareBtn?.addEventListener('click', async () => {
  const url = shareUrl(window.location.origin, window.location.pathname, seedParam);
  try {
    await navigator.clipboard.writeText(url);
    shareBtn.textContent = '✓';
    setTimeout(() => { shareBtn.textContent = '🔗'; }, 1200);
  } catch {
    window.prompt('Copy this link:', url);
  }
});

const muteBtn = document.querySelector<HTMLButtonElement>('#btn-mute');
const motionBtn = document.querySelector<HTMLButtonElement>('#btn-motion');
muteBtn?.addEventListener('click', () => { sound.unlock(); toggleMute(); });
motionBtn?.addEventListener('click', () => { sound.unlock(); toggleMotion(); });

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
  toggleMute,
  toggleMotion,
  seed,
  seedParam,
  get difficulty() { return difficulty; },
};
