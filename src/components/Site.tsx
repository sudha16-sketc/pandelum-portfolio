"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { SITE } from "@/data/site";
import { PendulumHero } from "@/components/PendulumHero";
import { AboutSection } from "@/components/AboutSection";
import { createPendulum } from "@/lib/pendulum/engine";
import type { PendulumInstance, PendulumState } from "@/lib/pendulum/engine";

export function Site() {
  const pageRef = useRef<HTMLElement>(null);
  const engineRef = useRef<PendulumInstance | null>(null);
  const [aboutRevealed, setAboutRevealed] = useState(false);

  useEffect(() => {
    if (!pageRef.current) return;

    const handleStateChange = (nextState: PendulumState) => {
      if (nextState === "IMPACT" || nextState === "SETTLED") {
        setAboutRevealed(true);
      } else if (nextState === "SWINGING") {
        setAboutRevealed(false);
      }
    };

    const instance = createPendulum(pageRef.current, {
      ...SITE,
      onStateChange: handleStateChange,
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
      {/* Single shared WebGL stage canvas driving the original 3D pendulum ball from Hero -> About */}
      <canvas
        className="shared-stage-canvas"
        data-pendulum-canvas
        aria-hidden="true"
      />

      <div className="page-sections" data-page-sections>
        <PendulumHero {...SITE} />
        <AboutSection revealed={aboutRevealed} />
      </div>
    </main>
  );
}
