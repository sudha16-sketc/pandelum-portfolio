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
import { skillCategories } from "@/data/skills";
import { PendulumHero } from "@/components/PendulumHero";
import { AboutSection } from "@/components/AboutSection";
import { ProjectsSection } from "@/components/ProjectsSection";
import { ExperienceSection } from "@/components/ExperienceSection";
import { TechnicalExpertiseSection } from "@/components/TechnicalExpertiseSection";
import { createPendulum } from "@/lib/pendulum/engine";
import type {
  ExperienceEngineSnapshot,
  PendulumInstance,
  PendulumState,
  ReactorEngineSnapshot,
} from "@/lib/pendulum/engine";

const INITIAL_EXP_SNAPSHOT: ExperienceEngineSnapshot = {
  activeIndex: -1,
  checkpointStates: experiences.map(() => "inactive"),
  activeTriggerScreenX: 0,
  trackAssembly: 0,
  exiting: false,
  ballProgress: 0,
};

const INITIAL_REACTOR_SNAPSHOT: ReactorEngineSnapshot = {
  phase: "idle",
  activeCategoryIndex: 0,
  moduleStates: skillCategories.map(() => "inactive"),
  panelVisible: false,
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
  const [reactorSnapshot, setReactorSnapshot] = useState<ReactorEngineSnapshot>(
    INITIAL_REACTOR_SNAPSHOT
  );
  const [exitedPortfolioStage, setExitedPortfolioStage] = useState(false);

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
        nextState === "EXPERIENCE_COMPLETE" ||
        nextState === "CALIBRATION_CHAMBER" ||
        nextState === "REACTOR_ACTIVATE" ||
        nextState === "REACTOR_ACTIVE" ||
        nextState === "REACTOR_EXIT" ||
        nextState === "REACTOR_COMPLETE"
      ) {
        setAboutRevealed(true);
      } else if (nextState === "SWINGING") {
        setAboutRevealed(false);
        setProjectsRevealed(false);
        setProjectsRetracted(false);
        setExpActive(false);
        setExitedPortfolioStage(false);
      }

      if (nextState === "EXPERIENCE_TIMELINE") {
        setExpActive(true);
        setExitedPortfolioStage(false);
      } else if (nextState === "REACTOR_COMPLETE") {
        setExpActive(false);
        setExitedPortfolioStage(true);
      } else if (
        nextState === "PROJECTS_SETTLED" ||
        nextState === "SETTLED" ||
        nextState === "TILTING_ROLL" ||
        nextState === "REACTOR_ACTIVE"
      ) {
        if (nextState !== "REACTOR_ACTIVE") setExpActive(false);
        setExitedPortfolioStage(false);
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
      skillsCount: skillCategories.length,
      onStateChange: handleStateChange,
      onProjectsReveal: setProjectsRevealed,
      onProjectsRetract: setProjectsRetracted,
      onExperienceUpdate: handleExperienceUpdate,
      onReactorUpdate: setReactorSnapshot,
      onReactorExit: () => setExitedPortfolioStage(true),
    });
    engineRef.current = instance;

    return () => {
      instance.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.update({
      experiencesCount: experiences.length,
      skillsCount: skillCategories.length,
    });
  }, []);

  const handleNavigateCheckpoint = useCallback((index: number) => {
    engineRef.current?.goToExperience(index);
  }, []);

  const handleSelectCategory = useCallback((index: number) => {
    engineRef.current?.selectSkillCategory(index);
  }, []);

  return (
    <main
      ref={pageRef}
      className="page"
      style={{ "--bg": SITE.colors?.bg || "#111111" } as CSSProperties}
    >
      {/* Single shared WebGL stage canvas driving original 3D sphere across entire portfolio */}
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
        <TechnicalExpertiseSection
          snapshot={reactorSnapshot}
          onSelectCategory={handleSelectCategory}
        />

        {/* Extensible downstream architectural landing anchor for future Education / Certifications / Contact */}
        <footer
          className={`portfolio-exit-dock${exitedPortfolioStage ? " is-engaged" : ""}`}
          data-next-section-slot
          aria-label="Next Portfolio Section Docking Zone"
        >
          <div className="exit-dock-inner">
            <span className="exit-dock-kicker">Reactor Shutdown Complete</span>
            <p className="exit-dock-note">
              Continue scrolling — downstream docking aperture ready for
              Education, Certifications, or Contact integration.
            </p>
          </div>
        </footer>
      </div>
    </main>
  );
}
