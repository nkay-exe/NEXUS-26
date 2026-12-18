import { describe, expect, it } from "vitest";
import { lessonMeta } from "./meta";

describe("lessonMeta", () => {
  it("reads the lesson block", () => {
    const md = "# T\n\n```lesson\nsubtitle: One line: with a colon.\ndiagram: ethernet-frame\nsimulator: mac-decoder\nsimulator-label: Read a MAC address\nnonsense\n```\n\nText.";
    expect(lessonMeta(md)).toEqual({
      subtitle: "One line: with a colon.",
      diagram: "ethernet-frame",
      simulator: "mac-decoder",
      simulatorLabel: "Read a MAC address",
    });
  });
  it("returns null without one", () => {
    expect(lessonMeta("# T\n\n```text\nsubtitle: no\n```")).toBeNull();
  });
});
