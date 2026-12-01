import { describe, it, expect } from 'vitest';
import { generateLevel, mulberry32, hashSeed } from '../level.ts';
import { DIFFICULTY_SPECS, LANE_COUNT, type Difficulty } from '../types.ts';

describe('mulberry32', () => {
  it('is deterministic for the same seed', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 100; i++) expect(a()).toBe(b());
  });

  it('produces values in [0, 1)', () => {
    const rng = mulberry32(7);
    for (let i = 0; i < 1000; i++) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('differs across seeds', () => {
    const a = mulberry32(1);
    const b = mulberry32(2);
    const seqA = Array.from({ length: 10 }, () => a());
    const seqB = Array.from({ length: 10 }, () => b());
    expect(seqA).not.toEqual(seqB);
  });
});

describe('hashSeed', () => {
  it('is deterministic and differs for different inputs', () => {
    expect(hashSeed('vault')).toBe(hashSeed('vault'));
    expect(hashSeed('vault')).not.toBe(hashSeed('vault2'));
  });
});

describe('generateLevel', () => {
  const difficulties: Difficulty[] = ['easy', 'medium', 'hard'];

  it('is deterministic for the same seed and difficulty', () => {
    const a = generateLevel(1234, 'medium');
    const b = generateLevel(1234, 'medium');
    expect(a).toEqual(b);
  });

  it('differs across seeds', () => {
    const a = generateLevel(1, 'medium');
    const b = generateLevel(2, 'medium');
    expect(a.doors.map((d) => d.distance)).not.toEqual(b.doors.map((d) => d.distance));
  });

  it('differs across difficulties for the same seed', () => {
    const a = generateLevel(99, 'easy');
    const b = generateLevel(99, 'hard');
    expect(a.doors.length).not.toBe(b.doors.length);
  });

  it.each(difficulties)('produces a valid level for %s', (difficulty) => {
    const level = generateLevel(2026, difficulty);
    const spec = DIFFICULTY_SPECS[difficulty];
    expect(level.seed).toBe(2026);
    expect(level.difficulty).toBe(difficulty);
    expect(level.laneCount).toBe(LANE_COUNT);
    expect(level.doors).toHaveLength(spec.doorCount);
    expect(level.length).toBeCloseTo((spec.doorCount / spec.shiftFrequency) * 1000);

    for (const door of level.doors) {
      expect(door.cue).toHaveLength(spec.cueLength);
      for (const lane of door.cue) expect(lane).toBeGreaterThanOrEqual(0);
      expect(door.correctLane).toBeGreaterThanOrEqual(0);
      expect(door.correctLane).toBeLessThan(LANE_COUNT);
      expect(door.shiftFrom).toBeGreaterThanOrEqual(0);
      expect(door.shiftFrom).toBeLessThan(LANE_COUNT);
      expect(door.shiftTo).toBeGreaterThanOrEqual(0);
      expect(door.shiftTo).toBeLessThan(LANE_COUNT);
      expect(door.shiftTo).not.toBe(door.shiftFrom);
      expect(door.distance).toBeGreaterThanOrEqual(0);
      expect(door.distance).toBeLessThanOrEqual(level.length);
    }

    // sorted by distance, ids reassigned sequentially
    for (let i = 1; i < level.doors.length; i++) {
      expect(level.doors[i].distance).toBeGreaterThanOrEqual(level.doors[i - 1].distance);
    }
    level.doors.forEach((d, i) => expect(d.id).toBe(i));
  });

  it('scales cue length and door count with difficulty', () => {
    const easy = generateLevel(5, 'easy');
    const medium = generateLevel(5, 'medium');
    const hard = generateLevel(5, 'hard');
    expect(easy.doors[0].cue.length).toBeLessThan(medium.doors[0].cue.length);
    expect(medium.doors[0].cue.length).toBeLessThan(hard.doors[0].cue.length);
    expect(easy.doors.length).toBeLessThan(medium.doors.length);
    expect(medium.doors.length).toBeLessThan(hard.doors.length);
  });
});
