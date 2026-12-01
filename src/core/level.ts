import { DIFFICULTY_SPECS, LANE_COUNT, type Difficulty, type Door, type Lane, type Level } from './types.ts';

/** Deterministic 32-bit PRNG (mulberry32). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hash a string into a 32-bit seed (FNV-1a). */
export function hashSeed(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function pickLane(rng: () => number): Lane {
  return Math.floor(rng() * LANE_COUNT) as Lane;
}

/**
 * Generate a deterministic level from a seed and difficulty.
 * Same (seed, difficulty) always yields an identical level.
 */
export function generateLevel(seed: number, difficulty: Difficulty): Level {
  const spec = DIFFICULTY_SPECS[difficulty];
  const rng = mulberry32((seed ^ hashSeed(difficulty)) >>> 0);

  const length = spec.doorCount / spec.shiftFrequency * 1000;
  const doors: Door[] = [];

  for (let i = 0; i < spec.doorCount; i++) {
    const distance = ((i + 1) / spec.doorCount) * length + (rng() - 0.5) * (length / spec.doorCount) * 0.4;
    const cue: Lane[] = [];
    for (let j = 0; j < spec.cueLength; j++) cue.push(pickLane(rng));
    const correctLane = pickLane(rng);
    const shiftFrom = pickLane(rng);
    let shiftTo = pickLane(rng);
    if (shiftTo === shiftFrom) shiftTo = ((shiftFrom + 1) % LANE_COUNT) as Lane;
    doors.push({ id: i, distance: Math.min(length, Math.max(0, distance)), cue, correctLane, shiftFrom, shiftTo });
  }

  doors.sort((a, b) => a.distance - b.distance);
  doors.forEach((d, i) => (d.id = i));

  return { seed, difficulty, laneCount: LANE_COUNT, doors, length };
}
