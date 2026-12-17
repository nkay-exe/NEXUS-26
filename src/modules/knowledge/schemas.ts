import { z } from "zod";

export const LICENCE_TYPES = [
  "public_domain",
  "cc_by",
  "cc_by_sa",
  "cc_by_nc",
  "cc_by_nc_sa",
  "open_other",
  "permission_granted",
  "own_content",
] as const;
export const LICENCE_LABELS: Record<(typeof LICENCE_TYPES)[number], string> = {
  public_domain: "Public domain",
  cc_by: "CC BY",
  cc_by_sa: "CC BY-SA",
  cc_by_nc: "CC BY-NC",
  cc_by_nc_sa: "CC BY-NC-SA",
  open_other: "Other open licence",
  permission_granted: "Written permission from the owner",
  own_content: "NEXUS 26's own content",
};

export const RISK_TIERS = ["official", "open", "own"] as const;
export const RISK_LABELS: Record<(typeof RISK_TIERS)[number], string> = {
  official: "Official documentation or standard (1 reviewer)",
  open: "Open resource or licensed book (1 reviewer, 2 when available)",
  own: "Our own lessons and questions (2 people, or a 48-hour re-read)",
};

export const ALLOWED_USES = ["learning_content", "orion_answers", "quotation"] as const;
export const USE_LABELS: Record<(typeof ALLOWED_USES)[number], string> = {
  learning_content: "Use in lessons",
  orion_answers: "Use for ORION answers and search",
  quotation: "Short quotations only",
};

export const PATHWAYS = ["network", "systems", "shared"] as const;
export const LEVELS = ["foundation", "intermediate", "advanced"] as const;
export const STATUSES = ["submitted", "processed", "reviewed", "approved", "retired"] as const;
export type VersionStatus = (typeof STATUSES)[number];
export const STATUS_LABELS: Record<VersionStatus, string> = {
  submitted: "Unreviewed submission",
  processed: "Processed, awaiting review",
  reviewed: "Human-reviewed, awaiting approval",
  approved: "Approved",
  retired: "Rejected or outdated",
};

const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .transform((v) => v || undefined)
  .pipe(z.url({ protocol: /^https?$/ }).optional());

export const sourceSchema = z
  .object({
    name: z.string().trim().min(2).max(200),
    publisher: z.string().trim().min(2).max(200),
    url: optionalUrl,
    riskTier: z.enum(RISK_TIERS),
    licenceType: z.enum(LICENCE_TYPES),
    licenceUrl: optionalUrl,
    licenceNotes: z.string().trim().max(2000).default(""),
    allowedUses: z.array(z.enum(ALLOWED_USES)).min(1, "Choose at least one allowed use."),
    licenceExpiresOn: z
      .string()
      .trim()
      .transform((v) => v || undefined)
      .pipe(z.iso.date().optional()),
  })
  .refine((v) => (v.licenceType === "own_content") === (v.riskTier === "own"), {
    message: "Use the 'own content' licence exactly when the source is our own content.",
    path: ["licenceType"],
  })
  .refine((v) => v.licenceType === "own_content" || v.licenceUrl, {
    message: "Third-party sources need a link to their licence.",
    path: ["licenceUrl"],
  });

export const MAX_UPLOAD_BYTES = 1_000_000;

export const submitSchema = z.object({
  documentId: z.uuid().optional().or(z.literal("").transform(() => undefined)),
  sourceId: z.uuid().optional().or(z.literal("").transform(() => undefined)),
  title: z.string().trim().min(2).max(300),
  pathway: z.enum(PATHWAYS),
  topic: z.string().trim().min(2).max(120),
  level: z.enum(LEVELS),
});

export const reviewSchema = z.object({
  versionId: z.uuid(),
  decision: z.enum(["pass", "reject"]),
  note: z.string().trim().min(3, "Write what you checked (at least a few words).").max(2000),
});

export const approveSchema = z.object({
  versionId: z.uuid(),
  note: z.string().trim().max(2000).default(""),
});

export const evalQuestionSchema = z.object({
  question: z.string().trim().min(5).max(1000),
  documentId: z.uuid(),
  phrase: z.string().trim().min(3).max(300),
});

export const searchSchema = z.object({
  q: z.string().trim().min(2).max(500),
  pathway: z.enum(PATHWAYS).optional(),
});
