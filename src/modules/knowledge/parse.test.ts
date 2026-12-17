import { describe, expect, it } from "vitest";
import { countWords, parseDocument, TARGET_MAX_WORDS } from "./parse";

const words = (n: number, w = "word") => Array.from({ length: n }, () => w).join(" ");

describe("parseDocument (markdown)", () => {
  it("splits by headings and keeps the heading path", () => {
    const md = `# Routing\n\nIntro text.\n\n## OSPF\n\nOSPF is a link-state protocol.\n\n### Areas\n\nArea 0 is the backbone.\n\n## BGP\n\nBGP is a path-vector protocol.`;
    const { chunks } = parseDocument(md, "markdown", "Doc");
    expect(chunks.map((c) => c.headingPath)).toEqual([
      ["Routing"],
      ["Routing", "OSPF"],
      ["Routing", "OSPF", "Areas"],
      ["Routing", "BGP"],
    ]);
  });

  it("keeps a code block exactly as written, even with blank lines and odd spacing", () => {
    const code = "```\nRouter(config)#  interface  Gi0/0\n\n ip address 10.0.0.1 255.255.255.0\n```";
    const { chunks } = parseDocument(`# Config\n\n${code}`, "markdown", "Doc");
    expect(chunks[0].content).toContain(code);
    expect(chunks[0].hasCode).toBe(true);
  });

  it("never splits a table or numbered procedure across chunks", () => {
    const table = ["| Prefix | Hosts |", "| --- | --- |", ...Array.from({ length: 40 }, (_, i) => `| /${i} | ${words(20)} |`)].join("\n");
    const md = `# T\n\n${words(TARGET_MAX_WORDS - 10)}\n\n${table}`;
    const { chunks } = parseDocument(md, "markdown", "Doc");
    const withTable = chunks.filter((c) => c.content.includes("| Prefix | Hosts |"));
    expect(withTable).toHaveLength(1);
    expect(withTable[0].content).toContain(table);

    const steps = Array.from({ length: 7 }, (_, i) => `${i + 1}. ${words(200, "step")}`).join("\n");
    const proc = parseDocument(`# P\n\n${steps}`, "markdown", "Doc");
    expect(proc.chunks).toHaveLength(1);
    expect(proc.checks.some((c) => c.code === "oversized_chunk")).toBe(true);
  });

  it("splits long sections at block boundaries near the word target", () => {
    const paras = Array.from({ length: 6 }, () => words(300)).join("\n\n");
    const { chunks } = parseDocument(`# Long\n\n${paras}`, "markdown", "Doc");
    expect(chunks.length).toBe(3);
    for (const c of chunks) expect(c.wordCount).toBeLessThanOrEqual(TARGET_MAX_WORDS);
  });

  it("removes page-number lines and reports it", () => {
    const { chunks, checks } = parseDocument("# A\n\nText one.\n\nPage 3 of 10\n\n12\n\nText two.", "markdown", "Doc");
    expect(chunks[0].content).not.toMatch(/Page 3/);
    expect(checks.find((c) => c.code === "page_numbers_removed")?.message).toMatch(/2 line/);
  });

  it("flags an unclosed code block as an error", () => {
    const { checks } = parseDocument("# A\n\n```\nshow ip route\n", "markdown", "Doc");
    expect(checks.some((c) => c.level === "error" && c.code === "unclosed_code_block")).toBe(true);
  });

  it("flags tables with inconsistent columns and duplicate chunks", () => {
    const md = "# A\n\n| a | b |\n| 1 | 2 | 3 |\n\n# B\n\nSame text here.\n\n# C\n\nSame   text here.";
    const { checks } = parseDocument(md, "markdown", "Doc");
    expect(checks.map((c) => c.code)).toEqual(expect.arrayContaining(["table_columns_mismatch", "duplicate_chunk"]));
  });

  it("reports an empty document", () => {
    expect(parseDocument(" \n\uFEFF\n", "markdown", "Doc").checks[0].code).toBe("empty");
  });

  it("uses the title when there are no headings", () => {
    const { chunks, checks } = parseDocument("Just a paragraph.", "markdown", "My doc");
    expect(chunks[0].headingPath).toEqual(["My doc"]);
    expect(checks.some((c) => c.code === "no_headings")).toBe(true);
  });
});

describe("parseDocument (text)", () => {
  it("splits paragraphs, keeps indented blocks as code and normalises line endings", () => {
    const { chunks } = parseDocument("First para.\r\n\r\n    show ip int brief\r\n\r\nLast para.", "text", "T");
    expect(chunks).toHaveLength(1);
    expect(chunks[0].content).toContain("    show ip int brief");
    expect(chunks[0].hasCode).toBe(true);
    expect(chunks[0].content).not.toContain("\r");
  });
});

describe("countWords", () => {
  it("counts whitespace-separated words", () => {
    expect(countWords("  a b\n c  ")).toBe(3);
    expect(countWords("")).toBe(0);
  });
});
