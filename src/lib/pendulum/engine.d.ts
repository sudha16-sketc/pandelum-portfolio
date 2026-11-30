export type PendulumState =
  | "SWINGING"
  | "ROOF_COLLISION"
  | "FALLING"
  | "IMPACT"
  | "SETTLED";

export type PendulumQuestion = string | { text: string; link?: string };

export type PendulumOptions = {
  questions?: PendulumQuestion[];
  answer?: string;
  answerLink?: string;
  colors?: {
    bg?: string;
    ink?: string;
    paper?: string;
    tile?: string;
    bg2?: string;
  };
  wipe?: boolean;
  speed?: number;
  tileScale?: number;
  letters?: string;
  logo?: string;
  uppercase?: boolean;
  /** Tunable downward gravity during freefall (world units / s²). */
  fallGravity?: number;
  /** Tunable downward snap velocity at roof detachment (world units / s). */
  fallInitialVelocity?: number;
  /** Restrained bounce restitution on floor impact (0–1). */
  fallBounce?: number;
  /** Minimum rebound velocity required for micro-bounce (world units / s). */
  bounceStopVelocity?: number;
  /** Called whenever the animation state machine transitions. */
  onStateChange?: (state: PendulumState) => void;
};

export interface PendulumInstance {
  getState(): PendulumState;
  update(options?: Partial<PendulumOptions>): void;
  destroy(): void;
}

export function createPendulum(
  root: HTMLElement,
  options?: PendulumOptions
): PendulumInstance;

export const DEFAULTS: PendulumOptions;
