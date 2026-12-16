import { describe, expect, it } from "vitest";
import { parsePublicEnv } from "./env";

const valid = {
  NEXT_PUBLIC_SUPABASE_URL: "https://abcdefgh.supabase.co",
  // Obviously fake, low-entropy values so the secret scanner stays quiet.
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: `sb_publishable_${"x".repeat(24)}`,
};

describe("parsePublicEnv", () => {
  it("accepts a valid configuration and defaults the site URL", () => {
    expect(parsePublicEnv(valid).NEXT_PUBLIC_SITE_URL).toBe("http://localhost:3000");
  });

  it("refuses a secret key in a public variable", () => {
    expect(() =>
      parsePublicEnv({ ...valid, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: `sb_secret_${"x".repeat(24)}` }),
    ).toThrow(/secret key/);
  });

  it("names missing variables without printing values", () => {
    expect(() => parsePublicEnv({})).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
  });
});
