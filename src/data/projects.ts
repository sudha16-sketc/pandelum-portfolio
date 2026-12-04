export interface Project {
  id: string;
  title: string;
  category: string;
  description: string;
  videoUrl: string;
  liveUrl: string;
  githubUrl: string;
  technologies: string[];
}

/**
 * Centralized portfolio project configuration (single source of truth).
 * Live URLs and repository URLs are omitted unless verified.
 */
export const projects: Project[] = [
  {
    id: "finwise-ai",
    title: "FinWise AI",
    category: "AI & Stellar Blockchain · Financial Advisory",
    description:
      "AI-powered financial advisory platform offering budgeting, savings recommendations, and financial planning, with on-chain reward tracking on Stellar.",
    videoUrl: "/compressed-videos/finwise.mp4",
    liveUrl: "https://finwise-ai-advisor.vercel.app/",
    githubUrl: "https://github.com/sudha16-sketc/finwise-AI_Advisor",
    technologies: ["React", "AI", "Stellar"],
  },
  {
    id: "shadow-ai",
    title: "Shadow AI",
    category: "AI Security Assistant · Credential & PII Guard",
    description:
      "AI-powered security assistant that detects API keys, credentials, personally identifiable information (PII), and confidential business data before submission to public AI tools.",
    videoUrl: "/compressed-videos/shadow.mp4",
    liveUrl: "https://shadow-ai-six-khaki.vercel.app/hero",
    githubUrl: "https://github.com/sudha16-sketc/Shadow_AI",
    technologies: ["React", "Node.js"],
  },
  {
    id: "plantcare",
    title: "PlantCare",
    category: "Applied AI · Botanical Care Assistant",
    description:
      "AI plant care assistant using Google Gemini to generate recommendations from plant species, environment, and user input, with visual care guides and watering and nutrition reminders.",
    videoUrl: "/compressed-videos/plantcare.mp4",
    liveUrl: "https://plant-care-onemore-new-project.vercel.app/",
    githubUrl: "https://github.com/sudha16-sketc/plantCare-onemore-new-project-",
    technologies: ["React", "Python", "Gemini AI"],
  },
];

/** Backwards-compatible alias for projects array. */
export const PROJECTS = projects;
