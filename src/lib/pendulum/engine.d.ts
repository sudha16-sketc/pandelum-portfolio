export type PendulumState =
  | "SWINGING"
  | "ROOF_COLLISION"
  | "FALLING"
  | "IMPACT"
  | "SETTLED"
  | "TILTING_ROLL"
  | "DROPPING_TO_PROJECTS"
  | "PROJECTS_SETTLED"
  | "PROJECTS_TO_EXPERIENCE"
  | "EXPERIENCE_TIMELINE"
  | "EXPERIENCE_EXIT"
  | "EXPERIENCE_COMPLETE"
  | "CALIBRATION_CHAMBER"
  | "REACTOR_ACTIVATE"
  | "REACTOR_ACTIVE"
  | "REACTOR_EXIT"
  | "REACTOR_COMPLETE"
  | "HALL_ENTRY"
  | "HALL_ACTIVE"
  | "HALL_EXIT"
  | "HALL_COMPLETE"
  | "CONTACT_ACTIVE";

export type CheckpointVisualState =
  | "inactive"
  | "approaching"
  | "active"
  | "completed";

export type ModuleVisualState =
  | "inactive"
  | "activating"
  | "active"
  | "completed";

export interface ExperienceEngineSnapshot {
  /** Active checkpoint index (-1 during track entrance, final index during exit). */
  activeIndex: number;
  /** Per-checkpoint mechanical trigger state dynamically matching experiencesCount. */
  checkpointStates: CheckpointVisualState[];
  /** Screen X coordinate (CSS px) of the currently focused checkpoint trigger on the rail. */
  activeTriggerScreenX: number;
  /** Normalized track assembly progress (0 -> 1). */
  trackAssembly: number;
  /** True while ball is actively exiting through right-side tunnel. */
  exiting: boolean;
  /** Normalized ball horizontal position along the track (0 -> 1). */
  ballProgress: number;
}

export type HallZone = "certifications" | "achievements";

export interface HallEngineSnapshot {
  /** Operational phase inside The Hall of Recognition. */
  phase: "idle" | "entering" | "active" | "exiting" | "complete";
  /** Currently active exhibition zone. */
  zone: HallZone;
  /** Currently focused exhibit index within the active zone. */
  activeIndex: number;
  /** True when the exhibition information panel should be revealed. */
  panelVisible: boolean;
}

export interface ReactorEngineSnapshot {
  /** Operational phase: chamber calibration, reactor activating/active, shutdown/exited. */
  phase: "idle" | "calibrating" | "activating" | "operational" | "exiting" | "complete";
  /** Currently active technical module category index (-1 while shut down). */
  activeCategoryIndex: number;
  /** Dynamic module state array matching skillsCount. */
  moduleStates: ModuleVisualState[];
  /** True when module information panel should rise into readable position. */
  panelVisible: boolean;
}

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
  /** Dynamic number of Experience checkpoints driven from src/data/experiences.ts. */
  experiencesCount?: number;
  /** Dynamic number of Technical Expertise reactor modules driven from src/data/skills.ts. */
  skillsCount?: number;
  /** Dynamic number of verified certifications driven from src/data/certifications.ts. */
  certificationsCount?: number;
  /** Dynamic number of verified achievements driven from src/data/achievements.ts. */
  achievementsCount?: number;
  /** Tunable horizontal rolling speed ceiling along the Experience track (world units / s). */
  trackMaxSpeed?: number;
  /** Tunable rolling acceleration toward checkpoint target along Experience rail. */
  trackAcceleration?: number;
  /** Tunable rolling braking deceleration near checkpoints. */
  trackDeceleration?: number;
  /** Tunable viscous rolling damping on Experience rail. */
  trackFriction?: number;
  /** Stopping snap radius around a mechanical checkpoint trigger (world units). */
  checkpointStopDist?: number;
  /** Called whenever the animation state machine transitions. */
  onStateChange?: (state: PendulumState) => void;
  /** Called when the ball reveals Projects showcase (true) or resets above About (false). */
  onProjectsReveal?: (revealed: boolean) => void;
  /** Called when Projects showcase retracts right toward Experience (true) or restores (false). */
  onProjectsRetract?: (retracted: boolean) => void;
  /** Called when Experience track/checkpoint states update meaningfully. */
  onExperienceUpdate?: (snapshot: ExperienceEngineSnapshot) => void;
  /** Called cleanly after ball enters the Experience exit tunnel. */
  onExperienceExit?: () => void;
  /** Called when Calibration Chamber / Engineering Reactor state changes meaningfully. */
  onReactorUpdate?: (snapshot: ReactorEngineSnapshot) => void;
  /** Called cleanly after ball exits the Engineering Reactor tunnel (extensible hook for next section). */
  onReactorExit?: () => void;
  /** Called when The Hall of Recognition state changes meaningfully. */
  onHallUpdate?: (snapshot: HallEngineSnapshot) => void;
  /** Called cleanly after ball exits The Hall of Recognition vault corridor. */
  onHallExit?: () => void;
};

export interface PendulumInstance {
  getState(): PendulumState;
  /** Smoothly scrolls page to bring the specified Experience checkpoint into active detent. */
  goToExperience(index: number): void;
  /** Independently activates a technical module category inside the Engineering Reactor. */
  selectSkillCategory(index: number): void;
  /** Switches active exhibition zone inside The Hall of Recognition. */
  selectHallZone(zone: HallZone): void;
  /** Selects an exhibit inside the active Hall of Recognition zone. */
  selectHallExhibit(index: number): void;
  update(options?: Partial<PendulumOptions>): void;
  destroy(): void;
}

export function createPendulum(
  root: HTMLElement,
  options?: PendulumOptions
): PendulumInstance;

export const DEFAULTS: PendulumOptions;
