import type { Game } from '../core/game.ts';
import type { Lane } from '../core/types.ts';

export interface RenderOptions {
  /** Reduced motion: disable pulsing/glow animations. */
  reducedMotion?: boolean;
  /** Wall-clock time in ms for animation phase. */
  timeMs?: number;
  /** Best run to display in the HUD/overlays. */
  best?: { score: number; seed: number; difficulty: string } | null;
}

const LANE_COLORS = ['#ff6b6b', '#ffd166', '#6bcB77'];
const LANE_COUNT = 3;

/**
 * Canvas renderer for VaultRunner. Draws the track, lanes, doors, cue flashes,
 * ghost echoes, the player, and the HUD. Purely presentational — reads state
 * from the core Game instance.
 */
export class Renderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 0;
  private height = 0;
  private dpr = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
  }

  /** Resize the canvas to fit its CSS box, accounting for devicePixelRatio. */
  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(1, Math.floor(rect.width));
    this.height = Math.max(1, Math.floor(rect.height));
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  render(game: Game, opts: RenderOptions = {}): void {
    if (this.width === 0 || this.height === 0) this.resize();
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const reduced = opts.reducedMotion ?? false;
    const t = (opts.timeMs ?? 0) / 1000;
    const best = opts.best ?? null;

    // Background
    ctx.fillStyle = '#0d1020';
    ctx.fillRect(0, 0, w, h);

    const hudH = 56;
    const trackTop = hudH + 8;
    const trackBottom = h - 8;
    const trackH = trackBottom - trackTop;
    const laneH = trackH / LANE_COUNT;

    // Track lanes
    for (let i = 0; i < LANE_COUNT; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#141a30' : '#11162a';
      ctx.fillRect(0, trackTop + i * laneH, w, laneH);
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, trackTop + i * laneH);
      ctx.lineTo(w, trackTop + i * laneH);
      ctx.stroke();
    }

    // Scrolling grid ticks to convey motion
    const scroll = (game.distance % 100) / 100;
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    for (let x = -scroll * 100; x < w; x += 100) {
      ctx.beginPath();
      ctx.moveTo(x, trackTop);
      ctx.lineTo(x, trackBottom);
      ctx.stroke();
    }

    // Ghost echoes (translucent trails from previous runs)
    for (const ghost of game.ghosts) {
      this.drawGhost(ghost.samples, game, trackTop, laneH, w);
    }

    // Doors
    const viewDistance = 900; // world units visible ahead
    const pxPerUnit = w / viewDistance;
    for (const d of game.level.doors) {
      const rel = d.distance - game.distance;
      if (rel < -60 || rel > viewDistance) continue;
      const x = w * 0.22 + rel * pxPerUnit;
      const lane = d.correctLane;
      const y = trackTop + lane * laneH;
      const isCleared = game.distance >= d.distance;
      // Door body: occupies shiftFrom lane before passing, shiftTo after
      const doorLane = rel > 0 ? d.shiftFrom : d.shiftTo;
      const dy = trackTop + doorLane * laneH;
      const pulse = reduced ? 0 : (Math.sin(t * 6) + 1) / 2;
      ctx.fillStyle = isCleared ? 'rgba(107,203,119,0.85)' : `rgba(255,209,102,${0.55 + pulse * 0.35})`;
      ctx.fillRect(x - 6, dy + laneH * 0.12, 12, laneH * 0.76);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.strokeRect(x - 6, dy + laneH * 0.12, 12, laneH * 0.76);
      // Correct-lane marker
      ctx.fillStyle = 'rgba(107,203,119,0.9)';
      ctx.beginPath();
      ctx.arc(x, y + laneH / 2, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cue flash for the active door
    const cue = game.activeCue;
    if (cue && !cue.done) {
      const door = game.level.doors.find((d) => d.id === cue.doorId);
      if (door) {
        const rel = door.distance - game.distance;
        const x = w * 0.22 + rel * pxPerUnit;
        const litLane = cue.lanes[cue.index];
        if (litLane !== undefined) {
          const y = trackTop + litLane * laneH;
          const pulse = reduced ? 0.7 : (Math.sin(t * 10) + 1) / 2;
          ctx.fillStyle = `rgba(255,255,255,${0.18 + pulse * 0.25})`;
          ctx.fillRect(0, y, w, laneH);
          ctx.fillStyle = LANE_COLORS[litLane];
          ctx.font = 'bold 20px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${cue.index + 1}/${cue.lanes.length}`, x, y + laneH / 2);
        }
      }
    }

    // Player
    const playerX = w * 0.22;
    const playerY = trackTop + game.lane * laneH + laneH / 2;
    const bob = reduced ? 0 : Math.sin(t * 8) * 2;
    ctx.fillStyle = '#4cc9f0';
    ctx.beginPath();
    ctx.arc(playerX, playerY + bob, Math.min(laneH * 0.32, 22), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    this.drawHud(game, w, hudH, reduced, t, best);

    // Paused / finished overlays
    if (game.status === 'paused') this.overlay(w, h, 'PAUSED', 'Press P or tap to resume');
    else if (game.status === 'finished') this.overlay(w, h, 'RUN COMPLETE', `Score ${game.score}${best ? ` · Best ${best.score}` : ''}`);
    else if (game.status === 'crashed') this.overlay(w, h, 'CRASHED', `Score ${game.score}${best ? ` · Best ${best.score}` : ''}`);
  }

  private drawGhost(samples: { distance: number; lane: Lane }[], game: Game, trackTop: number, laneH: number, w: number): void {
    const ctx = this.ctx;
    const viewDistance = 900;
    const pxPerUnit = w / viewDistance;
    ctx.strokeStyle = 'rgba(150,170,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    let started = false;
    for (const s of samples) {
      const rel = s.distance - game.distance;
      if (rel < -60 || rel > viewDistance) { started = false; continue; }
      const x = w * 0.22 + rel * pxPerUnit;
      const y = trackTop + s.lane * laneH + laneH / 2;
      if (!started) { ctx.moveTo(x, y); started = true; }
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  private drawHud(game: Game, w: number, hudH: number, reduced: boolean, t: number, best: { score: number } | null): void {
    const ctx = this.ctx;
    ctx.fillStyle = '#0a0d1a';
    ctx.fillRect(0, 0, w, hudH);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.moveTo(0, hudH);
    ctx.lineTo(w, hudH);
    ctx.stroke();

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e8ecf8';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(`Score ${game.score}`, 16, hudH / 2);

    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#9aa3c0';
    ctx.fillText(`Combo x${game.combo}`, 16, hudH / 2 + 16);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#e8ecf8';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`${game.cleared} cleared · ${game.missed} missed`, w - 16, hudH / 2 - 8);
    ctx.fillStyle = '#9aa3c0';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(`${Math.round(game.progress * 100)}%`, w - 16, hudH / 2 + 12);

    if (best) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText(`Best ${best.score}`, 16, hudH - 10);
    }

    // Progress bar
    const barW = w - 32;
    ctx.fillStyle = '#1d2440';
    ctx.fillRect(16, hudH - 6, barW, 4);
    ctx.fillStyle = '#4cc9f0';
    ctx.fillRect(16, hudH - 6, barW * game.progress, 4);

    if (game.status === 'running' && !reduced) {
      const blink = (Math.sin(t * 4) + 1) / 2;
      ctx.fillStyle = `rgba(255,255,255,${0.25 + blink * 0.35})`;
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('← → shift · P pause', w / 2, hudH / 2);
    }
  }

  private overlay(w: number, h: number, title: string, subtitle: string): void {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(5,7,15,0.72)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(title, w / 2, h / 2 - 16);
    ctx.fillStyle = '#c6cde6';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(subtitle, w / 2, h / 2 + 22);
  }
}
