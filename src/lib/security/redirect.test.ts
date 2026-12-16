import { describe, expect, it } from "vitest";
import { safeNextPath } from "./redirect";

describe("safeNextPath", () => {
  it.each([
    ["/dashboard", "/dashboard"],
    ["/admin/users?page=2", "/admin/users?page=2"],
    ["/a/../admin", "/admin"],
  ])("keeps same-site path %s", (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });

  it.each([
    null,
    undefined,
    "",
    "dashboard",
    "//evil.example",
    "/\\evil.example",
    "https://evil.example",
    "javascript:alert(1)",
    "/\u0000x",
    "/\tevil",
  ])("rejects %j", (input) => {
    expect(safeNextPath(input as string | null | undefined)).toBe("/dashboard");
  });
});
