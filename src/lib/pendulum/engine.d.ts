export type PendulumState =
  | "SWINGING"
  | "ROOF_COLLISION"
  | "FALLING"
  | "IMPACT"
  | "SETTLED"
  | "TILTING_ROLL"
  | "DROPPING_TO_PROJECTS"
  | "PROJECTS_SETTLED";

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
  /** Maximum clockwise slope angle of the About floor (radians). */
  floorMaxTilt?: number;
  /** Gravity used for rolling acceleration down the tilted About floor (world units / s²). */
  rollGravity?: number;
  /** Called whenever the animation state machine transitions. */
  onStateChange?: (state: PendulumState) => void;
  /** Called when the ball triggers Projects showcase reveal (true) or resets back above About (false). */
  onProjectsReveal?: (revealed: boolean) => void;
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
