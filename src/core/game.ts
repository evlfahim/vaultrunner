import { DIFFICULTY_RUNTIME, type Door, type Difficulty, type Lane, type Level } from './types.ts';

/** A recorded trail from a previous run, rendered as a translucent ghost. */
export interface GhostTrail {
  seed: number;
  difficulty: Difficulty;
  score: number;
  /** Samples of {distance, lane} recorded during the run. */
  samples: { distance: number; lane: Lane }[];
}

export type GameStatus = 'running' | 'paused' | 'finished' | 'crashed';

export interface DoorState {
  door: Door;
  state: 'pending' | 'cleared' | 'missed';
}

export interface GameOptions {
  /** Distance (world units) at which the cue of the next door starts flashing. */
  cueRange?: number;
  /** Seconds each cue lane stays lit. */
  cueInterval?: number;
  /** World units per second. */
  speed?: number;
  /** Ghost trails from previous runs to render. */
  ghosts?: GhostTrail[];
  /** Max ghost trails kept. */
  maxGhosts?: number;
  /** Consecutive missed doors that end the run in a crash. Default 3. */
  maxConsecutiveMisses?: number;
}

const DEFAULT_CUE_RANGE = 220;
const DEFAULT_CUE_INTERVAL = 0.28;
const DEFAULT_SPEED = 260;
const TRAIL_SAMPLE_DISTANCE = 12;

/**
 * Pure, framework-free game loop for VaultRunner.
 * No DOM access — the UI layer drives tick() and reads state.
 */
export class Game {
  readonly level: Level;
  status: GameStatus = 'running';
  distance = 0;
  speed: number;
  lane: Lane = 1;
  score = 0;
  combo = 0;
  bestCombo = 0;
  cleared = 0;
  missed = 0;
  ghosts: GhostTrail[];
  private maxGhosts: number;
  private maxConsecutiveMisses: number;
  private cueRange: number;
  private cueInterval: number;
  private doors: DoorState[];
  private trail: { distance: number; lane: Lane }[] = [];
  private lastTrailDistance = 0;
  private cueTimer = 0;
  private cueDoorId: number | null = null;
  private events: string[] = [];
  private consecutiveMisses = 0;

  constructor(level: Level, options: GameOptions = {}) {
    this.level = level;
    const runtime = DIFFICULTY_RUNTIME[level.difficulty];
    this.speed = options.speed ?? runtime?.speed ?? DEFAULT_SPEED;
    this.cueRange = options.cueRange ?? runtime?.cueRange ?? DEFAULT_CUE_RANGE;
    this.cueInterval = options.cueInterval ?? runtime?.cueInterval ?? DEFAULT_CUE_INTERVAL;
    this.ghosts = options.ghosts ? [...options.ghosts] : [];
    this.maxGhosts = options.maxGhosts ?? 3;
    this.maxConsecutiveMisses = options.maxConsecutiveMisses ?? 3;
    this.doors = level.doors.map((door) => ({ door, state: 'pending' as const }));
  }

  /** Current cue flashing state for the nearest upcoming door, if any. */
  get activeCue(): { doorId: number; lanes: Lane[]; index: number; done: boolean } | null {
    const next = this.nextDoor();
    if (!next) return null;
    const remaining = next.door.distance - this.distance;
    if (remaining > this.cueRange || remaining < 0) return null;
    if (this.cueDoorId !== next.door.id) {
      this.cueDoorId = next.door.id;
      this.cueTimer = 0;
    }
    const index = Math.floor(this.cueTimer / this.cueInterval);
    return {
      doorId: next.door.id,
      lanes: next.door.cue,
      index: Math.min(index, next.door.cue.length),
      done: index >= next.door.cue.length,
    };
  }

  private nextDoor(): DoorState | null {
    for (const d of this.doors) if (d.state === 'pending') return d;
    return null;
  }

  /** Move the player one lane left/right. Returns the new lane. */
  shift(dir: -1 | 1): Lane {
    if (this.status !== 'running') return this.lane;
    const next = this.lane + dir;
    if (next < 0 || next >= this.level.laneCount) return this.lane;
    this.lane = next as Lane;
    this.events.push('shift');
    return this.lane;
  }

  setLane(lane: Lane): Lane {
    if (this.status !== 'running') return this.lane;
    if (lane < 0 || lane >= this.level.laneCount) return this.lane;
    this.lane = lane;
    return this.lane;
  }

  pause(): void {
    if (this.status === 'running') this.status = 'paused';
  }

  resume(): void {
    if (this.status === 'paused') this.status = 'running';
  }

  togglePause(): void {
    if (this.status === 'running') this.pause();
    else if (this.status === 'paused') this.resume();
  }

  /** Advance the simulation by dt seconds. */
  tick(dt: number): void {
    if (this.status !== 'running') return;
    if (dt <= 0) return;

    this.distance += this.speed * dt;

    // Record ghost trail samples.
    if (this.distance - this.lastTrailDistance >= TRAIL_SAMPLE_DISTANCE) {
      this.trail.push({ distance: this.distance, lane: this.lane });
      this.lastTrailDistance = this.distance;
    }

    // Advance cue flashing for the nearest door.
    const next = this.nextDoor();
    if (next) {
      const remaining = next.door.distance - this.distance;
      if (remaining <= this.cueRange && remaining >= 0) {
        if (this.cueDoorId !== next.door.id) {
          this.cueDoorId = next.door.id;
          this.cueTimer = 0;
        }
        this.cueTimer += dt;
      } else {
        this.cueDoorId = null;
        this.cueTimer = 0;
      }
    }

    // Resolve doors passed this frame.
    for (const d of this.doors) {
      if (d.state !== 'pending') continue;
      if (this.distance >= d.door.distance) {
        if (this.lane === d.door.correctLane) {
          d.state = 'cleared';
          this.cleared++;
          this.combo++;
          this.consecutiveMisses = 0;
          this.bestCombo = Math.max(this.bestCombo, this.combo);
          this.score += 100 + (this.combo - 1) * 25;
          this.events.push('clear');
        } else {
          d.state = 'missed';
          this.missed++;
          this.combo = 0;
          this.consecutiveMisses++;
          this.events.push('miss');
          if (this.consecutiveMisses >= this.maxConsecutiveMisses) {
            this.status = 'crashed';
            this.events.push('crash');
          }
        }
      }
    }

    if (this.distance >= this.level.length) {
      this.status = 'finished';
      this.events.push('finish');
      this.trail.push({ distance: this.level.length, lane: this.lane });
    }
  }

  /** Drain queued gameplay events (shift/clear/miss/finish/crash). */
  drainEvents(): string[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  /** Build a ghost trail from this run (call when the run ends). */
  getGhost(): GhostTrail {
    return {
      seed: this.level.seed,
      difficulty: this.level.difficulty,
      score: this.score,
      samples: [...this.trail],
    };
  }

  /** Add a ghost trail (e.g. from a previous run), keeping the newest maxGhosts. */
  addGhost(ghost: GhostTrail): void {
    this.ghosts.push(ghost);
    if (this.ghosts.length > this.maxGhosts) {
      this.ghosts = this.ghosts.slice(this.ghosts.length - this.maxGhosts);
    }
  }

  /** Progress through the level, 0..1. */
  get progress(): number {
    return Math.min(1, this.distance / this.level.length);
  }

  /** Remaining doors count. */
  get remainingDoors(): number {
    return this.doors.filter((d) => d.state === 'pending').length;
  }
}
