"use client";

import { useCallback, useState } from "react";
import { PROFILE, RESUME_URL } from "@/data/profile";

const NAV_ITEMS = [
  { label: "Home", href: "#top" },
  { label: "About", href: "#about" },
  { label: "Projects", href: "#projects" },
  { label: "Experience", href: "#experience" },
  { label: "Technical Expertise", href: "#technical-expertise" },
  { label: "Achievements & Certifications", href: "#recognition" },
  { label: "Contact", href: "#contact" },
] as const;

export function SiteNav() {
  const [menuOpen, setMenuOpen] = useState(false);

  const handleNavClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
      const id = href.replace(/^#/, "");
      const target = document.getElementById(id);
      if (!target) return;

      e.preventDefault();
      setMenuOpen(false);

      const reduce = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      target.scrollIntoView({
        behavior: reduce ? "auto" : "smooth",
        block: "start",
      });
    },
    []
  );

  return (
    <header className="site-nav" aria-label="Primary portfolio navigation">
      <div className="site-nav-inner">
        <a
          href="#top"
          className="site-nav-brand"
          onClick={(e) => handleNavClick(e, "#top")}
        >
          {PROFILE.name}
        </a>

        <button
          type="button"
          className="site-nav-toggle"
          aria-expanded={menuOpen}
          aria-controls="site-nav-links"
          onClick={() => setMenuOpen((v) => !v)}
        >
          {menuOpen ? "Close" : "Menu"}
        </button>

        <nav
          id="site-nav-links"
          className={`site-nav-links${menuOpen ? " is-open" : ""}`}
          aria-label="Sections"
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="site-nav-link"
              onClick={(e) => handleNavClick(e, item.href)}
            >
              {item.label}
            </a>
          ))}

          <a
            href={RESUME_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="site-nav-resume"
            onClick={() => setMenuOpen(false)}
          >
            View Resume ↗
          </a>
        </nav>
      </div>
    </header>
  );
}
