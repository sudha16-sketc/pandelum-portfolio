export interface Certification {
  id: string;
  title: string;
  issuer: string;
  issueDate?: string;
  credentialId?: string;
  verificationUrl?: string;
  documentUrl?: string;
  imageUrl?: string;
  description?: string;
  documentPendingNotice?: string;
}

export function isValidCertification(
  record: Certification | null | undefined
): record is Certification {
  if (!record) return false;
  return (
    typeof record.id === "string" &&
    record.id.trim().length > 0 &&
    typeof record.title === "string" &&
    record.title.trim().length > 0 &&
    typeof record.issuer === "string" &&
    record.issuer.trim().length > 0
  );
}

export function getVerifiedCertifications(
  records: readonly Certification[] = certifications
): Certification[] {
  return records.filter(isValidCertification);
}

/**
 * Verified Certifications Archive.
 * Original certificate document for Samsung Innovation Campus is not yet present
 * in public/ and must be supplied before document inspection can open it.
 */
export const certifications: Certification[] = [
  {
    id: "stellar-journey-to-mastery",
    title: "Stellar Journey to Mastery Program",
    issuer: "Rise In · Stellar",
    issueDate: "June 30, 2026",
    verificationUrl: "https://www.risein.com/certificates/tKK-VUfZ",
    imageUrl: "/compressed-img/stellar.webp",
    description:
      "Graduated from the Stellar Journey to Mastery Program after completing the program from February 6 to April 30, 2026.",
  },
  {
    id: "java-basic-programming-hindi",
    title: "Java Basic Programming Hindi",
    issuer: "Mind Luster",
    issueDate: "April 22, 2025",
    credentialId: "79b695c2",
    imageUrl: "/compressed-img/java.webp",
    description:
      "Completed the Java Basic Programming Hindi course from Mind Luster.",
  },
  {
    id: "complete-full-stack-web-development-bootcamp",
    title: "The Complete Full-Stack Web Development Bootcamp",
    issuer: "Udemy",
    issueDate: "October 23, 2025",
    imageUrl: "/compressed-img/udemy.webp",
    description:
      "Completed the 61.5-hour full-stack web development bootcamp taught by Dr. Angela Yu.",
  },
  {
    id: "samsung-innovation-campus-aiml",
    title: "Certification in AI/ML",
    issuer: "Samsung Innovation Campus",
    description:
      "Completed the AI/ML certification program through Samsung Innovation Campus.",
    documentPendingNotice:
      "Original certificate document not yet uploaded to the repository — place the verified PDF or image in public/certificates/ and set documentUrl in src/data/certifications.ts.",
  },
];
