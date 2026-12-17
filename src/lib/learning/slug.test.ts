import { describe, expect, it } from "vitest";
import { headingId, lessonSections } from "./slug";

describe("headingId", () => {
  it("makes stable, readable ids", () => {
    expect(headingId("The block size method")).toBe("the-block-size-method");
    expect(headingId("TCP vs. UDP: what changes?")).toBe("tcp-vs-udp-what-changes");
    expect(headingId("  Café  ")).toBe("cafe");
  });
});

describe("lessonSections", () => {
  it("lists level-2 headings and skips code blocks and other levels", () => {
    const md = "# Title\n\n## First *part*\n\ntext\n\n```text\n## not a heading\n```\n\n### Sub\n\n## [Second](/x)\n";
    expect(lessonSections(md)).toEqual([
      { id: "first-part", title: "First part" },
      { id: "second", title: "Second" },
    ]);
  });
});
