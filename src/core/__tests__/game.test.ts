import { describe, it, expect } from 'vitest';
import { generateLevel } from '../level.ts';
import { Game } from '../game.ts';
import type { Lane } from '../types.ts';

function makeGame(seed = 42, difficulty: 'easy' | 'medium' | 'hard' = 'medium', opts = {}) {
  const level = generateLevel(seed, difficulty);
  return new Game(level, opts);
}

describe('cue recall', () => {
  it('returns null when no door is within cue range', () => {
    const game = makeGame();
    expect(game.activeCue).toBeNull();
  });

  it('exposes the cue of the next door once within range', () => {
    const game = makeGame();
    const next = game.level.doors[0];
    // advance until within cue range
    while (game.distance < next.distance - 200) game.tick(0.05);
    const cue = game.activeCue;
    expect(cue).not.toBeNull();
    expect(cue!.doorId).toBe(next.id);
    expect(cue!.lanes).toEqual(next.cue);
  });

  it('advances the cue index over time and marks done after the sequence', () => {
    const game = makeGame(42, 'easy', { cueInterval: 0.1 });
    const next = game.level.doors[0];
    while (game.distance < next.distance - 100) game.tick(0.05);
    const before = game.activeCue!.index;
    game.tick(0.15);
    const after = game.activeCue!;
    expect(after.index).toBeGreaterThanOrEqual(before);
    // run until cue is done
    for (let i = 0; i < 100 && !game.activeCue?.done; i++) game.tick(0.05);
    expect(game.activeCue?.done).toBe(true);
  });
});

describe('scoring', () => {
  it('awards 100 points for a cleared door with combo 1', () => {
    const game = makeGame(1, 'easy');
    const door = game.level.doors[0];
    game.setLane(door.correctLane);
    while (game.distance < door.distance) game.tick(0.05);
    expect(game.cleared).toBe(1);
    expect(game.score).toBe(100);
    expect(game.combo).toBe(1);
  });

  it('increases score with combo (100 + 25*(combo-1))', () => {
    const game = makeGame(1, 'easy');
    for (const door of game.level.doors) {
      game.setLane(door.correctLane);
      while (game.distance < door.distance) game.tick(0.05);
    }
    // all doors cleared, combo = doorCount
    const n = game.level.doors.length;
    let expected = 0;
    for (let i = 1; i <= n; i++) expected += 100 + (i - 1) * 25;
    expect(game.cleared).toBe(n);
    expect(game.score).toBe(expected);
    expect(game.bestCombo).toBe(n);
  });

  it('resets combo on a miss and awards no points', () => {
    const game = makeGame(1, 'easy');
    const door = game.level.doors[0];
    // pick a wrong lane
    const wrong = ((door.correctLane + 1) % 3) as Lane;
    game.setLane(wrong);
    while (game.distance < door.distance) game.tick(0.05);
    expect(game.missed).toBe(1);
    expect(game.score).toBe(0);
    expect(game.combo).toBe(0);
  });

  it('finishes the run at track end', () => {
    const game = makeGame(1, 'easy');
    while (game.status === 'running') {
      const next = game.level.doors.find((d) => game.distance < d.distance);
      if (next) game.setLane(next.correctLane);
      game.tick(0.1);
    }
    expect(game.status).toBe('finished');
    expect(game.progress).toBe(1);
  });
});

describe('lane shifting and pause', () => {
  it('shifts lanes within bounds', () => {
    const game = makeGame();
    expect(game.lane).toBe(1);
    game.shift(-1);
    expect(game.lane).toBe(0);
    game.shift(-1);
    expect(game.lane).toBe(0);
    game.shift(1);
    expect(game.lane).toBe(1);
  });

  it('does not advance while paused', () => {
    const game = makeGame();
    game.pause();
    const d = game.distance;
    game.tick(0.5);
    expect(game.distance).toBe(d);
    game.resume();
    game.tick(0.5);
    expect(game.distance).toBeGreaterThan(d);
  });
});

describe('ghosts', () => {
  it('records a trail and caps ghosts at maxGhosts', () => {
    const game = makeGame(1, 'easy', { maxGhosts: 2 });
    game.addGhost({ seed: 1, difficulty: 'easy', score: 10, samples: [] });
    game.addGhost({ seed: 2, difficulty: 'easy', score: 20, samples: [] });
    game.addGhost({ seed: 3, difficulty: 'easy', score: 30, samples: [] });
    expect(game.ghosts).toHaveLength(2);
    expect(game.ghosts[0].seed).toBe(2);
  });

  it('builds a ghost from the run', () => {
    const game = makeGame(1, 'easy');
    for (let i = 0; i < 20; i++) game.tick(0.1);
    const ghost = game.getGhost();
    expect(ghost.seed).toBe(1);
    expect(ghost.difficulty).toBe('easy');
    expect(ghost.samples.length).toBeGreaterThan(0);
  });
});

describe('game events', () => {
  it('queues shift/clear/miss/finish events and drains them', () => {
    const level = generateLevel(42, 'easy');
    const game = new Game(level);
    game.shift(1);
    expect(game.drainEvents()).toContain('shift');
    expect(game.drainEvents()).toEqual([]);
    // run to completion
    let guard = 0;
    while (game.status === 'running' && guard++ < 10000) {
      const next = game.level.doors.find((d) => game.distance < d.distance);
      if (next) game.setLane(next.correctLane);
      game.tick(0.05);
    }
    const evs = game.drainEvents();
    expect(evs).toContain('finish');
  });
});

describe('crash mechanic', () => {
  it('crashes after 3 consecutive missed doors', () => {
    const game = makeGame(1, 'easy');
    // force all doors missed by picking a wrong lane each time
    let guard = 0;
    while (game.status === 'running' && guard++ < 10000) {
      const next = game.level.doors.find((d) => game.distance < d.distance);
      if (next) {
        const wrong = ((next.correctLane + 1) % 3) as Lane;
        game.setLane(wrong);
      }
      game.tick(0.05);
    }
    expect(game.status).toBe('crashed');
    expect(game.missed).toBeGreaterThanOrEqual(3);
  });

  it('resets the consecutive-miss counter on a clear', () => {
    const game = makeGame(1, 'easy');
    const doors = game.level.doors;
    // clear first door
    game.setLane(doors[0].correctLane);
    while (game.distance < doors[0].distance) game.tick(0.05);
    // miss next two
    for (let i = 1; i <= 2; i++) {
      const d = doors[i];
      const wrong = ((d.correctLane + 1) % 3) as Lane;
      game.setLane(wrong);
      while (game.distance < d.distance) game.tick(0.05);
    }
    expect(game.status).toBe('running');
    expect(game.missed).toBe(2);
  });

  it('emits a crash event and stops ticking', () => {
    const game = makeGame(1, 'easy', { maxConsecutiveMisses: 1 });
    const d = game.level.doors[0];
    const wrong = ((d.correctLane + 1) % 3) as Lane;
    game.setLane(wrong);
    while (game.distance < d.distance) game.tick(0.05);
    expect(game.status).toBe('crashed');
    expect(game.drainEvents()).toContain('crash');
    const dist = game.distance;
    game.tick(0.5);
    expect(game.distance).toBe(dist);
  });
});
