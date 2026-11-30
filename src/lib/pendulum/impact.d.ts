export interface ImpactInstance {
  /** Call when the hero ball breaches the viewport top. */
  startFall(screenX: number, radiusPx: number): void;
  /** Reset to IDLE for replay. */
  reset(): void;
  /** True after the ball has settled on the floor. */
  readonly settled: boolean;
  destroy(): void;
}

export function createImpact(root: HTMLElement): ImpactInstance;
