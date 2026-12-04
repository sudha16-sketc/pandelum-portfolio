import type { CSSProperties } from "react";
import { FONTS } from "@/data/fonts";
import type { FontKey } from "@/data/fonts";
import { PROFILE, RESUME_URL } from "@/data/profile";
import type { PendulumOptions } from "@/lib/pendulum/engine";

type Props = PendulumOptions & {
  brand?: string;
  brandSub?: string;
  tagline?: string;
  link?: { label: string; href: string };
  font?: FontKey;
};

export function PendulumHero(props: Props) {
  const { colors, uppercase, questions, answer, answerLink } = props;

  const selectedFont = FONTS.anton;
  const style = {
    "--bg": colors?.bg || "#111111",
    "--bg2": colors?.bg2 || "#e8e2d6",
    "--ink": colors?.ink || "#5a5a5a",
    "--paper": colors?.paper || "#f5f2ea",
    "--tile": colors?.tile || "#e8e2d6",
    "--pd-font": selectedFont.css,
    "--pd-track": selectedFont.track,
    "--pd-case": uppercase === false ? "none" : "uppercase",
  } as CSSProperties;

  const firstQuestion =
    questions && questions[0]
      ? typeof questions[0] === "string"
        ? { text: questions[0], link: "#projects" }
        : questions[0]
      : { text: "Building Web3?", link: "#projects" };

  return (
    <section
      id="top"
      className="pendulum"
      data-pendulum-hero
      style={style}
      aria-label="Interactive pendulum hero"
    >
      <div className="pendulum-cord" data-pendulum-cord aria-hidden="true" />
      <div className="pendulum-copy">
        <p className="hero-identity-kicker">
          {PROFILE.name} · {PROFILE.roleTitle} · {PROFILE.location}
        </p>
        <h1 className="pendulum-headline">
          <a
            className="pendulum-question"
            data-pendulum-question
            href={firstQuestion.link || "#projects"}
          >
            {firstQuestion.text}
          </a>
          <a
            className="pendulum-answer"
            data-pendulum-answer
            href={answerLink || "#about"}
          >
            {answer || PROFILE.name}
          </a>
        </h1>

        <div className="hero-actions">
          <a href="#contact" className="hero-action-btn is-primary">
            Contact
          </a>
          <a
            href="/resume.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="hero-action-btn"
          >
            View Resume ↗
          </a>
        </div>
      </div>
      <div className="pendulum-hint">Grab the ball · Give it a swing</div>
      <div data-pendulum-hit aria-hidden="true" />
    </section>
  );
}
