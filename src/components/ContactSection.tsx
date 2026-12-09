"use client";

import { useState, type FormEvent } from "react";
import { PROFILE, RESUME_URL } from "@/data/profile";

interface ContactSectionProps {
  engaged: boolean;
}

export function ContactSection({ engaged }: ContactSectionProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);


  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setErrorMsg(null);
    setStatusMsg(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedSubject = subject.trim();
    const trimmedMessage = message.trim();

    if (
      !trimmedName ||
      !trimmedEmail ||
      !trimmedSubject ||
      !trimmedMessage
    ) {
      setErrorMsg("Please fill out all fields.");
      return;
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(trimmedEmail)) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }

    setIsSending(true);

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          subject: trimmedSubject,
          message: trimmedMessage,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to send message.");
      }

      setStatusMsg("Message sent successfully. I'll get back to you soon.");

      setName("");
      setEmail("");
      setSubject("");
      setMessage("");
    } catch (error) {
      setErrorMsg(
        error instanceof Error
          ? error.message
          : "Unable to send message. Please try again."
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <section
      id="contact"
      className={`contact-section${engaged ? " is-engaged" : ""}`}
      data-contact-section
      aria-label="Contact — Mechanical Communication Terminal"
    >
      <div className="contact-sticky">
        <div className="contact-inner">
          <div className="contact-header">
            <p className="contact-kicker">
              Communication Terminal ·{" "}
              <span className="contact-status-tag">
                {engaged ? "Receiver Locked & Online" : "Channel Standby"}
              </span>
            </p>
            <h2 className="contact-section-title">CONTACT</h2>
          </div>

          <div className="contact-workspace">
            {/* Unobstructed 3D Receiver Cradle Stage */}
            <div
              className="contact-3d-stage"
              data-contact-stage
              aria-hidden="true"
            />

            <div className="contact-console">
              {/* Direct Identity & Quick Actions */}
              <div className="contact-info-panel">
                <div className="contact-identity">
                  <h3 className="contact-name">{PROFILE.name}</h3>
                  <p className="contact-role">{PROFILE.roleTitle}</p>
                  <p className="contact-location">{PROFILE.location}</p>
                </div>

                <dl className="contact-details">
                  <div className="contact-detail-row">
                    <dt>Email</dt>
                    <dd>
                      <a href={`mailto:${PROFILE.email}`}>{PROFILE.email}</a>
                    </dd>
                  </div>
                  <div className="contact-detail-row">
                    <dt>Phone</dt>
                    <dd>
                      <a href={PROFILE.phoneHref}>{PROFILE.phoneDisplay}</a>
                    </dd>
                  </div>
                </dl>

                <div className="contact-action-grid">
                  <a
                    href={`mailto:${PROFILE.email}`}
                    className="contact-action-btn is-primary"
                  >
                    Send Email
                  </a>
                  <a href={PROFILE.phoneHref} className="contact-action-btn">
                    Call Me
                  </a>
                  <a
                    href={PROFILE.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="contact-action-btn"
                  >
                    GitHub ↗
                  </a>
                  <a
                    href={PROFILE.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="contact-action-btn"
                  >
                    LinkedIn ↗
                  </a>
                  <a
                    href="/Resume.pdf"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="contact-action-btn"
                  >
                    View Resume ↗
                  </a>
                  <a
                    href="/Resume.pdf"
                    download="Sudhakar_Sutar_Resume.pdf"
                    className="contact-action-btn"
                  >
                    Download Resume ↓
                  </a>
                </div>
              </div>

              {/* Validated Contact Form with Transparent Mailto Fallback */}
              <form
                className="contact-form"
                onSubmit={handleSubmit}
                noValidate
                aria-label="Send a message"
                suppressHydrationWarning
              >
                <div className="contact-form-row">
                  <label className="contact-label">
                    <span>Name</span>
                    <input
                      type="text"
                      name="name"
                      suppressHydrationWarning
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your name"
                      required
                      className="contact-input"
                    />
                  </label>
                  <label className="contact-label">
                    <span>Email</span>
                    <input
                      type="email"
                      name="email"
                      suppressHydrationWarning
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      required
                      className="contact-input"
                    />
                  </label>
                </div>

                <label className="contact-label">
                  <span>Subject</span>
                  <input
                    type="text"
                    name="subject"
                    suppressHydrationWarning
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Role, project, or collaboration"
                    required
                    className="contact-input"
                  />
                </label>

                <label className="contact-label">
                  <span>Message</span>
                  <textarea
                    name="message"
                    suppressHydrationWarning
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Write your message..."
                    required
                    className="contact-input contact-textarea"
                  />
                </label>

                {errorMsg && (
                  <p className="contact-feedback is-error" role="alert">
                    {errorMsg}
                  </p>
                )}
                {statusMsg && (
                  <p className="contact-feedback is-status" role="status">
                    {statusMsg}
                  </p>
                )}

                <div className="contact-submit-row">
                  <button
                    type="submit"
                    className="contact-submit-btn"
                    disabled={isSending}
                  >
                    {isSending ? "Sending..." : "Send Message →"}
                  </button>
                  <span className="contact-fallback-note">
                    Direct message delivery · Secure email gateway
                  </span>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
