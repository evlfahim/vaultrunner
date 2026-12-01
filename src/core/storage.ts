import type { Difficulty } from './types.ts';
import type { GhostTrail } from './game.ts';

/** Minimal key-value storage interface (subset of localStorage). */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface Settings {
  muted: boolean;
  reducedMotion: boolean;
  difficulty: Difficulty;
}

export interface BestRun {
  score: number;
  seed: number;
  difficulty: Difficulty;
}

export interface VaultRunnerData {
  best: BestRun | null;
  settings: Settings;
  ghosts: GhostTrail[];
}

const PREFIX = 'vault-runner:';
const KEY_BEST = `${PREFIX}best`;
const KEY_SETTINGS = `${PREFIX}settings`;
const KEY_GHOSTS = `${PREFIX}ghosts`;

const DEFAULT_SETTINGS: Settings = {
  muted: false,
  reducedMotion: false,
  difficulty: 'medium',
};

const MAX_GHOSTS = 3;

function isDifficulty(v: unknown): v is Difficulty {
  return v === 'easy' || v === 'medium' || v === 'hard';
}

function isGhostTrail(v: unknown): v is GhostTrail {
  if (typeof v !== 'object' || v === null) return false;
  const g = v as Record<string, unknown>;
  if (typeof g.seed !== 'number') return false;
  if (!isDifficulty(g.difficulty)) return false;
  if (typeof g.score !== 'number') return false;
  if (!Array.isArray(g.samples)) return false;
  return g.samples.every(
    (s) =>
      typeof s === 'object' &&
      s !== null &&
      typeof (s as Record<string, unknown>).distance === 'number' &&
      ((s as Record<string, unknown>).lane === 0 ||
        (s as Record<string, unknown>).lane === 1 ||
        (s as Record<string, unknown>).lane === 2),
  );
}

function parseJSON<T>(raw: string | null): T | null {
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/**
 * localStorage wrapper for VaultRunner. All methods are safe:
 * storage failures (private mode, quota) degrade to in-memory defaults.
 */
export class Storage {
  private readonly store: KeyValueStorage | null;

  constructor(store: KeyValueStorage | null) {
    this.store = store;
  }

  static fromLocalStorage(store?: KeyValueStorage | null): Storage {
    if (store !== undefined) return new Storage(store);
    try {
      if (typeof localStorage !== 'undefined') return new Storage(localStorage);
    } catch {
      // ignore
    }
    return new Storage(null);
  }

  private read(key: string): string | null {
    try {
      return this.store?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  private write(key: string, value: string): void {
    try {
      this.store?.setItem(key, value);
    } catch {
      // ignore quota/security errors
    }
  }

  getBest(): BestRun | null {
    const raw = parseJSON<BestRun>(this.read(KEY_BEST));
    if (!raw) return null;
    if (typeof raw.score !== 'number' || typeof raw.seed !== 'number') return null;
    if (!isDifficulty(raw.difficulty)) return null;
    return { score: raw.score, seed: raw.seed, difficulty: raw.difficulty };
  }

  /** Record a run result; keeps the higher score. Returns true if it improved. */
  recordRun(score: number, seed: number, difficulty: Difficulty): boolean {
    const prev = this.getBest();
    if (prev && score <= prev.score) return false;
    this.write(KEY_BEST, JSON.stringify({ score, seed, difficulty }));
    return true;
  }

  getSettings(): Settings {
    const raw = parseJSON<Partial<Settings>>(this.read(KEY_SETTINGS));
    if (!raw) return { ...DEFAULT_SETTINGS };
    return {
      muted: typeof raw.muted === 'boolean' ? raw.muted : DEFAULT_SETTINGS.muted,
      reducedMotion:
        typeof raw.reducedMotion === 'boolean' ? raw.reducedMotion : DEFAULT_SETTINGS.reducedMotion,
      difficulty: isDifficulty(raw.difficulty) ? raw.difficulty : DEFAULT_SETTINGS.difficulty,
    };
  }

  setSettings(patch: Partial<Settings>): Settings {
    const next = { ...this.getSettings(), ...patch };
    if (!isDifficulty(next.difficulty)) next.difficulty = DEFAULT_SETTINGS.difficulty;
    this.write(KEY_SETTINGS, JSON.stringify(next));
    return next;
  }

  getGhosts(): GhostTrail[] {
    const raw = parseJSON<unknown>(this.read(KEY_GHOSTS));
    if (!Array.isArray(raw)) return [];
    return raw.filter(isGhostTrail).slice(-MAX_GHOSTS);
  }

  addGhost(ghost: GhostTrail): GhostTrail[] {
    const ghosts = [...this.getGhosts(), ghost].slice(-MAX_GHOSTS);
    this.write(KEY_GHOSTS, JSON.stringify(ghosts));
    return ghosts;
  }

  clearGhosts(): void {
    try {
      this.store?.removeItem(KEY_GHOSTS);
    } catch {
      // ignore
    }
  }

  reset(): void {
    try {
      this.store?.removeItem(KEY_BEST);
      this.store?.removeItem(KEY_SETTINGS);
      this.store?.removeItem(KEY_GHOSTS);
    } catch {
      // ignore
    }
  }
}
