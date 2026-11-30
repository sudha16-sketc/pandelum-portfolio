import type { PendulumOptions } from "@/lib/pendulum/engine";
import type { FontKey } from "@/data/fonts";

export type Site = PendulumOptions & {
  title: string;
  description: string;
  brand: string;
  brandSub: string;
  cta: { label: string; href: string };
  tagline: string;
  link: { label: string; href: string };
  font: FontKey;
};

export const SITE: Site = {
  // Fashion theme configuration
  title: "Maison Lune — we got you",
  description: "Fashionable pendulum experience.",
  brand: "Maison Lune",
  brandSub: "lune",
  cta: { label: "Let's talk", href: "#contact" },
  questions: [
    { text: "Nothing to wear?", link: "#nothing" },
    { text: "Need a new look?", link: "#newlook" },
    { text: "Need it by Friday?", link: "#friday" },
    { text: "Need a bigger size?", link: "#bigger" },
    { text: "Looking for something special?", link: "#special" }
  ],
  answer: "We got you.",
  answerLink: "#contact",
  tagline: "Design · Development · Growth",
  link: { label: "orbitstudio.co", href: "#" },
  colors: { bg: "#111111", ink: "#5a5a5a", paper: "#f5f2ea", tile: "#e8e2d6", bg2: "#e8e2d6" },
  wipe: false,
  font: "anton",
  uppercase: true,
  letters: "ML",
  logo: "",
  speed: 1,
  tileScale: 1,
};
