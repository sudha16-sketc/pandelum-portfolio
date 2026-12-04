"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  getVerifiedCertifications,
  type Certification,
} from "@/data/certifications";
import {
  getVerifiedAchievements,
  type Achievement,
} from "@/data/achievements";
import type { HallEngineSnapshot, HallZone } from "@/lib/pendulum/engine";

interface HallOfRecognitionSectionProps {
  snapshot: HallEngineSnapshot;
  onSelectZone: (zone: HallZone) => void;
  onSelectExhibit: (index: number) => void;
}

interface InspectedDocument {
  title: string;
  subtitle?: string;
  url: string;
  isPdf: boolean;
}

const PHASE_LABELS: Record<HallEngineSnapshot["phase"], string> = {
  idle: "Vault Standby",
  entering: "Security Corridor & Vault Entry",
  active: "Exhibition Chamber Open",
  exiting: "Exit Vault Transition",
  complete: "Hall Sealed",
};

const isPdfUrl = (url: string) => /\.pdf($|\?)/i.test(url);

export function HallOfRecognitionSection({
  snapshot,
  onSelectZone,
  onSelectExhibit,
}: HallOfRecognitionSectionProps) {
  const verifiedCerts = useMemo(() => getVerifiedCertifications(), []);
  const verifiedAchievements = useMemo(() => getVerifiedAchievements(), []);
  const [inspectedDoc, setInspectedDoc] = useState<InspectedDocument | null>(
    null
  );

  const navLocked = useRef(false);
  const lockTimer = useRef<number | null>(null);

  const activeZone = snapshot.zone;
  const activeList: readonly (Certification | Achievement)[] =
    activeZone === "achievements" ? verifiedAchievements : verifiedCerts;
  const count = activeList.length;
  const activeIdx =
    count > 0 ? Math.max(0, Math.min(snapshot.activeIndex, count - 1)) : 0;

  const activeCert: Certification | undefined =
    activeZone === "certifications" ? verifiedCerts[activeIdx] : undefined;
  const activeAchievement: Achievement | undefined =
    activeZone === "achievements"
      ? verifiedAchievements[activeIdx]
      : undefined;

  useEffect(() => {
    return () => {
      if (lockTimer.current !== null) {
        window.clearTimeout(lockTimer.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!inspectedDoc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setInspectedDoc(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inspectedDoc]);

  const triggerSelectExhibit = useCallback(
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
      }, 200);

      onSelectExhibit(clamped);
    },
    [activeIdx, count, onSelectExhibit, snapshot.panelVisible]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (e.key === "ArrowRight" && count > 0) {
      e.preventDefault();
      triggerSelectExhibit((activeIdx + 1) % count);
    } else if (e.key === "ArrowLeft" && count > 0) {
      e.preventDefault();
      triggerSelectExhibit((activeIdx - 1 + count) % count);
    }
  };

  const panelOpen =
    snapshot.panelVisible &&
    snapshot.phase !== "exiting" &&
    snapshot.phase !== "complete";

  const progressPct = count > 0 ? ((activeIdx + 1) / count) * 100 : 0;

  return (
    <section
      id="recognition"
      className="hall-section"
      data-hall-section
      onKeyDown={handleKeyDown}
      aria-label="The Hall of Recognition"
    >
      <div className="hall-sticky" data-hall-sticky>
        <div className="hall-inner">
          {/* Header: Archive Status, Zone Switcher & Exhibit Navigation */}
          <div className="hall-header">
            <div className="hall-heading-group">
              <p className="hall-kicker">
                Archive Wing ·{" "}
                <span className="hall-phase-tag">
                  {PHASE_LABELS[snapshot.phase] || "Vault Standby"}
                </span>
                {count > 0 && (
                  <>
                    {" "}
                    · Exhibit {String(activeIdx + 1).padStart(2, "0")} /{" "}
                    {String(count).padStart(2, "0")}
                  </>
                )}
              </p>
              <h2 className="hall-section-title">THE HALL OF RECOGNITION</h2>
            </div>

            <div className="hall-controls">
              <div
                className="hall-zone-tabs"
                role="tablist"
                aria-label="Exhibition Zones"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeZone === "certifications"}
                  suppressHydrationWarning
                  className={`hall-zone-btn${
                    activeZone === "certifications" ? " is-active" : ""
                  }`}
                  onClick={() => onSelectZone("certifications")}
                >
                  Certifications ({verifiedCerts.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeZone === "achievements"}
                  suppressHydrationWarning
                  className={`hall-zone-btn${
                    activeZone === "achievements" ? " is-active" : ""
                  }`}
                  onClick={() => onSelectZone("achievements")}
                >
                  Achievements ({verifiedAchievements.length})
                </button>
              </div>

              {count > 0 && (
                <div
                  className="hall-nav-row"
                  role="navigation"
                  aria-label="Exhibit navigation"
                >
                  <div className="hall-dots">
                    {activeList.map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`hall-dot${
                          idx === activeIdx ? " is-active" : ""
                        }`}
                        suppressHydrationWarning
                        onClick={() => triggerSelectExhibit(idx)}
                        aria-label={`Select exhibit ${idx + 1}: ${item.title}`}
                        aria-current={idx === activeIdx ? "true" : undefined}
                      >
                        {String(idx + 1).padStart(2, "0")}
                      </button>
                    ))}
                  </div>
                  <div className="hall-nav-buttons">
                    <button
                      type="button"
                      className="hall-nav-btn"
                      onClick={() => triggerSelectExhibit(activeIdx - 1)}
                      suppressHydrationWarning
                      disabled={activeIdx <= 0}
                      aria-label="Previous Exhibit"
                    >
                      ← PREV
                    </button>
                    <button
                      type="button"
                      className="hall-nav-btn"
                      onClick={() => triggerSelectExhibit(activeIdx + 1)}
                      suppressHydrationWarning
                      disabled={activeIdx >= count - 1}
                      aria-label="Next Exhibit"
                    >
                      NEXT →
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {count > 0 && (
            <div className="hall-progress-track" aria-hidden="true">
              <div
                className="hall-progress-fill"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}

          {/* Split Stage: Unobstructed 3D Vault Exhibition Stage + Physical Exhibit Information Panel */}
          <div className="hall-workspace">
            <div
              className="hall-3d-stage"
              data-hall-stage
              aria-hidden="true"
            />

            <div className="hall-panel-stage">
              <article
                className={`hall-panel${panelOpen ? " is-open" : ""}`}
                role="tabpanel"
                aria-live="polite"
                aria-hidden={!panelOpen}
              >
                {activeZone === "certifications" && activeCert && (
                  <>
                    <div className="hall-panel-header">
                      <div>
                        <span className="hall-panel-index">
                          Certification Case{" "}
                          {String(activeIdx + 1).padStart(2, "0")}
                        </span>
                        <h3 className="hall-panel-title">{activeCert.title}</h3>
                      </div>
                      <span className="hall-zone-badge">Archive</span>
                    </div>

                    <dl className="hall-meta-list">
                      <div className="hall-meta-item">
                        <dt>Issuer</dt>
                        <dd>{activeCert.issuer}</dd>
                      </div>
                      {activeCert.issueDate && (
                        <div className="hall-meta-item">
                          <dt>Issued</dt>
                          <dd>{activeCert.issueDate}</dd>
                        </div>
                      )}
                      {activeCert.credentialId && (
                        <div className="hall-meta-item">
                          <dt>Credential ID</dt>
                          <dd>{activeCert.credentialId}</dd>
                        </div>
                      )}
                    </dl>

                    {activeCert.description && (
                      <p className="hall-panel-desc">{activeCert.description}</p>
                    )}

                    {activeCert.documentPendingNotice &&
                      !activeCert.documentUrl &&
                      !activeCert.imageUrl && (
                        <p className="hall-pending-notice">
                          {activeCert.documentPendingNotice}
                        </p>
                      )}

                    {(activeCert.documentUrl ||
                      activeCert.imageUrl ||
                      activeCert.verificationUrl) && (
                      <div className="hall-actions">
                        {(activeCert.documentUrl || activeCert.imageUrl) && (
                          <button
                            type="button"
                            className="hall-action-btn is-primary"
                            suppressHydrationWarning
                            onClick={() => {
                              const url =
                                activeCert.documentUrl ||
                                activeCert.imageUrl ||
                                "";
                              setInspectedDoc({
                                title: activeCert.title,
                                subtitle: activeCert.issuer,
                                url,
                                isPdf: isPdfUrl(url),
                              });
                            }}
                          >
                            Inspect Original Document
                          </button>
                        )}
                        {activeCert.verificationUrl && (
                          <a
                            href={activeCert.verificationUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hall-action-btn"
                          >
                            Verify Credential ↗
                          </a>
                        )}
                      </div>
                    )}
                  </>
                )}

                {activeZone === "achievements" && activeAchievement && (
                  <>
                    <div className="hall-panel-header">
                      <div>
                        <span className="hall-panel-index">
                          Recognition Platform{" "}
                          {String(activeIdx + 1).padStart(2, "0")}
                        </span>
                        <h3 className="hall-panel-title">
                          {activeAchievement.title}
                        </h3>
                      </div>
                      <span className="hall-zone-badge">Gallery</span>
                    </div>

                    {(activeAchievement.organization ||
                      activeAchievement.date ||
                      activeAchievement.recognition) && (
                      <dl className="hall-meta-list">
                        {activeAchievement.organization && (
                          <div className="hall-meta-item">
                            <dt>Organization</dt>
                            <dd>{activeAchievement.organization}</dd>
                          </div>
                        )}
                        {activeAchievement.date && (
                          <div className="hall-meta-item">
                            <dt>Date</dt>
                            <dd>{activeAchievement.date}</dd>
                          </div>
                        )}
                        {activeAchievement.recognition && (
                          <div className="hall-meta-item">
                            <dt>Recognition</dt>
                            <dd>{activeAchievement.recognition}</dd>
                          </div>
                        )}
                      </dl>
                    )}

                    <p className="hall-panel-desc">
                      {activeAchievement.description}
                    </p>

                    {(activeAchievement.imageUrl ||
                      activeAchievement.evidenceUrl ||
                      activeAchievement.relatedProjectUrl) && (
                      <div className="hall-actions">
                        {activeAchievement.imageUrl && (
                          <button
                            type="button"
                            className="hall-action-btn is-primary"
                            suppressHydrationWarning
                            onClick={() =>
                              setInspectedDoc({
                                title: activeAchievement.title,
                                subtitle: activeAchievement.organization,
                                url: activeAchievement.imageUrl || "",
                                isPdf: isPdfUrl(activeAchievement.imageUrl || ""),
                              })
                            }
                          >
                            Inspect Supporting Evidence
                          </button>
                        )}
                        {activeAchievement.evidenceUrl && (
                          <a
                            href={activeAchievement.evidenceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hall-action-btn"
                          >
                            Evidence Source ↗
                          </a>
                        )}
                        {activeAchievement.relatedProjectUrl && (
                          <a
                            href={activeAchievement.relatedProjectUrl}
                            className="hall-action-btn"
                          >
                            Related Project →
                          </a>
                        )}
                      </div>
                    )}
                  </>
                )}

                {count === 0 && (
                  <div className="hall-empty-state">
                    <span className="hall-panel-index">
                      {activeZone === "certifications"
                        ? "Certifications Archive · Standby"
                        : "Achievements Gallery · Standby"}
                    </span>
                    <h3 className="hall-panel-title">
                      {activeZone === "certifications"
                        ? "Awaiting Verified Credentials"
                        : "Awaiting Verified Recognitions"}
                    </h3>
                    <p className="hall-panel-desc">
                      {activeZone === "certifications"
                        ? "No unverified certificates are fabricated. Add verified credentials and original documents in src/data/certifications.ts to activate mechanical display cases automatically."
                        : "No unverified awards or placements are fabricated. Add verified recognitions in src/data/achievements.ts to elevate hydraulic exhibition platforms automatically."}
                    </p>
                  </div>
                )}
              </article>
            </div>
          </div>
        </div>
      </div>

      {/* Authentic Original Document Inspection Modal */}
      {inspectedDoc && (
        <div
          className="hall-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Document viewer: ${inspectedDoc.title}`}
          onClick={() => setInspectedDoc(null)}
        >
          <div
            className="hall-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="hall-modal-header">
              <div>
                <h4 className="hall-modal-title">{inspectedDoc.title}</h4>
                {inspectedDoc.subtitle && (
                  <p className="hall-modal-sub">{inspectedDoc.subtitle}</p>
                )}
              </div>
              <div className="hall-modal-actions">
                <a
                  href={inspectedDoc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hall-nav-btn"
                >
                  Open File ↗
                </a>
                <button
                  type="button"
                  className="hall-nav-btn"
                  onClick={() => setInspectedDoc(null)}
                  aria-label="Close document viewer"
                  suppressHydrationWarning
                >
                  Close ✕
                </button>
              </div>
            </div>

            <div className="hall-modal-body">
              {inspectedDoc.isPdf ? (
                <iframe
                  src={inspectedDoc.url}
                  title={inspectedDoc.title}
                  className="hall-modal-pdf"
                  loading="lazy"
                />
              ) : (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={inspectedDoc.url}
                  alt={inspectedDoc.title}
                  className="hall-modal-img"
                  loading="lazy"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
