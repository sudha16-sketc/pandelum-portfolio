export type PendulumQuestion = string | { text: string; link?: string };
export type PendulumOptions = {
  questions?: PendulumQuestion[];
  answer?: string;
  answerLink?: string;
  colors?: { bg?: string; ink?: string; paper?: string; tile?: string; bg2?: string };
  wipe?: boolean;
  speed?: number;
  tileScale?: number;
  letters?: string;
  logo?: string;
  uppercase?: boolean;
};

export interface BallScreenInfo {
  /** CSS pixel X of ball centre */
  screenX: number;
  /** CSS pixel Y of ball centre */
  screenY: number;
  /** CSS pixel radius of ball */
  radiusPx: number;
}

export interface PendulumInstance {
  /** Returns live ball screen-space info, or null when disposed. */
  getBallScreenInfo(): BallScreenInfo | null;
  update(options?: Partial<PendulumOptions>): void;
  destroy(): void;
}

export function createPendulum(root: HTMLElement, options?: PendulumOptions): PendulumInstance;
export const DEFAULTS: PendulumOptions;
