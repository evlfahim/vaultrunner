import { describe, it, expect } from 'vitest';
import { seedParamFromSearch, resolveSeedParam, numericSeed, shareUrl } from '../share.ts';
import { generateLevel } from '../level.ts';

describe('seedParamFromSearch', () => {
  it('reads ?seed= from a URL query string', () => {
    expect(seedParamFromSearch('?seed=vault-42')).toBe('vault-42');
    expect(seedParamFromSearch('?foo=1&seed=abc&bar=2')).toBe('abc');
  });
  it('returns null when missing or blank', () => {
    expect(seedParamFromSearch('')).toBeNull();
    expect(seedParamFromSearch('?seed=')).toBeNull();
    expect(seedParamFromSearch('?seed=%20%20')).toBeNull();
  });
});

describe('resolveSeedParam', () => {
  it('uses the URL seed when present', () => {
    expect(resolveSeedParam('?seed=hello')).toBe('hello');
  });
  it('generates a fresh random seed when absent', () => {
    const a = resolveSeedParam('', () => 0.5);
    expect(a).toMatch(/^run-/);
  });
});

describe('shareUrl', () => {
  it('builds a URL with an encoded seed', () => {
    expect(shareUrl('https://x.test', '/app/', 'a b&c')).toBe('https://x.test/app/?seed=a%20b%26c');
  });
});

describe('two loads of the same seed', () => {
  it('produce identical levels', () => {
    for (const seedParam of ['vault-42', 'hello', 'run-abc123', 'x']) {
      const seed = numericSeed(seedParam);
      const a = generateLevel(seed, 'medium');
      const b = generateLevel(seed, 'medium');
      expect(a).toEqual(b);
      expect(a.doors.map((d) => [d.distance, d.cue, d.correctLane, d.shiftFrom, d.shiftTo]))
        .toEqual(b.doors.map((d) => [d.distance, d.cue, d.correctLane, d.shiftFrom, d.shiftTo]));
    }
  });
});
