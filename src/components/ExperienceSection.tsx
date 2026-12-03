"use client";

import { useCallback, useEffect, useRef, type CSSProperties } from "react";
import { experiences, type Experience } from "@/data/experiences";
import type {
  CheckpointVisualState,
  ExperienceEngineSnapshot,
} from "@/lib/pendulum/engine";

interface ExperienceSectionProps {
  /** Snapshot synced dynamically from the unified Three.js mechanical engine. */
  snapshot: ExperienceEngineSnapshot;
  /** Last active checkpoint index preserved seamlessly while panel retracts. */
  displayIndex: number;
  /** True when the section is active along the Experience timeline. */
  active: boolean;
  /** Scroll-coordinates the mechanical ball smoothly to the chosen checkpoint index. */
  onNavigateCheckpoint: (index: number) => void;
}

export function ExperienceSection({
  snapshot,
  displayIndex,
  active,
  onNavigateCheckpoint,
}: ExperienceSectionProps) {
  const navLocked = useRef(false);
  const lockTimer = useRef<number | null>(null);

  const count = experiences.length;
  const activeIdx = snapshot.activeIndex;
  const hasActiveCheckpoint = activeIdx >= 0 && activeIdx < count;

  const safeDisplayIdx =
    count > 0
      ? hasActiveCheckpoint
        ? activeIdx
        : Math.max(0, Math.min(displayIndex, count - 1))
      : 0;
  const currentExp: Experience | undefined = experiences[safeDisplayIdx];
  const activeOrLastIdx = hasActiveCheckpoint ? activeIdx : safeDisplayIdx;

  useEffect(() => {
    return () => {
      if (lockTimer.current !== null) {
        window.clearTimeout(lockTimer.current);
      }
    };
  }, []);

  const triggerStep = useCallback(
    (targetIndex: number) => {
      if (navLocked.current) return;
      const clamped = Math.max(0, Math.min(count - 1, targetIndex));
      if (clamped === activeIdx && hasActiveCheckpoint) return;

      navLocked.current = true;
      if (lockTimer.current !== null) {
        window.clearTimeout(lockTimer.current);
      }
      lockTimer.current = window.setTimeout(() => {
        navLocked.current = false;
        lockTimer.current = null;
      }, 420);

      onNavigateCheckpoint(clamped);
    },
    [activeIdx, count, hasActiveCheckpoint, onNavigateCheckpoint]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      if (activeOrLastIdx < count - 1) triggerStep(activeOrLastIdx + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      if (activeOrLastIdx > 0) triggerStep(activeOrLastIdx - 1);
    }
  };

  const getCheckpointState = (index: number): CheckpointVisualState => {
    if (index < snapshot.checkpointStates.length) {
      return snapshot.checkpointStates[index];
    }
    return "inactive";
  };

  const panelRaised = active && hasActiveCheckpoint && !snapshot.exiting;

  return (
    <section
      className="experience-section"
      data-experience-section
      onKeyDown={handleKeyDown}
      style={{ "--exp-steps": Math.max(1, count) } as CSSProperties}
      aria-label="Professional Experience — Industrial Mechanical Timeline"
    >
      <div className="experience-sticky" data-experience-sticky>
        <div className="experience-inner">
          {/* Header & Checkpoint Navigation Controls */}
          <div className="experience-header">
            <div className="experience-heading-group">
              <p className="experience-kicker">
                Mechanical Timeline ·{" "}
                {String(activeOrLastIdx + 1).padStart(2, "0")} /{" "}
                {String(Math.max(1, count)).padStart(2, "0")}
              </p>
              <h2 className="experience-section-title">EXPERIENCE</h2>
            </div>

            {count > 0 && (
              <div
                className="experience-controls"
                role="navigation"
                aria-label="Experience checkpoint controls"
              >
                <div
                  className="experience-progress-dots"
                  aria-label="Checkpoint progress"
                >
                  {experiences.map((exp, idx) => {
                    const st = getCheckpointState(idx);
                    return (
                      <button
                        key={exp.id}
                        type="button"
                        className={`experience-dot state-${st}`}
                        onClick={() => triggerStep(idx)}
                        aria-label={`Jump to ${exp.company}`}
                        aria-current={st === "active" ? "step" : undefined}
                        title={`${exp.company} (${exp.startDate}–${exp.endDate})`}
                      >
                        <span className="experience-dot-index">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="experience-nav-buttons">
                  <button
                    type="button"
                    className="experience-nav-btn"
                    onClick={() => triggerStep(activeOrLastIdx - 1)}
                    disabled={activeOrLastIdx <= 0}
                    aria-label="Previous Experience"
                  >
                    ← PREV
                  </button>
                  <button
                    type="button"
                    className="experience-nav-btn"
                    onClick={() => triggerStep(activeOrLastIdx + 1)}
                    disabled={activeOrLastIdx >= count - 1}
                    aria-label="Next Experience"
                  >
                    NEXT →
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Rising Metallic Information Panel Mechanically Linked to Active Track Bay */}
          {currentExp && (
            <div className="experience-panel-stage">
              <article
                className={`experience-panel${panelRaised ? " is-raised" : ""}`}
                aria-live="polite"
                aria-hidden={!panelRaised}
              >
                <div className="experience-panel-top">
                  <div className="experience-identity">
                    <div className="experience-company-row">
                      <h3 className="experience-company">
                        {currentExp.company}
                      </h3>
                      {currentExp.employmentType && (
                        <span className="experience-type-badge">
                          {currentExp.employmentType}
                        </span>
                      )}
                      {currentExp.companyUrl && (
                        <a
                          href={currentExp.companyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="experience-company-link"
                          tabIndex={panelRaised ? 0 : -1}
                        >
                          ↗
                        </a>
                      )}
                    </div>
                    <p
                      className={`experience-role${!currentExp.role ? " is-unconfigured" : ""}`}
                    >
                      {currentExp.role ||
                        "Role title — configure role in src/data/experiences.ts"}
                    </p>
                  </div>

                  <div className="experience-duration">
                    <span className="experience-duration-label">Duration</span>
                    <span className="experience-duration-value">
                      {currentExp.startDate} — {currentExp.endDate}
                    </span>
                  </div>
                </div>

                <p
                  className={`experience-description${!currentExp.description ? " is-unconfigured" : ""}`}
                >
                  {currentExp.description ||
                    "Summary pending — supply verified experience description in src/data/experiences.ts."}
                </p>

                <div className="experience-columns">
                  <div className="experience-col">
                    <h4 className="experience-subhead">Key Responsibilities</h4>
                    {currentExp.responsibilities.length > 0 ? (
                      <ul className="experience-list">
                        {currentExp.responsibilities.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="experience-empty-note">
                        Configurable in <code>responsibilities[]</code>
                      </p>
                    )}
                  </div>

                  <div className="experience-col">
                    <h4 className="experience-subhead">Achievements</h4>
                    {currentExp.achievements.length > 0 ? (
                      <ul className="experience-list">
                        {currentExp.achievements.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="experience-empty-note">
                        Configurable in <code>achievements[]</code>
                      </p>
                    )}
                  </div>
                </div>

                <div className="experience-tech-row">
                  <h4 className="experience-subhead">Technologies & Tools</h4>
                  {currentExp.technologies.length > 0 ? (
                    <ul className="experience-tech-list">
                      {currentExp.technologies.map((tech) => (
                        <li key={tech} className="experience-tech-chip">
                          {tech}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="experience-empty-note">
                      Configurable in <code>technologies[]</code>
                    </p>
                  )}
                </div>
              </article>
            </div>
          )}
        </div>

        {/* Mechanical telescoping riser piston linking the active panel directly to its 3D rail bay */}
        <div
          className={`experience-riser-stem${panelRaised ? " is-raised" : ""}`}
          aria-hidden="true"
        />

        {/* Lower Track Zone Anchor & Accessible Checkpoint Markers */}
        <div className="experience-track-anchor" data-experience-track>
          <div className="experience-station-strip">
            {experiences.map((exp, idx) => {
              const st = getCheckpointState(idx);
              return (
                <button
                  key={exp.id}
                  type="button"
                  className={`experience-station-tag state-${st}`}
                  onClick={() => triggerStep(idx)}
                  aria-label={`Checkpoint ${idx + 1}: ${exp.company}`}
                >
                  <span className="station-state-dot" />
                  <span className="station-company">{exp.company}</span>
                  <span className="station-years">
                    {exp.startDate}–{exp.endDate}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
