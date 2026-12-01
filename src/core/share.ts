import { hashSeed } from './level.ts';

/** Parse the ?seed= query param into a string seed (or null). */
export function seedParamFromSearch(search: string): string | null {
  const params = new URLSearchParams(search);
  const raw = params.get('seed');
  if (raw === null) return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** Resolve the effective seed string for a URL (or a fresh random one). */
export function resolveSeedParam(search: string, random: () => number = Math.random): string {
  const fromUrl = seedParamFromSearch(search);
  if (fromUrl !== null) return fromUrl;
  return `run-${Math.floor(random() * 0xffffffff).toString(36)}`;
}

/** Numeric seed used for level generation. */
export function numericSeed(seedParam: string): number {
  return hashSeed(seedParam);
}

/** Build a shareable URL for a seed param. */
export function shareUrl(origin: string, pathname: string, seedParam: string): string {
  return `${origin}${pathname}?seed=${encodeURIComponent(seedParam)}`;
}
