export const RESUME_URL = "/resume.pdf";

export interface EducationRecord {
  id: string;
  institution: string;
  location: string;
  degree: string;
  duration: string;
}

export interface ProfileData {
  name: string;
  roleTitle: string;
  location: string;
  phoneDisplay: string;
  phoneHref: string;
  email: string;
  portfolioUrl: string;
  githubUrl: string;
  linkedinUrl: string;
  resumeUrl: string;
  summary: string;
  education: EducationRecord[];
}

export const PROFILE: ProfileData = {
  name: "Sudhakar Sutar",
  roleTitle: "Blockchain & Full-Stack Developer",
  location: "Lonavala, Maharashtra, India",
  phoneDisplay: "+91 75582 20834",
  phoneHref: "tel:+917558220834",
  email: "sudhakarsutar101@gmail.com",
  portfolioUrl: "https://sudhakar-portfolio-theta.vercel.app/",
  githubUrl: "https://github.com/sudha16-sketc",
  linkedinUrl: "https://www.linkedin.com/in/sudhakar-sutar-801354321",
  resumeUrl: RESUME_URL,
  summary:
    "Developer who has built decentralized applications with Solidity, Ethereum, React, Rust, and PostgreSQL. Delivered projects spanning smart contracts, token and NFT reward systems, wallet authentication, and AI integrations, and completed three blockchain internships. Seeking software engineering, blockchain development, and Web3 roles.",
  education: [
    {
      id: "sppu-blockchain",
      institution: "Savitribai Phule Pune University",
      location: "Pune, Maharashtra",
      degree: "B.Sc. in Blockchain Technology",
      duration: "2024 – 2028 (Expected)",
    },
  ],
};
