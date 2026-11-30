export const FONTS = {
  anton: { name: "Anton", css: "var(--font-anton)", track: "0.01em" },
} as const;

export type FontKey = keyof typeof FONTS | "archivo" | "bricolage" | "unbounded" | "syne" | "serif";
