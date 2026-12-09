export interface Experience {
  id: string;
  company: string;
  role: string;
  employmentType: string;
  startDate: string;
  endDate: string;
  description: string;
  responsibilities: string[];
  achievements: string[];
  technologies: string[];
  companyUrl?: string;
}

/**
 * Centralized internship and professional experience records.
 */
export const experiences: Experience[] = [
  {
    id: "stellar-2026",
    company: "Stellar (Virtual)",
    role: "Blockchain Development Intern",
    employmentType: "Internship",
    startDate: "February 2026",
    endDate: "April 2026",
    description:
      "Developed blockchain-powered reward mechanisms and AI-integrated financial workflows within the Stellar ecosystem.",
    responsibilities: [
      "Built blockchain-powered reward mechanisms using the Stellar ecosystem.",
      "Worked on AI-integrated financial applications that use blockchain incentives.",
      "Collaborated on backend logic and blockchain transaction workflows.",
    ],
    achievements: [],
    technologies: ["Stellar", "Blockchain", "Backend Workflows"],
  },
  {
    id: "code-alpha-2025",
    company: "Code Alpha, Pune",
    role: "Blockchain Development Intern",
    employmentType: "Internship",
    startDate: "July 2025",
    endDate: "July 2025",
    description:
      "Built Solidity smart contracts and integrated wallet authentication into Web3 applications.",
    responsibilities: [
      "Developed Solidity smart contracts for decentralized applications.",
      "Integrated MetaMask wallet authentication into Web3 applications.",
    ],
    achievements: [],
    technologies: ["Solidity", "MetaMask", "Web3"],
  },
  {
    id: "future-intern-2025",
    company: "Future Intern (Virtual)",
    role: "Blockchain Development Intern",
    employmentType: "Internship",
    startDate: "April 2025",
    endDate: "August 2025",
    description:
      "Engineered Ethereum and Solidity projects with secure smart contract patterns across planning, testing, and deployment.",
    responsibilities: [
      "Developed Ethereum and Solidity projects, implementing smart contract functionality following security best practices.",
      "Took part in project planning, testing, debugging, and deployment.",
    ],
    achievements: [],
    technologies: ["Ethereum", "Solidity", "Smart Contract Security"],
  },
  {
    id: "purdes-radiology-2026",
    company: "PurDes Radiology Pvt. Ltd.",
    role: "On-the-Job Trainee",
    employmentType: "Internship",
    startDate: "August 2026",
    endDate: "November 2026",
    description:
      "Completed a three-month hybrid On-the-Job Training (OJT) program at PurDes Radiology, working as part of the Tele-Radiology Platform project.",
    responsibilities: [
      "Worked on the Tele-Radiology Platform project.",
      "Participated in project activities within the Radiology Department.",
    ],
    achievements: [
      "Successfully completed three months of On-the-Job Training.",
      "Received a Certificate of Completion from PurDes Radiology Pvt. Ltd.",
    ],
    technologies: ["Next.js", "nest.js", "PostgreSQL", "Docker", "Git", "GitHub", "redis"],
  },
];
