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
  {
    id: "purdes-radiology",
    title: "Tele-Radiology Platform",
    category: "Healthcare Technology · Radiology Platform",
    description:
      "Contributed to the development of a Tele-Radiology Platform during a three-month hybrid On-the-Job Training (OJT) program at PurDes Radiology Pvt. Ltd., working with the Radiology Department.",
    videoUrl: "/compressed-videos/purdesh-radiology-project.mp4",
    liveUrl: "https://teleradiology-pacs.vercel.app/",
    githubUrl: "https://github.com/sudha16-sketc/Teleradiology_PACS",
    technologies: ["Next.js", "nest.js", "PostgreSQL", "Docker", "Git", "GitHub", "redis"],
  },
{
  id: "learnquest",
  title: "LearnQuest",
  category: "Web3 · Gamified Learning Platform",
  description:
    "A 3D gamified learning platform powered by MST Blockchain that transforms education into an interactive adventure. Features immersive learning environments, AI-generated quizzes using Google Gemini, interactive challenges, boss levels, and blockchain-based rewards. Integrates BridgeKey wallet authentication and smart contracts to manage learning rewards, achievements, and the in-platform reward ecosystem.",
  videoUrl: "/compressed-videos/learnQuest-ui.mp4",
  liveUrl: "https://learn-quest-mauve.vercel.app/",
  githubUrl: "https://github.com/sudha16-sketc/learnQuest",
  technologies: [
    "React",
    "JavaScript",
    "Three.js",
    "GSAP",
    "Node.js",
    "Express.js",
    "PostgreSQL",
    "Solidity",
    "MST Blockchain",
    "Google Gemini AI",
    "BridgeKey",
    "Smart Contracts",
  ],
},
];

/** Backwards-compatible alias for projects array. */
export const PROJECTS = projects;
