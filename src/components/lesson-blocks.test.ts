import { describe, expect, it } from "vitest";
import { parseSteps, rehypeLessonBlocks, textOf } from "./lesson-blocks";
import { readMac } from "./sims/mac-decoder";

const t = (value: string) => ({ type: "text" as const, value });
const el = (tagName: string, children: unknown[], properties: Record<string, unknown> = {}) =>
  ({ type: "element" as const, tagName, properties, children }) as never;

describe("rehypeLessonBlocks", () => {
  it("marks a labelled blockquote and hides the answer in details", () => {
    const bq = el("blockquote", [
      t("\n"),
      el("p", [el("strong", [t("Quick check:")]), t(" what is 2 + 2?")]),
      t("\n"),
      el("p", [el("strong", [t("Answer:")]), t(" four.")]),
    ]);
    const tree = { type: "root" as const, children: [bq] };
    rehypeLessonBlocks()(tree);
    const b = tree.children[0] as unknown as { properties: Record<string, unknown>; children: { tagName?: string }[] };
    expect(b.properties.dataCallout).toBe("quick-check");
    const details = b.children.find((c) => c.tagName === "details") as never;
    expect(textOf(details)).toBe("Show answerFour.");
    expect(textOf(b as never)).toContain("Quick check What is 2 + 2?");
  });

  it("leaves ordinary blockquotes alone", () => {
    const bq = el("blockquote", [el("p", [t("Just a quote.")])]);
    const tree = { type: "root" as const, children: [bq] };
    rehypeLessonBlocks()(tree);
    expect((tree.children[0] as unknown as { properties: object }).properties).toEqual({});
  });
});

describe("parseSteps", () => {
  it("splits title and body and skips blank lines", () => {
    expect(parseSteps("A | first\n\nB | second | with bar\n")).toEqual([
      { title: "A", body: "first" },
      { title: "B", body: "second | with bar" },
    ]);
  });
});

describe("readMac", () => {
  it("reads the U/L and I/G bits", () => {
    expect(readMac("5a:1c:7e:04:9b:e2")).toMatchObject({ local: true, group: false });
    expect(readMac("00-00-5E-00-53-2A")).toMatchObject({ local: false, group: false });
    expect(readMac("01:00:5e:00:00:fb")).toMatchObject({ group: true });
    expect(readMac("ff:ff:ff:ff:ff:ff")).toMatchObject({ broadcast: true });
    expect(readMac("not a mac")).toBeNull();
  });
});
