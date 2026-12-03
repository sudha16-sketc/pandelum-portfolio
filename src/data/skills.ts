export interface Skill {
  id: string;
  name: string;
  /** Optional proficiency indicator so basic/foundational skills are never overstated. */
  level?: "Core" | "Basic" | "Foundational";
  projectIds?: string[];
  description?: string;
}

export interface SkillCategory {
  id: string;
  title: string;
  description: string;
  skills: Skill[];
}

/**
 * Centralized Technical Expertise configuration for the Engineering Reactor.
 */
export const skillCategories: SkillCategory[] = [
  {
    id: "programming-languages",
    title: "Programming Languages",
    description:
      "Core languages used across smart contracts, full-stack web applications, AI tooling, and systems programming.",
    skills: [
      { id: "javascript", name: "JavaScript", level: "Core" },
      { id: "solidity", name: "Solidity", level: "Core" },
      { id: "python", name: "Python", level: "Core", projectIds: ["plantcare"] },
      { id: "rust", name: "Rust", level: "Core" },
    ],
  },
  {
    id: "frontend-backend",
    title: "Frontend & Backend",
    description:
      "Web interface and server-side application stack powering responsive UIs and backend APIs.",
    skills: [
      {
        id: "react",
        name: "React",
        level: "Core",
        projectIds: ["finwise-ai", "shadow-ai", "plantcare"],
      },
      { id: "html", name: "HTML", level: "Core" },
      { id: "css", name: "CSS", level: "Core" },
      {
        id: "nodejs",
        name: "Node.js",
        level: "Core",
        projectIds: ["shadow-ai"],
      },
      { id: "express", name: "Express", level: "Core" },
    ],
  },
  {
    id: "blockchain-smart-contracts",
    title: "Blockchain & Smart Contracts",
    description:
      "Decentralized application engineering, contract security practices, token standards, and wallet integration.",
    skills: [
      { id: "ethereum", name: "Ethereum", level: "Core" },
      { id: "solidity-contracts", name: "Solidity", level: "Core" },
      { id: "hardhat", name: "Hardhat", level: "Core" },
      { id: "ethersjs", name: "Ethers.js", level: "Core" },
      { id: "erc20", name: "ERC-20", level: "Core" },
      { id: "nfts", name: "NFTs", level: "Core" },
    ],
  },
  {
    id: "databases",
    title: "Databases",
    description:
      "Relational and document data storage used across full-stack applications.",
    skills: [
      { id: "postgresql", name: "PostgreSQL", level: "Core" },
      { id: "mongodb", name: "MongoDB", level: "Core" },
    ],
  },
  {
    id: "foundational-exposure",
    title: "Foundational Exposure",
    description:
      "Introductory and conceptual familiarity across systems, analytics, and Web3 economics.",
    skills: [
      { id: "go-basic", name: "Go — Basic", level: "Basic" },
      { id: "power-bi", name: "Power BI", level: "Foundational" },
      {
        id: "distributed-systems",
        name: "Distributed Systems",
        level: "Foundational",
      },
      { id: "tokenomics", name: "Tokenomics", level: "Foundational" },
      { id: "defi", name: "DeFi", level: "Foundational" },
    ],
  },
  {
    id: "devops-infrastructure",
    title: "DevOps & Infrastructure",
    description:
      "Version control and foundational containerization and delivery workflow tooling.",
    skills: [
      { id: "git", name: "Git", level: "Core" },
      { id: "github", name: "GitHub", level: "Core" },
      { id: "docker-basic", name: "Docker — Basic", level: "Basic" },
      { id: "kubernetes-basic", name: "Kubernetes — Basic", level: "Basic" },
      { id: "cicd-basic", name: "CI/CD — Basic", level: "Basic" },
    ],
  },
];
