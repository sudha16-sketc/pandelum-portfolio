"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { skillCategories, type SkillCategory } from "@/data/skills";
import { projects } from "@/data/projects";
import type {
  ModuleVisualState,
  ReactorEngineSnapshot,
} from "@/lib/pendulum/engine";

interface TechnicalExpertiseSectionProps {
  snapshot: ReactorEngineSnapshot;
  onSelectCategory: (index: number) => void;
}

const PHASE_LABELS: Record<ReactorEngineSnapshot["phase"], string> = {
  idle: "Standby",
  calibrating: "Calibration Chamber Active",
  activating: "Core Activating",
  operational: "Reactor Operational",
  exiting: "Shutdown Sequence",
  complete: "Core Disengaged",
};

export function TechnicalExpertiseSection({
  snapshot,
  onSelectCategory,
}: TechnicalExpertiseSectionProps) {
  const navLocked = useRef(false);
  const lockTimer = useRef<number | null>(null);

  const count = skillCategories.length;
  const activeIdx =
    count > 0
      ? Math.max(0, Math.min(snapshot.activeCategoryIndex, count - 1))
      : 0;
  const currentCategory: SkillCategory | undefined = skillCategories[activeIdx];

  const projectLookup = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of projects) {
      map.set(p.id, p.title);
    }
    return map;
  }, []);

  useEffect(() => {
    return () => {
      if (lockTimer.current !== null) {
        window.clearTimeout(lockTimer.current);
      }
    };
  }, []);

  const triggerSelect = useCallback(
    (targetIdx: number) => {
      if (navLocked.current || count <= 0) return;
      const clamped = Math.max(0, Math.min(count - 1, targetIdx));
      if (clamped === activeIdx && snapshot.panelVisible) return;

      navLocked.current = true;
      if (lockTimer.current !== null) {
        window.clearTimeout(lockTimer.current);
      }
      lockTimer.current = window.setTimeout(() => {
        navLocked.current = false;
        lockTimer.current = null;
      }, 220);

      onSelectCategory(clamped);
    },
    [activeIdx, count, onSelectCategory, snapshot.panelVisible]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      triggerSelect((activeIdx + 1) % Math.max(1, count));
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      triggerSelect((activeIdx - 1 + Math.max(1, count)) % Math.max(1, count));
    }
  };

  const getModuleState = (idx: number): ModuleVisualState => {
    if (idx < snapshot.moduleStates.length) {
      return snapshot.moduleStates[idx];
    }
    return idx === activeIdx ? "active" : "inactive";
  };

  const panelOpen =
    snapshot.panelVisible &&
    snapshot.phase !== "exiting" &&
    snapshot.phase !== "complete";

  return (
    <section
      id="technical-expertise"
      className="tech-section"
      data-tech-section
      onKeyDown={handleKeyDown}
      aria-label="Technical Expertise — Engineering Reactor"
    >
      <div className="tech-sticky" data-tech-sticky>
        <div className="tech-inner">
          {/* Header: Title, Reactor Phase Status, & Category Controls */}
          <div className="tech-header">
            <div className="tech-heading-group">
              <p className="tech-kicker">
                Engineering Reactor ·{" "}
                <span className="tech-phase-tag">
                  {PHASE_LABELS[snapshot.phase] || "Standby"}
                </span>{" "}
                · Module {String(activeIdx + 1).padStart(2, "0")} /{" "}
                {String(Math.max(1, count)).padStart(2, "0")}
              </p>
              <h2 className="tech-section-title">TECHNICAL EXPERTISE</h2>
            </div>

            {count > 0 && (
              <div
                className="tech-controls"
                role="navigation"
                aria-label="Technical category controls"
              >
                <div
                  className="tech-progress-dots"
                  aria-label="Category module indicators"
                >
                  {skillCategories.map((cat, idx) => {
                    const st = getModuleState(idx);
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        className={`tech-dot state-${st}`}
                        suppressHydrationWarning
                        onClick={() => triggerSelect(idx)}
                        aria-label={`Select ${cat.title}`}
                        aria-current={idx === activeIdx ? "true" : undefined}
                        title={cat.title}
                      >
                        {String(idx + 1).padStart(2, "0")}
                      </button>
                    );
                  })}
                </div>

                <div className="tech-nav-buttons">
                  <button
                    type="button"
                    className="tech-nav-btn"
                    onClick={() => triggerSelect(activeIdx - 1)}
                    suppressHydrationWarning
                    disabled={activeIdx <= 0}
                    aria-label="Previous Category"
                  >
                    ← PREV
                  </button>
                  <button
                    type="button"
                    className="tech-nav-btn"
                    onClick={() => triggerSelect(activeIdx + 1)}
                    suppressHydrationWarning
                    disabled={activeIdx >= count - 1}
                    aria-label="Next Category"
                  >
                    NEXT →
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Direct Module Selector Strip (dynamic for any category count in src/data/skills.ts) */}
          {count > 0 && (
            <div
              className="tech-module-bar"
              role="tablist"
              aria-label="Engineering Reactor Technical Modules"
            >
              {skillCategories.map((cat, idx) => {
                const st = getModuleState(idx);
                const selected = idx === activeIdx;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    suppressHydrationWarning
                    aria-selected={selected}
                    className={`tech-module-tab state-${st}`}
                    onClick={() => triggerSelect(idx)}
                  >
                    <span className="module-tab-num">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span className="module-tab-title">{cat.title}</span>
                    <span className="module-tab-led" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          )}

          {/* Split Workspace: Unobstructed 3D Reactor Canvas Stage (Left) + Metallic Info Panel (Right) */}
          <div className="tech-workspace">
            {/* Coordinate anchor positioning the 3D Engineering Reactor core cleanly */}
            <div
              className="tech-reactor-stage"
              data-tech-reactor
              aria-hidden="true"
            />

            {currentCategory && (
              <div className="tech-panel-stage">
                <article
                  className={`tech-panel${panelOpen ? " is-open" : ""}`}
                  role="tabpanel"
                  aria-live="polite"
                  aria-hidden={!panelOpen}
                >
                  <div className="tech-panel-header">
                    <div>
                      <span className="tech-panel-index">
                        Module {String(activeIdx + 1).padStart(2, "0")}
                      </span>
                      <h3 className="tech-panel-title">
                        {currentCategory.title}
                      </h3>
                    </div>
                    <span className="tech-panel-count">
                      {currentCategory.skills.length}{" "}
                      {currentCategory.skills.length === 1 ? "Entry" : "Entries"}
                    </span>
                  </div>

                  {currentCategory.description && (
                    <p className="tech-panel-desc">
                      {currentCategory.description}
                    </p>
                  )}

                  <ul className="tech-skill-grid">
                    {currentCategory.skills.map((skill) => {
                      const resolvedProjects = (skill.projectIds || [])
                        .map((pid) => projectLookup.get(pid))
                        .filter((name): name is string => Boolean(name));

                      return (
                        <li
                          key={skill.id}
                          className={`tech-skill-item${
                            skill.level === "Basic" ||
                            skill.level === "Foundational"
                              ? " is-foundational"
                              : " is-verified"
                          }`}
                        >
                          <div className="tech-skill-top">
                            <strong className="tech-skill-name">
                              {skill.name}
                            </strong>
                            {(skill.level === "Basic" ||
                              skill.level === "Foundational") && (
                              <span className="tech-skill-status">
                                {skill.level}
                              </span>
                            )}
                          </div>

                          {skill.description && (
                            <p className="tech-skill-desc">
                              {skill.description}
                            </p>
                          )}

                          {resolvedProjects.length > 0 && (
                            <div className="tech-skill-projects">
                              <span className="tech-proj-label">Verified:</span>
                              {resolvedProjects.map((title) => (
                                <span key={title} className="tech-proj-ref">
                                  {title}
                                </span>
                              ))}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </article>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
