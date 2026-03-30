import { clamp } from './format';
import type { ReplayFrame, SimulatedRace } from './types';

type ReplayListener = () => void;

export class ReplayController {
  private listeners = new Set<ReplayListener>();
  private race: SimulatedRace | null = null;
  private currentTime = 0;
  private isPlaying = false;
  private playbackRate = 1;
  private rafId: number | null = null;
  private lastTick: number | null = null;

  subscribe(listener: ReplayListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  loadRace(race: SimulatedRace): void {
    this.race = race;
    this.currentTime = 0;
    this.play();
    this.emit();
  }

  play(): void {
    if (!this.race || this.isPlaying) {
      return;
    }

    this.isPlaying = true;
    this.lastTick = null;
    this.rafId = window.requestAnimationFrame(this.tick);
    this.emit();
  }

  pause(): void {
    this.isPlaying = false;
    this.lastTick = null;

    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    this.emit();
  }

  togglePlayback(): void {
    if (this.isPlaying) {
      this.pause();
      return;
    }

    this.play();
  }

  seek(progress: number): void {
    if (!this.race) {
      return;
    }

    this.currentTime = clamp(progress, 0, 1) * this.race.duration;
    this.emit();
  }

  setPlaybackRate(playbackRate: number): void {
    this.playbackRate = clamp(playbackRate, 0.25, 3);
  }

  getRace(): SimulatedRace | null {
    return this.race;
  }

  getCurrentFrame(): ReplayFrame | null {
    if (!this.race) {
      return null;
    }

    const frameIndex = Math.min(
      this.race.frames.length - 1,
      Math.max(0, Math.round(this.currentTime * this.race.config.frameRate)),
    );

    return this.race.frames[frameIndex] ?? null;
  }

  getCurrentTime(): number {
    return this.currentTime;
  }

  getProgress(): number {
    if (!this.race || this.race.duration === 0) {
      return 0;
    }

    return this.currentTime / this.race.duration;
  }

  getIsPlaying(): boolean {
    return this.isPlaying;
  }

  dispose(): void {
    this.pause();
    this.listeners.clear();
  }

  private readonly tick = (timestamp: number): void => {
    if (!this.race || !this.isPlaying) {
      return;
    }

    if (this.lastTick !== null) {
      this.currentTime += ((timestamp - this.lastTick) / 1000) * this.playbackRate;
    }

    this.lastTick = timestamp;

    if (this.currentTime >= this.race.duration) {
      this.currentTime = this.race.duration;
      this.pause();
      this.emit();
      return;
    }

    this.emit();
    this.rafId = window.requestAnimationFrame(this.tick);
  };

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}
