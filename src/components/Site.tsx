"use client";
import { useEffect, useRef, type CSSProperties } from "react";
import { SITE } from "@/data/site";
import { PendulumHero } from "@/components/PendulumHero";
import { AboutSection } from "@/components/AboutSection";
import type { PendulumHeroHandle } from "@/components/PendulumHero";
import type { AboutSectionHandle } from "@/components/AboutSection";

export function Site() {
  const heroRef  = useRef<PendulumHeroHandle>(null);
  const aboutRef = useRef<AboutSectionHandle>(null);

  // State flags kept in refs to avoid re-renders
  const triggered  = useRef(false);
  const rafPollId  = useRef(0);

  useEffect(() => {
    let prevScrollY = window.scrollY;
    let aboutResetPending = false;

    // Poll the ball's screen position every rAF while the page is near the top.
    // When the ball top-edge breaches the viewport top (screenY - radiusPx <= 0),
    // capture its exact screenX and trigger the fall.
    const pollBall = () => {
      if (triggered.current) return;

      const info = heroRef.current?.getBallScreenInfo();
      if (info) {
        const ballTopY = info.screenY - info.radiusPx;
        if (ballTopY <= 0) {
          triggered.current = true;
          aboutRef.current?.startFall(info.screenX, info.radiusPx);
          return; // stop polling
        }
      }
      rafPollId.current = requestAnimationFrame(pollBall);
    };

    const onScroll = () => {
      const scrollY = window.scrollY;
      const aboutEl = document.querySelector(".about-section") as HTMLElement | null;

      // If user scrolls back up past the hero boundary, reset for replay
      if (scrollY < (aboutEl?.offsetTop ?? window.innerHeight) * 0.3) {
        if (triggered.current) {
          triggered.current = false;
          aboutResetPending = true;
          aboutRef.current?.reset();
        }
      }

      // Start polling the ball when user scrolls down at all
      if (scrollY > prevScrollY && !triggered.current) {
        cancelAnimationFrame(rafPollId.current);
        rafPollId.current = requestAnimationFrame(pollBall);
      }
      prevScrollY = scrollY;
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(rafPollId.current);
    };
  }, []);

  return (
    <main
      className="page"
      style={{ "--bg": SITE.colors?.bg || "#111111" } as CSSProperties}
    >
      <PendulumHero ref={heroRef} {...SITE} />
      <AboutSection ref={aboutRef} />
    </main>
  );
}
