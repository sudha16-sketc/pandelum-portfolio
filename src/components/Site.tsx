"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { SITE } from "@/data/site";
import { experiences } from "@/data/experiences";
import { PendulumHero } from "@/components/PendulumHero";
import { AboutSection } from "@/components/AboutSection";
import { ProjectsSection } from "@/components/ProjectsSection";
import { ExperienceSection } from "@/components/ExperienceSection";
import { createPendulum } from "@/lib/pendulum/engine";
import type {
  ExperienceEngineSnapshot,
  PendulumInstance,
  PendulumState,
} from "@/lib/pendulum/engine";

const INITIAL_EXP_SNAPSHOT: ExperienceEngineSnapshot = {
  activeIndex: -1,
  checkpointStates: experiences.map(() => "inactive"),
  activeTriggerScreenX: 0,
  trackAssembly: 0,
  exiting: false,
  ballProgress: 0,
};

export function Site() {
  const pageRef = useRef<HTMLElement>(null);
  const engineRef = useRef<PendulumInstance | null>(null);

  const [aboutRevealed, setAboutRevealed] = useState(false);
  const [projectsRevealed, setProjectsRevealed] = useState(false);
  const [projectsRetracted, setProjectsRetracted] = useState(false);
  const [expActive, setExpActive] = useState(false);
  const [expUI, setExpUI] = useState<{
    snapshot: ExperienceEngineSnapshot;
    displayIndex: number;
  }>({
    snapshot: INITIAL_EXP_SNAPSHOT,
    displayIndex: 0,
  });
  const [exitedExperience, setExitedExperience] = useState(false);

  useEffect(() => {
    if (!pageRef.current) return;

    const handleStateChange = (nextState: PendulumState) => {
      if (
        nextState === "IMPACT" ||
        nextState === "SETTLED" ||
        nextState === "TILTING_ROLL" ||
        nextState === "DROPPING_TO_PROJECTS" ||
        nextState === "PROJECTS_SETTLED" ||
        nextState === "PROJECTS_TO_EXPERIENCE" ||
        nextState === "EXPERIENCE_TIMELINE" ||
        nextState === "EXPERIENCE_EXIT" ||
        nextState === "EXPERIENCE_COMPLETE"
      ) {
        setAboutRevealed(true);
      } else if (nextState === "SWINGING") {
        setAboutRevealed(false);
        setProjectsRevealed(false);
        setProjectsRetracted(false);
        setExpActive(false);
        setExitedExperience(false);
      }

      if (nextState === "EXPERIENCE_TIMELINE") {
        setExpActive(true);
        setExitedExperience(false);
      } else if (nextState === "EXPERIENCE_COMPLETE") {
        setExpActive(false);
        setExitedExperience(true);
      } else if (
        nextState === "PROJECTS_SETTLED" ||
        nextState === "SETTLED" ||
        nextState === "TILTING_ROLL"
      ) {
        setExpActive(false);
        setExitedExperience(false);
      }
    };

    const handleExperienceUpdate = (snapshot: ExperienceEngineSnapshot) => {
      setExpUI((prev) => ({
        snapshot,
        displayIndex:
          snapshot.activeIndex >= 0 ? snapshot.activeIndex : prev.displayIndex,
      }));
    };

    const instance = createPendulum(pageRef.current, {
      ...SITE,
      experiencesCount: experiences.length,
      onStateChange: handleStateChange,
      onProjectsReveal: setProjectsRevealed,
      onProjectsRetract: setProjectsRetracted,
      onExperienceUpdate: handleExperienceUpdate,
      onExperienceExit: () => setExitedExperience(true),
    });
    engineRef.current = instance;

    return () => {
      instance.destroy();
      engineRef.current = null;
    };
  }, []);

  // Automatically sync track checkpoint count if experiences config updates via HMR
  useEffect(() => {
    engineRef.current?.update({ experiencesCount: experiences.length });
  }, []);

  const handleNavigateCheckpoint = useCallback((index: number) => {
    engineRef.current?.goToExperience(index);
  }, []);

  return (
    <main
      ref={pageRef}
      className="page"
      style={{ "--bg": SITE.colors?.bg || "#111111" } as CSSProperties}
    >
      {/* Single shared WebGL stage canvas driving the original 3D pendulum ball Hero -> About -> Projects -> Experience */}
      <canvas
        className="shared-stage-canvas"
        data-pendulum-canvas
        aria-hidden="true"
      />

      <div className="page-sections" data-page-sections>
        <PendulumHero {...SITE} />
        <AboutSection revealed={aboutRevealed} />
        <ProjectsSection
          revealed={projectsRevealed}
          retracted={projectsRetracted}
        />
        <ExperienceSection
          snapshot={expUI.snapshot}
          displayIndex={expUI.displayIndex}
          active={expActive}
          onNavigateCheckpoint={handleNavigateCheckpoint}
        />

        {/* Extensible downstream architectural landing anchor for future Education / Certifications / Contact */}
        <footer
          className={`portfolio-exit-dock${exitedExperience ? " is-engaged" : ""}`}
          data-next-section-slot
          aria-label="Next Portfolio Section Docking Zone"
        >
          <div className="exit-dock-inner">
            <span className="exit-dock-kicker">Transfer Complete</span>
            <p className="exit-dock-note">
              Continue scrolling — downstream section dock ready for Education,
              Certifications, or Contact integration.
            </p>
          </div>
        </footer>
      </div>
    </main>
  );
}
