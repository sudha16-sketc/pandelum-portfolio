"use client";
import { useEffect, useRef, forwardRef, useImperativeHandle } from "react";
import { createImpact } from "@/lib/pendulum/impact";
import type { ImpactInstance } from "@/lib/pendulum/impact";

export interface AboutSectionHandle {
  startFall(screenX: number, radiusPx: number): void;
  reset(): void;
}

export const AboutSection = forwardRef<AboutSectionHandle>(
  function AboutSection(_props, ref) {
    const root = useRef<HTMLElement>(null);
    const impactRef = useRef<ImpactInstance | null>(null);

    useImperativeHandle(ref, () => ({
      startFall(screenX: number, radiusPx: number) {
        impactRef.current?.startFall(screenX, radiusPx);
      },
      reset() {
        impactRef.current?.reset();
      },
    }));

    useEffect(() => {
      if (!root.current) return;
      const inst = createImpact(root.current);
      impactRef.current = inst;
      return () => {
        inst.destroy();
        impactRef.current = null;
      };
    }, []);

    return (
      <section
        ref={root}
        className="about-section"
        aria-label="About — impact landing zone"
      >
        {/* Three.js impact canvas fills the section */}
        <canvas data-impact-canvas aria-hidden="true" />

        {/* About content — sits above the canvas, fades in after impact */}
        <div className="about-content">
          <p className="about-label">About</p>
          <h2 className="about-heading">
            Fashion built<br />to move you.
          </h2>
          <p className="about-body">
            Maison Lune curates pieces that live at the intersection of
            bold design and effortless wearability. Every drop is chosen
            with intention — nothing disposable, nothing ordinary.
          </p>
        </div>
      </section>
    );
  }
);
