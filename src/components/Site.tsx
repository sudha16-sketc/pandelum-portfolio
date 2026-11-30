"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { SITE } from "@/data/site";
import { PendulumHero } from "@/components/PendulumHero";
import { AboutSection } from "@/components/AboutSection";
import { ProjectsSection } from "@/components/ProjectsSection";
import { createPendulum } from "@/lib/pendulum/engine";
import type { PendulumInstance, PendulumState } from "@/lib/pendulum/engine";

export function Site() {
  const pageRef = useRef<HTMLElement>(null);
  const engineRef = useRef<PendulumInstance | null>(null);
  const [aboutRevealed, setAboutRevealed] = useState(false);
  const [projectsRevealed, setProjectsRevealed] = useState(false);

  useEffect(() => {
    if (!pageRef.current) return;

    const handleStateChange = (nextState: PendulumState) => {
      if (
        nextState === "IMPACT" ||
        nextState === "SETTLED" ||
        nextState === "TILTING_ROLL" ||
        nextState === "DROPPING_TO_PROJECTS" ||
        nextState === "PROJECTS_SETTLED"
      ) {
        setAboutRevealed(true);
      } else if (nextState === "SWINGING") {
        setAboutRevealed(false);
        setProjectsRevealed(false);
      }
    };

    const instance = createPendulum(pageRef.current, {
      ...SITE,
      onStateChange: handleStateChange,
      onProjectsReveal: setProjectsRevealed,
    });
    engineRef.current = instance;

    return () => {
      instance.destroy();
      engineRef.current = null;
    };
  }, []);

  return (
    <main
      ref={pageRef}
      className="page"
      style={{ "--bg": SITE.colors?.bg || "#111111" } as CSSProperties}
    >
      {/* Single shared WebGL stage canvas driving the original 3D pendulum ball Hero -> About -> Projects */}
      <canvas
        className="shared-stage-canvas"
        data-pendulum-canvas
        aria-hidden="true"
      />

      <div className="page-sections" data-page-sections>
        <PendulumHero {...SITE} />
        <AboutSection revealed={aboutRevealed} />
        <ProjectsSection revealed={projectsRevealed} />
      </div>
    </main>
  );
}
