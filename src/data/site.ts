import type { PendulumOptions } from "@/lib/pendulum/engine";
import type { FontKey } from "@/data/fonts";
import { PROFILE } from "@/data/profile";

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
  title: `${PROFILE.name} — ${PROFILE.roleTitle}`,
  description: PROFILE.summary,
  brand: PROFILE.name,
  brandSub: "Web3 · AI · Full-Stack",
  cta: { label: "Get in Touch", href: "#contact" },
  questions: [
    { text: "Building Web3?", link: "#projects" },
    { text: "Smart Contracts?", link: "#experience" },
    { text: "AI + Blockchain?", link: "#projects" },
    { text: "Full-Stack Systems?", link: "#technical-expertise" },
    { text: "Ready to Collaborate?", link: "#contact" },
  ],
  answer: PROFILE.name,
  answerLink: "#about",
  tagline: "Solidity · Ethereum · React · Rust · PostgreSQL",
  link: { label: "GitHub", href: PROFILE.githubUrl },
  colors: {
    bg: "#111111",
    ink: "#5a5a5a",
    paper: "#f5f2ea",
    tile: "#e8e2d6",
    bg2: "#e8e2d6",
  },
  wipe: false,
  font: "anton",
  uppercase: true,
  letters: "SS",
  logo: "",
  speed: 1,
  tileScale: 1,
};
