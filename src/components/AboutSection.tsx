import { PROFILE } from "@/data/profile";

interface AboutSectionProps {
  revealed: boolean;
}

export function AboutSection({ revealed }: AboutSectionProps) {
  return (
    <section
      id="about"
      className="about-section"
      data-about-section
      aria-label="About and Education"
    >
      <div className={`about-content${revealed ? " is-revealed" : ""}`}>
        <p className="about-label">About · {PROFILE.location}</p>
        <h2 className="about-heading">
          Blockchain &amp;
          <br />
          Full-Stack Systems.
        </h2>
        <p className="about-body">{PROFILE.summary}</p>

        {PROFILE.education.length > 0 && (
          <div className="about-education" aria-label="Education">
            <span className="about-edu-kicker">Education</span>
            {PROFILE.education.map((edu) => (
              <div key={edu.id} className="about-edu-card">
                <div className="about-edu-main">
                  <strong className="about-edu-degree">{edu.degree}</strong>
                  <span className="about-edu-school">
                    {edu.institution} · {edu.location}
                  </span>
                </div>
                <span className="about-edu-duration">{edu.duration}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Layout coordinate anchor used for dynamic 3D floor height & tilt pivot */}
      <div className="about-floor" data-about-floor aria-hidden="true" />
    </section>
  );
}
