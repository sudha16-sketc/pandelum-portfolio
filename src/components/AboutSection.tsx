interface AboutSectionProps {
  revealed: boolean;
}

export function AboutSection({ revealed }: AboutSectionProps) {
  return (
    <section
      className="about-section"
      data-about-section
      aria-label="About — impact landing zone"
    >
      <div className={`about-content${revealed ? " is-revealed" : ""}`}>
        <p className="about-label">About</p>
        <h2 className="about-heading">
          Fashion built
          <br />
          to move you.
        </h2>
        <p className="about-body">
          Maison Lune curates pieces that live at the intersection of bold
          design and effortless wearability. Every drop is chosen with intention
          — nothing disposable, nothing ordinary.
        </p>
      </div>

      {/* Physical floor plane reference used for dynamic 3D sphere-floor collision */}
      <div className="about-floor" data-about-floor aria-hidden="true" />
    </section>
  );
}
