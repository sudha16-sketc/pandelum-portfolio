"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { projects, type Project } from "@/data/projects";

interface ProjectsSectionProps {
  /** Becomes true when the rolling 3D ball reveals Projects. */
  revealed: boolean;
  /** Becomes true as Projects retracts cleanly rightward toward Experience. */
  retracted?: boolean;
}

type CarouselPhase = "idle" | "exiting" | "entering-prep" | "entering";

export function ProjectsSection({
  revealed,
  retracted = false,
}: ProjectsSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const timerIds = useRef<number[]>([]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [phase, setPhase] = useState<CarouselPhase>("idle");
  const [videoError, setVideoError] = useState(false);

  const safeIndex =
    projects.length > 0 ? activeIndex % projects.length : 0;
  const currentProject: Project | undefined = projects[safeIndex];

  const clearTimers = useCallback(() => {
    timerIds.current.forEach((id) => window.clearTimeout(id));
    timerIds.current = [];
  }, []);

  // Pause video automatically whenever the Projects section leaves viewport or retracts
  useEffect(() => {
    if (retracted) {
      videoRef.current?.pause();
    }
  }, [retracted]);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry && !entry.isIntersecting) {
          videoRef.current?.pause();
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const videoEl = videoRef.current;
    return () => {
      clearTimers();
      videoEl?.pause();
    };
  }, [clearTimers]);

  const handleNextProject = useCallback(() => {
    if (phase !== "idle" || projects.length <= 1) return;

    if (videoRef.current) {
      videoRef.current.pause();
    }

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reducedMotion) {
      setVideoError(false);
      setActiveIndex((prev) => (prev + 1) % projects.length);
      return;
    }

    clearTimers();
    setPhase("exiting");

    const exitTimer = window.setTimeout(() => {
      setVideoError(false);
      setActiveIndex((prev) => (prev + 1) % projects.length);
      setPhase("entering-prep");

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setPhase("entering");

          const settleTimer = window.setTimeout(() => {
            setPhase("idle");
          }, 580);
          timerIds.current.push(settleTimer);
        });
      });
    }, 340);

    timerIds.current.push(exitTimer);
  }, [clearTimers, phase]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === "VIDEO" || tag === "INPUT" || tag === "TEXTAREA") return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      handleNextProject();
    }
  };

  if (!currentProject) return null;

  const hasVideo = Boolean(currentProject.videoUrl) && !videoError;
  const hasLiveUrl = Boolean(currentProject.liveUrl);
  const hasGithubUrl = Boolean(currentProject.githubUrl);
  const hasDescription = Boolean(currentProject.description);
  const hasTech =
    Array.isArray(currentProject.technologies) &&
    currentProject.technologies.length > 0;

  const stageClass = [
    "projects-stage",
    revealed ? "is-revealed" : "",
    retracted ? "is-retracted-right" : "",
    phase === "exiting" ? "is-exiting" : "",
    phase === "entering-prep" ? "is-entering-prep" : "",
    phase === "entering" ? "is-entering" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <section
      ref={sectionRef}
      className="projects-section"
      data-projects-section
      onKeyDown={handleKeyDown}
      aria-label="Selected Projects"
    >
      <div className="projects-inner">
        <div
          className={`projects-header${retracted ? " is-retracted-right" : ""}`}
        >
          <div className="projects-heading-group">
            <p className="projects-kicker">
              Selected Projects · {String(safeIndex + 1).padStart(2, "0")} /{" "}
              {String(projects.length).padStart(2, "0")}
            </p>
            <h2 className="projects-section-title">SELECTED PROJECTS</h2>
          </div>

          <button
            type="button"
            className="projects-next-btn"
            onClick={handleNextProject}
            disabled={projects.length <= 1}
            aria-label="Next Project"
          >
            NEXT PROJECT →
          </button>
        </div>

        <div className="projects-carousel-viewport">
          <div className={stageClass} aria-live="polite">
            <div className="project-meta">
              <div className="project-meta-text">
                <h3 className="project-title">{currentProject.title}</h3>
                <p className="project-category">{currentProject.category}</p>
              </div>
              <div className="project-meta-side">
                <p
                  className={`project-description${!hasDescription ? " is-placeholder" : ""}`}
                >
                  {hasDescription
                    ? currentProject.description
                    : "Project overview pending — add description in src/data/projects.ts."}
                </p>
                {hasTech && (
                  <ul className="project-tech-list" aria-label="Technologies">
                    {currentProject.technologies.map((tech) => (
                      <li key={tech} className="project-tech-tag">
                        {tech}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* 16:9 Live Demonstration Container */}
            <div className="project-media-frame">
              {hasVideo ? (
                <video
                  ref={videoRef}
                  key={currentProject.id}
                  className="project-video"
                  src={currentProject.videoUrl}
                  controls
                  playsInline
                  muted
                  preload="metadata"
                  onError={() => setVideoError(true)}
                />
              ) : (
                <div
                  className="project-video-fallback"
                  role="region"
                  aria-label={`${currentProject.title} demonstration video placeholder`}
                >
                  <span className="project-fallback-badge">
                    16 : 9 · HTML5 MP4
                  </span>
                  <strong className="project-fallback-title">
                    {currentProject.title}
                  </strong>
                  <p className="project-fallback-note">
                    {videoError
                      ? "Unable to load configured demonstration video."
                      : "Demonstration video not configured yet — supply videoUrl in src/data/projects.ts"}
                  </p>
                </div>
              )}
            </div>

            {/* Side-by-side action buttons directly below the 16:9 container */}
            <div className="project-actions">
              {hasLiveUrl ? (
                <a
                  className="project-action-btn project-action-primary"
                  href={currentProject.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  View Live Project
                </a>
              ) : (
                <button
                  type="button"
                  className="project-action-btn project-action-primary is-unconfigured"
                  aria-disabled="true"
                  title={`Configure liveUrl for ${currentProject.title} in src/data/projects.ts`}
                >
                  View Live Project
                </button>
              )}

              {hasGithubUrl ? (
                <a
                  className="project-action-btn project-action-secondary"
                  href={currentProject.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  View Source Code
                </a>
              ) : (
                <button
                  type="button"
                  className="project-action-btn project-action-secondary is-unconfigured"
                  aria-disabled="true"
                  title={`Configure githubUrl for ${currentProject.title} in src/data/projects.ts`}
                >
                  View Source Code
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Physical landing floor reference for the 3D ball in the Projects section */}
      <div className="projects-floor" data-projects-floor aria-hidden="true" />
    </section>
  );
}
