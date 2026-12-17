import { describe, expect, it } from "vitest";
import { failureRedirect, parseConfirmLink } from "./confirm-link";

// Low-entropy placeholder (not a real token).
const T = "a".repeat(12);
const parse = (query: string) => parseConfirmLink(new URLSearchParams(query));

describe("parseConfirmLink", () => {
  it("reads links from our own templates", () => {
    expect(parse(`token_hash=${T}&type=email&next=/dashboard`)).toEqual({
      kind: "token_hash",
      tokenHash: T,
      type: "email",
      next: "/dashboard",
      isRecovery: false,
    });
  });

  it("reads the PKCE code Supabase's default templates redirect with", () => {
    expect(parse("next=/dashboard&code=0b6c1e2f-3a4b-4c5d-8e9f-0a1b2c3d4e5f")).toMatchObject({
      kind: "code",
      next: "/dashboard",
      isRecovery: false,
    });
  });

  it("treats a reset link as recovery by its type or destination", () => {
    expect(parse(`token_hash=${T}&type=recovery&next=/account/password`).isRecovery).toBe(true);
    expect(parse(`code=${T}&next=/account/password`).isRecovery).toBe(true);
  });

  it("rejects Supabase error redirects, unknown types and malformed values", () => {
    expect(parse(`error=access_denied&error_code=otp_expired&code=${T}`).kind).toBe("invalid");
    expect(parse(`token_hash=${T}&type=magiclink2`).kind).toBe("invalid");
    expect(parse("code=short").kind).toBe("invalid");
    expect(parse("code=abc<script>defghij").kind).toBe("invalid");
    expect(parse("").kind).toBe("invalid");
  });

  it("never redirects off-site", () => {
    expect(parse(`code=${T}&next=//evil.example`).next).toBe("/dashboard");
  });
});

describe("failureRedirect", () => {
  it("tells someone whose e-mail was already confirmed to sign in", () => {
    expect(failureRedirect(parse(`code=${T}&next=/dashboard`))).toBe("/login?notice=confirmed");
  });

  it("sends failed reset links back to the reset form", () => {
    expect(failureRedirect(parse(`code=${T}&next=/account/password`))).toBe("/forgot-password?error=link");
  });

  it("reports other failures as an unusable link", () => {
    expect(failureRedirect(parse("error=access_denied&error_code=otp_expired"))).toBe("/login?error=link");
  });
});
