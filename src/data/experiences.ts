export interface Experience {
  id: string;
  company: string;
  role: string;
  employmentType?: string;
  startDate: string;
  endDate: string;
  description: string;
  responsibilities: string[];
  achievements: string[];
  technologies: string[];
  companyUrl?: string;
}

/**
 * Centralized professional experience configuration (single source of truth).
 * Adding, editing, removing, or reordering items here automatically updates
 * the 3D mechanical track length, checkpoint triggers, progress indicators, and panels.
 *
 * Verified baseline entries are initialized below; supply exact summaries,
 * responsibilities, achievements, and stack arrays directly in this file.
 */
export const experiences: Experience[] = [
  {
    id: "stellar-2026",
    company: "Stellar",
    role: "Blockchain Development Intern",
    employmentType: "Internship",
    startDate: "2026",
    endDate: "Present",
    description: "",
    responsibilities: [],
    achievements: [],
    technologies: [],
    companyUrl: "",
  },
  {
    id: "code-alpha-2025",
    company: "Code Alpha",
    role: "",
    employmentType: "Internship",
    startDate: "2025",
    endDate: "2025",
    description: "",
    responsibilities: [],
    achievements: [],
    technologies: [],
    companyUrl: "",
  },
  {
    id: "future-intern-2025",
    company: "Future Intern",
    role: "",
    employmentType: "Internship",
    startDate: "2025",
    endDate: "2025",
    description: "",
    responsibilities: [],
    achievements: [],
    technologies: [],
    companyUrl: "",
  },
];
