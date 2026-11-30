export interface Project {
  id: string;
  title: string;
  category: string;
  description: string;
  /** Path or URL to an MP4 / WebM 16:9 demo video (e.g. "/videos/learnquest.mp4"). */
  videoUrl: string;
  /** Deployed live URL. Leave empty until configured. */
  liveUrl: string;
  /** GitHub repository URL. Leave empty until configured. */
  githubUrl: string;
}

/**
 * Centralized portfolio project configuration.
 * Add a new object here to append it automatically to the infinite Projects carousel.
 * Note: Populate videoUrl, liveUrl, and githubUrl when final deployment links and assets are ready.
 */
export const PROJECTS: Project[] = [
  {
    id: "learnquest",
    title: "LearnQuest",
    category: "EdTech Platform · Full-Stack Engineering",
    description:
      "Interactive adaptive learning workspace built with structured curriculum progression, live assessments, and milestone tracking.",
    videoUrl: "",
    liveUrl: "",
    githubUrl: "",
  },
  {
    id: "shadow-ai",
    title: "Shadow AI",
    category: "AI Systems · Developer Intelligence",
    description:
      "Autonomous context-aware AI assistant designed for local workflow automation, codebase reasoning, and real-time synthesis.",
    videoUrl: "",
    liveUrl: "",
    githubUrl: "",
  },
  {
    id: "teleradiology-pacs",
    title: "Teleradiology PACS",
    category: "Medical Imaging · Cloud Diagnostic Infrastructure",
    description:
      "Low-latency DICOM study viewer and diagnostic routing pipeline built for distributed radiology reporting workflows.",
    videoUrl: "",
    liveUrl: "",
    githubUrl: "",
  },
  {
    id: "maison-lune",
    title: "Maison Lune — Pendulum",
    category: "Interactive 3D Web · Custom Physics",
    description:
      "Single-scene Three.js rigid-body pendulum, roof-detachment freefall, procedural floor fractures, and scroll-coupled mechanics.",
    videoUrl: "",
    liveUrl: "",
    githubUrl: "",
  },
];
