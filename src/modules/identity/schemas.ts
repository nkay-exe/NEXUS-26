import { z } from "zod";
import { ROLES } from "./permissions";

const email = z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid e-mail address."));

/** Matches the Supabase Auth settings in supabase/config.jsonc (10+ chars, upper, lower, digit). */
export const passwordSchema = z
  .string()
  .min(10, "Use at least 10 characters.")
  .max(72, "Use at most 72 characters.")
  .regex(/[a-z]/, "Include a lowercase letter.")
  .regex(/[A-Z]/, "Include an uppercase letter.")
  .regex(/[0-9]/, "Include a digit.");

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password.").max(72),
  next: z.string().max(512).optional(),
});

export const signUpSchema = z.object({
  displayName: z.string().trim().min(1, "Enter a display name.").max(80),
  email,
  password: passwordSchema,
  consent: z.literal("on", { error: "You must accept the privacy notice to create an account." }),
  adult: z.literal("on", { error: "NEXUS 26 is currently limited to adults (18+)." }),
});

/** Shown once after the first Google / GitHub / Apple sign-in. */
export const onboardingSchema = z.object({
  displayName: z.string().trim().min(1, "Enter a display name.").max(80),
  consent: z.literal("on", { error: "You must accept the privacy notice to use NEXUS 26." }),
  adult: z.literal("on", { error: "NEXUS 26 is currently limited to adults (18+)." }),
  next: z.string().max(512).optional(),
});

export const emailOnlySchema = z.object({ email });

export const newPasswordSchema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: "Passwords do not match.", path: ["confirm"] });

export const totpCodeSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code from your authenticator app."),
  factorId: z.uuid(),
  next: z.string().max(512).optional(),
});

export const displayNameSchema = z.object({
  displayName: z.string().trim().min(1, "Enter a display name.").max(80),
});

export const roleChangeSchema = z.object({
  userId: z.uuid(),
  role: z.enum(ROLES),
  op: z.enum(["grant", "revoke"]),
});

export type FormState = {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

/** Converts a Zod error into form field errors. */
export function toFieldErrors(error: z.ZodError): FormState {
  return { error: "Please fix the highlighted fields.", fieldErrors: z.flattenError(error).fieldErrors };
}
