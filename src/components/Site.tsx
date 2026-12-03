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
import { getVerifiedCertifications } from "@/data/certifications";
import { getVerifiedAchievements } from "@/data/achievements";
import { PendulumHero } from "@/components/PendulumHero";
import { AboutSection } from "@/components/AboutSection";
import { ProjectsSection } from "@/components/ProjectsSection";
import { ExperienceSection } from "@/components/ExperienceSection";
import { TechnicalExpertiseSection } from "@/components/TechnicalExpertiseSection";
import { HallOfRecognitionSection } from "@/components/HallOfRecognitionSection";
import { SiteNav } from "@/components/SiteNav";
import { ContactSection } from "@/components/ContactSection";
import { createPendulum } from "@/lib/pendulum/engine";
import type {
  ExperienceEngineSnapshot,
  HallEngineSnapshot,
  HallZone,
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

const INITIAL_HALL_SNAPSHOT: HallEngineSnapshot = {
  phase: "idle",
  zone: "certifications",
  activeIndex: 0,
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
  const [hallSnapshot, setHallSnapshot] = useState<HallEngineSnapshot>(
    INITIAL_HALL_SNAPSHOT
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
        nextState === "REACTOR_COMPLETE" ||
        nextState === "HALL_ENTRY" ||
        nextState === "HALL_ACTIVE" ||
        nextState === "HALL_EXIT" ||
        nextState === "HALL_COMPLETE" ||
        nextState === "CONTACT_ACTIVE"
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
      } else if (
        nextState === "HALL_COMPLETE" ||
        nextState === "CONTACT_ACTIVE"
      ) {
        setExpActive(false);
        setExitedPortfolioStage(true);
      } else if (
        nextState === "PROJECTS_SETTLED" ||
        nextState === "SETTLED" ||
        nextState === "TILTING_ROLL" ||
        nextState === "REACTOR_ACTIVE" ||
        nextState === "HALL_ACTIVE"
      ) {
        if (nextState !== "REACTOR_ACTIVE" && nextState !== "HALL_ACTIVE") {
          setExpActive(false);
        }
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

    const verifiedCertCount = getVerifiedCertifications().length;
    const verifiedAchCount = getVerifiedAchievements().length;

    const instance = createPendulum(pageRef.current, {
      ...SITE,
      experiencesCount: experiences.length,
      skillsCount: skillCategories.length,
      certificationsCount: verifiedCertCount,
      achievementsCount: verifiedAchCount,
      onStateChange: handleStateChange,
      onProjectsReveal: setProjectsRevealed,
      onProjectsRetract: setProjectsRetracted,
      onExperienceUpdate: handleExperienceUpdate,
      onReactorUpdate: setReactorSnapshot,
      onHallUpdate: setHallSnapshot,
      onHallExit: () => setExitedPortfolioStage(true),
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
      certificationsCount: getVerifiedCertifications().length,
      achievementsCount: getVerifiedAchievements().length,
    });
  }, []);

  const handleNavigateCheckpoint = useCallback((index: number) => {
    engineRef.current?.goToExperience(index);
  }, []);

  const handleSelectCategory = useCallback((index: number) => {
    engineRef.current?.selectSkillCategory(index);
  }, []);

  const handleSelectHallZone = useCallback((zone: HallZone) => {
    engineRef.current?.selectHallZone(zone);
  }, []);

  const handleSelectHallExhibit = useCallback((index: number) => {
    engineRef.current?.selectHallExhibit(index);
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

      <SiteNav />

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
        <HallOfRecognitionSection
          snapshot={hallSnapshot}
          onSelectZone={handleSelectHallZone}
          onSelectExhibit={handleSelectHallExhibit}
        />
        <ContactSection engaged={exitedPortfolioStage} />
      </div>
    </main>
  );
}
