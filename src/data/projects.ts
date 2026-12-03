export interface Project {
  id: string;
  title: string;
  category: string;
  description: string;
  /** Path or URL to an MP4 / WebM 16:9 demo video (e.g. "/videos/learnquest.mp4"). */
  videoUrl: string;
  /** Deployed live website URL. Leave empty until configured. */
  liveUrl: string;
  /** GitHub repository URL. Leave empty until configured. */
  githubUrl: string;
  /** Technologies used in this project. */
  technologies: string[];
}

/**
 * Centralized portfolio project configuration (single source of truth).
 * Add, edit, reorder, or remove entries here to update the infinite Projects carousel automatically.
 * Note: Video URLs, live deployment links, and repository URLs marked empty await your final URLs.
 */
export const projects: Project[] = [
  {
    id: "learnquest",
    title: "LearnQuest",
    category: "Portfolio Project · Configure category in src/data/projects.ts",
    description: "",
    videoUrl: "",
    liveUrl: "",
    githubUrl: "",
    technologies: [],
  },
  {
    id: "shadow-ai",
    title: "Shadow AI",
    category: "Portfolio Project · Configure category in src/data/projects.ts",
    description: "",
    videoUrl: "",
    liveUrl: "",
    githubUrl: "",
    technologies: [],
  },
  {
    id: "teleradiology-pacs",
    title: "Teleradiology PACS",
    category: "Portfolio Project · Configure category in src/data/projects.ts",
    description: "",
    videoUrl: "",
    liveUrl: "",
    githubUrl: "",
    technologies: [],
  },
  {
    id: "pendulum-portfolio",
    title: "Maison Lune — Pendulum",
    category: "Interactive 3D Web · Custom Physics",
    description:
      "Single-scene Three.js rigid-body pendulum, roof-detachment freefall, procedural floor fractures, and scroll-coupled mechanics.",
    videoUrl: "",
    liveUrl: "",
    githubUrl: "",
    technologies: ["Next.js", "React", "TypeScript", "Three.js"],
  },
];

/** Backwards-compatible alias for projects array. */
export const PROJECTS = projects;
