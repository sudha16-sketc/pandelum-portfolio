export interface Achievement {
  id: string;
  title: string;
  organization?: string;
  date?: string;
  recognition?: string;
  description: string;
  imageUrl?: string;
  evidenceUrl?: string;
  relatedProjectUrl?: string;
}

export function isValidAchievement(
  record: Achievement | null | undefined
): record is Achievement {
  if (!record) return false;
  return (
    typeof record.id === "string" &&
    record.id.trim().length > 0 &&
    typeof record.title === "string" &&
    record.title.trim().length > 0 &&
    typeof record.description === "string" &&
    record.description.trim().length > 0
  );
}

export function getVerifiedAchievements(
  records: readonly Achievement[] = achievements
): Achievement[] {
  return records.filter(isValidAchievement);
}

/**
 * Verified Professional Accomplishments from Resume.
 * Presented as verified experience/project accomplishments rather than fabricated awards.
 */
export const achievements: Achievement[] = [
  {
    id: "three-blockchain-internships",
    title: "Three Blockchain Internships Completed",
    organization: "Stellar · Code Alpha · Future Intern",
    date: "2025 – 2026",
    recognition: "Professional Experience",
    description:
      "Completed three blockchain internships covering Ethereum, Solidity, and Stellar development.",
    relatedProjectUrl: "#experience",
  },
  {
    id: "ai-blockchain-fullstack",
    title: "Full-Stack AI & Blockchain Applications",
    organization: "Independent & Internship Engineering",
    recognition: "Project Accomplishment",
    description:
      "Built multiple full-stack applications integrating AI and blockchain, including secure smart contracts for reward systems.",
    relatedProjectUrl: "#projects",
  },
];
