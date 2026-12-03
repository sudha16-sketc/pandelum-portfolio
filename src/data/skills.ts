export interface Skill {
  id: string;
  name: string;
  description?: string;
  /** IDs matching verified entries in src/data/projects.ts */
  projectIds?: string[];
  /**
   * True when directly verified in existing repository source files or confirmed project data.
   * False marks candidate entries retained cleanly for owner confirmation without fabricated claims.
   */
  verified?: boolean;
}

export interface SkillCategory {
  id: string;
  title: string;
  description?: string;
  skills: Skill[];
}

/**
 * Centralized Technical Expertise configuration (single source of truth).
 *
 * Adding, editing, reordering, or removing categories or skills here dynamically
 * updates the 3D Engineering Reactor module geometry, radial spacing, controls,
 * and technical information panels without modifying component or engine code.
 */
export const skillCategories: SkillCategory[] = [
  {
    id: "programming-languages",
    title: "Programming Languages",
    description:
      "Core languages used across interactive web applications and candidate systems development.",
    skills: [
      {
        id: "typescript",
        name: "TypeScript",
        description:
          "Strict static typing across Next.js components, data schemas, and engine interfaces.",
        projectIds: ["pendulum-portfolio"],
        verified: true,
      },
      {
        id: "javascript",
        name: "JavaScript",
        description:
          "Browser runtime physics, Three.js WebGL scene orchestration, and DOM event handling.",
        projectIds: ["pendulum-portfolio"],
        verified: true,
      },
      {
        id: "python",
        name: "Python",
        verified: false,
      },
      {
        id: "java",
        name: "Java",
        verified: false,
      },
    ],
  },
  {
    id: "blockchain-smart-contracts",
    title: "Blockchain & Smart Contracts",
    description:
      "Blockchain development domain backed by active internship focus; individual tool entries await project assignment.",
    skills: [
      {
        id: "solidity",
        name: "Solidity",
        verified: false,
      },
      {
        id: "ethereum",
        name: "Ethereum",
        verified: false,
      },
      {
        id: "foundry",
        name: "Foundry",
        verified: false,
      },
      {
        id: "hardhat",
        name: "Hardhat",
        verified: false,
      },
      {
        id: "openzeppelin",
        name: "OpenZeppelin",
        verified: false,
      },
      {
        id: "hyperledger",
        name: "Hyperledger",
        verified: false,
      },
      {
        id: "corda",
        name: "Corda",
        verified: false,
      },
      {
        id: "web3-dev",
        name: "Web3 Development",
        verified: false,
      },
    ],
  },
  {
    id: "frontend-development",
    title: "Frontend Development",
    description:
      "Interactive interfaces, responsive layout architecture, and real-time WebGL graphics verified in this portfolio.",
    skills: [
      {
        id: "react",
        name: "React",
        description:
          "Component architecture, hooks, and synchronized canvas-to-DOM state coordination.",
        projectIds: ["pendulum-portfolio"],
        verified: true,
      },
      {
        id: "nextjs",
        name: "Next.js",
        description:
          "App Router application architecture, static optimization, and Google font loading.",
        projectIds: ["pendulum-portfolio"],
        verified: true,
      },
      {
        id: "threejs",
        name: "Three.js",
        description:
          "Persistent multi-stage WebGL physics simulation, lighting rig, and procedural geometry.",
        projectIds: ["pendulum-portfolio"],
        verified: true,
      },
      {
        id: "html",
        name: "HTML",
        description:
          "Semantic accessible document markup and native HTML5 video integration.",
        projectIds: ["pendulum-portfolio"],
        verified: true,
      },
      {
        id: "css",
        name: "CSS",
        description:
          "Custom properties, clip-path transitions, sticky scroll stages, and responsive layouts.",
        projectIds: ["pendulum-portfolio"],
        verified: true,
      },
    ],
  },
  {
    id: "backend-development",
    title: "Backend Development",
    description:
      "Configurable backend runtime and data persistence stack entries.",
    skills: [
      {
        id: "nodejs",
        name: "Node.js",
        description:
          "Server runtime powering the Next.js build tooling and local application execution.",
        projectIds: ["pendulum-portfolio"],
        verified: true,
      },
      {
        id: "expressjs",
        name: "Express.js",
        verified: false,
      },
      {
        id: "fastify",
        name: "Fastify",
        verified: false,
      },
      {
        id: "rest-apis",
        name: "REST APIs",
        verified: false,
      },
      {
        id: "postgresql",
        name: "PostgreSQL",
        verified: false,
      },
      {
        id: "prisma",
        name: "Prisma",
        verified: false,
      },
      {
        id: "mongodb",
        name: "MongoDB",
        verified: false,
      },
    ],
  },
  {
    id: "systems-infrastructure",
    title: "Systems & Infrastructure",
    description:
      "Configurable systems engineering, containerization, and operational tooling.",
    skills: [
      {
        id: "rust",
        name: "Rust",
        verified: false,
      },
      {
        id: "tokio",
        name: "Tokio",
        verified: false,
      },
      {
        id: "axum",
        name: "Axum",
        verified: false,
      },
      {
        id: "docker",
        name: "Docker",
        verified: false,
      },
      {
        id: "linux",
        name: "Linux",
        verified: false,
      },
      {
        id: "git",
        name: "Git",
        verified: false,
      },
      {
        id: "cicd",
        name: "CI/CD",
        verified: false,
      },
    ],
  },
  {
    id: "security-developer-tools",
    title: "Security & Developer Tools",
    description:
      "Configurable auditing, inspection, and workflow verification tools.",
    skills: [
      {
        id: "github",
        name: "GitHub",
        verified: false,
      },
      {
        id: "foundry-testing",
        name: "Foundry Testing",
        verified: false,
      },
      {
        id: "slither",
        name: "Slither",
        verified: false,
      },
      {
        id: "postman",
        name: "Postman",
        verified: false,
      },
      {
        id: "wireshark",
        name: "Wireshark",
        verified: false,
      },
      {
        id: "burp-suite",
        name: "Burp Suite",
        verified: false,
      },
      {
        id: "sqlmap",
        name: "SQLMap",
        verified: false,
      },
    ],
  },
];
