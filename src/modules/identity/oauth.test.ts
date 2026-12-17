import { describe, expect, it } from "vitest";
import { enabledProvidersFromSettings, isOAuthProvider, needsOnboarding } from "./oauth";

describe("isOAuthProvider", () => {
  it("accepts only the supported providers", () => {
    expect(isOAuthProvider("google")).toBe(true);
    expect(isOAuthProvider("github")).toBe(true);
    expect(isOAuthProvider("apple")).toBe(true);
    for (const v of ["email", "facebook", "GOOGLE", "", null, undefined, 1, "google/../x"]) {
      expect(isOAuthProvider(v)).toBe(false);
    }
  });
});

describe("enabledProvidersFromSettings", () => {
  it("keeps enabled providers in display order", () => {
    expect(
      enabledProvidersFromSettings({ external: { github: true, email: true, google: true, apple: false, discord: true } }),
    ).toEqual(["google", "github"]);
  });
  it("ignores truthy non-boolean values and bad shapes", () => {
    expect(enabledProvidersFromSettings({ external: { google: "true" } })).toEqual([]);
    expect(enabledProvidersFromSettings(null)).toEqual([]);
    expect(enabledProvidersFromSettings("x")).toEqual([]);
    expect(enabledProvidersFromSettings({ external: null })).toEqual([]);
  });
});

describe("needsOnboarding", () => {
  it("is false when signed out or for e-mail accounts", () => {
    expect(needsOnboarding(null)).toBe(false);
    expect(needsOnboarding({ app_metadata: { provider: "email" }, user_metadata: {} })).toBe(false);
    expect(needsOnboarding({ app_metadata: {}, user_metadata: {} })).toBe(false);
  });
  it("is true for a new social account until consent and age are confirmed", () => {
    expect(needsOnboarding({ app_metadata: { provider: "google" }, user_metadata: { name: "A" } })).toBe(true);
    expect(needsOnboarding({ app_metadata: { provider: "github" }, user_metadata: { age_confirmed_18_plus: "true" } })).toBe(true);
    expect(needsOnboarding({ app_metadata: { provider: "github" }, user_metadata: { age_confirmed_18_plus: true } })).toBe(false);
  });
});
