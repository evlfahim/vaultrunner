import { describe, it, expect, beforeEach } from 'vitest';
import { Storage } from '../storage.ts';
import type { KeyValueStorage } from '../storage.ts';

class MemoryStorage implements KeyValueStorage {
  private map = new Map<string, string>();
  getItem(key: string) { return this.map.has(key) ? this.map.get(key)! : null; }
  setItem(key: string, value: string) { this.map.set(key, value); }
  removeItem(key: string) { this.map.delete(key); }
}

describe('Storage', () => {
  let store: MemoryStorage;
  let storage: Storage;

  beforeEach(() => {
    store = new MemoryStorage();
    storage = new Storage(store);
  });

  it('returns null best and defaults when empty', () => {
    expect(storage.getBest()).toBeNull();
    expect(storage.getSettings()).toEqual({ muted: false, reducedMotion: false, difficulty: 'medium' });
    expect(storage.getGhosts()).toEqual([]);
  });

  it('records a best run and keeps the higher score', () => {
    expect(storage.recordRun(100, 1, 'easy')).toBe(true);
    expect(storage.recordRun(50, 2, 'easy')).toBe(false);
    expect(storage.recordRun(150, 3, 'hard')).toBe(true);
    const best = storage.getBest();
    expect(best).toEqual({ score: 150, seed: 3, difficulty: 'hard' });
  });

  it('persists settings with validation', () => {
    storage.setSettings({ muted: true, difficulty: 'hard' });
    const s = storage.getSettings();
    expect(s.muted).toBe(true);
    expect(s.difficulty).toBe('hard');
    expect(s.reducedMotion).toBe(false);
    storage.setSettings({ difficulty: 'bogus' as never });
    expect(storage.getSettings().difficulty).toBe('medium');
  });

  it('caps ghosts at 3 and validates entries', () => {
    for (let i = 0; i < 5; i++) {
      storage.addGhost({ seed: i, difficulty: 'easy', score: i * 10, samples: [{ distance: 1, lane: 1 }] });
    }
    const ghosts = storage.getGhosts();
    expect(ghosts).toHaveLength(3);
    expect(ghosts[0].seed).toBe(2);
  });

  it('survives corrupt JSON', () => {
    store.setItem('vault-runner:best', '{not json');
    store.setItem('vault-runner:settings', '[1,2,3]');
    store.setItem('vault-runner:ghosts', '"nope"');
    expect(storage.getBest()).toBeNull();
    expect(storage.getSettings().difficulty).toBe('medium');
    expect(storage.getGhosts()).toEqual([]);
  });

  it('reset clears everything', () => {
    storage.recordRun(100, 1, 'easy');
    storage.setSettings({ muted: true });
    storage.addGhost({ seed: 1, difficulty: 'easy', score: 1, samples: [] });
    storage.reset();
    expect(storage.getBest()).toBeNull();
    expect(storage.getSettings().muted).toBe(false);
    expect(storage.getGhosts()).toEqual([]);
  });

  it('degrades gracefully with no store', () => {
    const s = new Storage(null);
    expect(s.getBest()).toBeNull();
    s.recordRun(10, 1, 'easy'); // no throw
    expect(s.getSettings().difficulty).toBe('medium');
  });
});

describe('Storage reload persistence', () => {
  it('keeps best run and settings across instances (simulated reload)', () => {
    const store = new MemoryStorage();
    const first = new Storage(store);
    first.recordRun(250, 7, 'hard');
    first.setSettings({ muted: true, difficulty: 'hard', reducedMotion: true });
    first.addGhost({ seed: 7, difficulty: 'hard', score: 250, samples: [{ distance: 10, lane: 1 }] });

    // Simulate a page reload: new Storage instance over the same backing store
    const second = new Storage(store);
    expect(second.getBest()).toEqual({ score: 250, seed: 7, difficulty: 'hard' });
    expect(second.getSettings()).toEqual({ muted: true, difficulty: 'hard', reducedMotion: true });
    expect(second.getGhosts()).toHaveLength(1);
  });
});
