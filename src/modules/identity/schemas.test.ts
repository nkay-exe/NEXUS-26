import { describe, expect, it } from "vitest";
import { newPasswordSchema, roleChangeSchema, signUpSchema, totpCodeSchema } from "./schemas";

describe("signUpSchema", () => {
  const base = {
    displayName: "Ama",
    email: " Ama@Example.COM ",
    password: "Str0ngPassword",
    consent: "on",
    adult: "on",
  };

  it("normalises the e-mail address", () => {
    expect(signUpSchema.parse(base).email).toBe("ama@example.com");
  });

  it("requires privacy consent and age confirmation", () => {
    expect(signUpSchema.safeParse({ ...base, consent: undefined }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...base, adult: undefined }).success).toBe(false);
  });

  it.each(["short1A", "alllowercase1", "ALLUPPERCASE1", "NoDigitsHere"])("rejects weak password %s", (password) => {
    expect(signUpSchema.safeParse({ ...base, password }).success).toBe(false);
  });
});

describe("newPasswordSchema", () => {
  it("requires matching confirmation", () => {
    expect(newPasswordSchema.safeParse({ password: "Str0ngPassword", confirm: "different" }).success).toBe(false);
  });
});

describe("totpCodeSchema", () => {
  it("accepts six digits only", () => {
    const factorId = "6f9619ff-8b86-4011-b42d-00c04fc964ff";
    expect(totpCodeSchema.safeParse({ code: "123456", factorId }).success).toBe(true);
    expect(totpCodeSchema.safeParse({ code: "12345a", factorId }).success).toBe(false);
  });
});

describe("roleChangeSchema", () => {
  it("rejects unknown roles", () => {
    const userId = "6f9619ff-8b86-4011-b42d-00c04fc964ff";
    expect(roleChangeSchema.safeParse({ userId, role: "god", op: "grant" }).success).toBe(false);
  });
});

describe("formValues", () => {
  it("echoes text fields and multi-value fields but never passwords, codes or files", async () => {
    const { formValues } = await import("./schemas");
    const fd = new FormData();
    fd.set("email", "a@b.c");
    fd.set("password", "Secret123456");
    fd.set("confirm", "Secret123456");
    fd.set("code", "123456");
    fd.append("allowedUses", "learning_content");
    fd.append("allowedUses", "orion_answers");
    fd.set("file", new Blob(["x"]), "a.md");
    expect(formValues(fd)).toEqual({ email: "a@b.c", allowedUses: ["learning_content", "orion_answers"] });
  });
});
