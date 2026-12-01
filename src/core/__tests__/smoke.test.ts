import { describe, it, expect } from 'vitest';
import { generateLevel } from '../level.ts';
import { Game } from '../game.ts';
import { DIFFICULTY_RUNTIME, DIFFICULTY_SPECS, type Difficulty } from '../types.ts';

describe('headless smoke: full runs per difficulty', () => {
  const difficulties: Difficulty[] = ['easy', 'medium', 'hard'];

  it.each(difficulties)('completes a full run for %s', (difficulty) => {
    const level = generateLevel(2026, difficulty);
    const game = new Game(level);
    const runtime = DIFFICULTY_RUNTIME[difficulty];
    expect(game.speed).toBeCloseTo(runtime.speed);

    let guard = 0;
    while (game.status === 'running' && guard++ < 100000) {
      // Auto-play: move toward the correct lane of the next door.
      const next = level.doors.find((d) => d.distance > game.distance);
      if (next && next.distance - game.distance < 120 && game.lane !== next.correctLane) {
        game.setLane(next.correctLane);
      }
      game.tick(1 / 60);
    }
    expect(game.status).toBe('finished');
    expect(game.distance).toBeGreaterThanOrEqual(level.length);
    expect(game.cleared + game.missed).toBe(level.doors.length);
    expect(game.score).toBeGreaterThanOrEqual(0);
  });

  it('scales cue length, door count, and speed across tiers', () => {
    const easy = generateLevel(7, 'easy');
    const medium = generateLevel(7, 'medium');
    const hard = generateLevel(7, 'hard');
    expect(easy.doors[0].cue.length).toBeLessThan(medium.doors[0].cue.length);
    expect(medium.doors[0].cue.length).toBeLessThan(hard.doors[0].cue.length);
    expect(easy.doors.length).toBeLessThan(medium.doors.length);
    expect(medium.doors.length).toBeLessThan(hard.doors.length);
    expect(DIFFICULTY_RUNTIME.easy.speed).toBeLessThan(DIFFICULTY_RUNTIME.medium.speed);
    expect(DIFFICULTY_RUNTIME.medium.speed).toBeLessThan(DIFFICULTY_RUNTIME.hard.speed);
    expect(DIFFICULTY_RUNTIME.easy.cueInterval).toBeGreaterThan(DIFFICULTY_RUNTIME.hard.cueInterval);
    expect(DIFFICULTY_SPECS.easy.cueLength).toBe(2);
    expect(DIFFICULTY_SPECS.hard.cueLength).toBe(4);
  });
});
