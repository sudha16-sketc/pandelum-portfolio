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
export function createPendulum(root: HTMLElement, options?: PendulumOptions): { update(options?: Partial<PendulumOptions>): void; destroy(): void };
export const DEFAULTS: PendulumOptions;
