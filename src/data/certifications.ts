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
    id: "samsung-innovation-campus-aiml",
    title: "Certification in AI/ML",
    issuer: "Samsung Innovation Campus",
    description:
      "Completed the AI/ML certification program through Samsung Innovation Campus.",
    documentPendingNotice:
      "Original certificate document not yet uploaded to the repository — place the verified PDF or image in public/certificates/ and set documentUrl in src/data/certifications.ts.",
  },
];
