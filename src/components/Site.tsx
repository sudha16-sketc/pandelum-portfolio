import { type CSSProperties } from "react";
import { SITE } from "@/data/site";
import { PendulumHero } from "@/components/PendulumHero";

export function Site() {
  return (
    <main className="page" style={{ "--bg": SITE.colors?.bg || "#111111" } as CSSProperties}>
      <PendulumHero {...SITE} />
    </main>
  );
}
