/** Core domain types for VaultRunner. Pure TS, no DOM. */

export type Lane = 0 | 1 | 2;

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface Cue {
  /** Sequence of lanes flashed by the door before it shifts. */
  lanes: Lane[];
}

export interface Door {
  id: number;
  /** Distance along the track (in world units) where the door sits. */
  distance: number;
  /** Cue sequence flashed before the door shifts. */
  cue: Lane[];
  /** Lane the player must be in when passing the door. */
  correctLane: Lane;
  /** Lane the door occupies before shifting. */
  shiftFrom: Lane;
  /** Lane the door shifts to after the cue. */
  shiftTo: Lane;
}

export interface Level {
  seed: number;
  difficulty: Difficulty;
  laneCount: number;
  doors: Door[];
  /** Total track length in world units. */
  length: number;
}

export interface DifficultySpec {
  cueLength: number;
  doorCount: number;
  shiftFrequency: number; // doors per 1000 world units
}

export const LANE_COUNT = 3;

export const DIFFICULTY_SPECS: Record<Difficulty, DifficultySpec> = {
  easy: { cueLength: 2, doorCount: 10, shiftFrequency: 1.0 },
  medium: { cueLength: 3, doorCount: 16, shiftFrequency: 1.5 },
  hard: { cueLength: 4, doorCount: 22, shiftFrequency: 2.2 },
};

/** Runtime tuning derived from difficulty: speed, cue flash timing, cue range. */
export interface DifficultyRuntime {
  speed: number;
  cueInterval: number;
  cueRange: number;
}

export const DIFFICULTY_RUNTIME: Record<Difficulty, DifficultyRuntime> = {
  easy: { speed: 210, cueInterval: 0.36, cueRange: 260 },
  medium: { speed: 260, cueInterval: 0.28, cueRange: 220 },
  hard: { speed: 320, cueInterval: 0.21, cueRange: 180 },
};
