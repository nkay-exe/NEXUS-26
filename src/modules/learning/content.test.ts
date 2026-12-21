import { createHash } from "node:crypto";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { parseDocument } from "@/modules/knowledge/parse";
import { FIGURES } from "@/components/diagrams/figures";
import { generateProblem, subnetInfo, prefixForHosts } from "@/modules/labs/subnet";

vi.mock("server-only", () => ({}));
const { loadCourse } = await import("./content");

const root = join(process.cwd(), "content", "courses");

describe("network-fundamentals content", async () => {
  const { manifest, texts } = await loadCourse("network-fundamentals", root);
  const lessons = manifest.modules.flatMap((m) => m.lessons);

  it("has unique lesson slugs and question keys", () => {
    expect(new Set(lessons.map((l) => l.slug)).size).toBe(lessons.length);
    for (const l of lessons) expect(new Set(l.quiz.map((q) => q.key)).size).toBe(l.quiz.length);
  });

  it("gives every lesson a quiz of at least five questions with distinct choices", () => {
    for (const l of lessons) {
      expect(l.quiz.length, l.slug).toBeGreaterThanOrEqual(5);
      for (const q of l.quiz) expect(new Set(q.choices).size, q.key).toBe(q.choices.length);
    }
  });

  it.each(lessons.map((l) => [l.slug]))("%s parses into chunks with no errors and cites RFCs", (s) => {
    const text = texts.get(s)!;
    const result = parseDocument(text, "markdown", s);
    expect(result.chunks.length).toBeGreaterThan(0);
    expect(result.checks.filter((c) => c.level === "error")).toEqual([]);
    expect(text).toMatch(/## References[\s\S]*https:\/\/www\.rfc-editor\.org\/rfc\/rfc\d+/);
  });

  it("only uses figures that exist", () => {
    for (const [slug, text] of texts) {
      for (const m of text.matchAll(/```figure\n([^\n]+)\n```/g)) expect(FIGURES[m[1].trim()], `${slug}: ${m[1]}`).toBeDefined();
    }
  });

  it("is not identical between lessons", () => {
    const hashes = [...texts.values()].map((t) => createHash("sha256").update(t).digest("hex"));
    expect(new Set(hashes).size).toBe(hashes.length);
  });

  // The subnetting lesson's worked examples and quiz must agree with the lab's maths.
  it("subnetting examples match the calculator", () => {
    expect(subnetInfo("192.168.10.77/26")).toMatchObject({ network: "192.168.10.64", broadcast: "192.168.10.127", usableHosts: 62 });
    expect(subnetInfo("10.20.37.5/20")).toMatchObject({ network: "10.20.32.0", broadcast: "10.20.47.255" });
    expect([prefixForHosts(50), prefixForHosts(63), prefixForHosts(500)]).toEqual([26, 25, 23]);
    expect(subnetInfo("1.1.1.1/27")!.mask).toBe("255.255.255.224");
    expect(subnetInfo("1.1.1.1/21")!.mask).toBe("255.255.248.0");
    expect(subnetInfo("192.168.50.196/30")!.network).toBe("192.168.50.196");
    const subnetting = lessons.find((l) => l.slug === "subnetting")!;
    const answer = (key: string) => {
      const q = subnetting.quiz.find((x) => x.key === key)!;
      return q.choices[q.correct_index];
    };
    expect(answer("network-26")).toBe(subnetInfo("192.168.10.77/26")!.network);
    expect(answer("broadcast-20")).toBe(subnetInfo("10.20.37.5/20")!.broadcast);
    expect(answer("hosts-50")).toBe(`/${prefixForHosts(50)}`);
    expect(answer("mask-27")).toBe(subnetInfo("0.0.0.0/27")!.mask);
    expect(generateProblem(1).kind).toBeDefined();
  });
});
