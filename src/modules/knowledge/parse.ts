/**
 * Turns an uploaded Markdown or plain-text document into chunks for the
 * Knowledge Core, with automatic quality checks for the reviewer.
 *
 * Rules (architecture proposal, ingestion pipeline):
 *  - split by the document's own headings; each chunk keeps its heading path
 *  - aim for 300 to 800 words; never split a code block, table or numbered procedure
 *  - keep command and configuration blocks exactly as written
 *  - remove page-number lines and normalise whitespace outside code
 *
 * The checks advise the reviewer; they never approve anything.
 */

export type SourceFormat = "markdown" | "text";

export type Chunk = {
  ordinal: number;
  headingPath: string[];
  content: string;
  wordCount: number;
  hasCode: boolean;
  hasTable: boolean;
};

export type CheckLevel = "error" | "warning" | "info";
export type Check = { level: CheckLevel; code: string; message: string; chunk?: number };

export type ParseResult = { chunks: Chunk[]; checks: Check[] };

export const TARGET_MAX_WORDS = 800;
export const TARGET_MIN_WORDS = 300;
const OVERSIZE_WORDS = 1200;
const TINY_WORDS = 20;

type Block = { kind: "heading" | "code" | "table" | "list" | "paragraph"; text: string; level?: number };

const PAGE_NUMBER = /^\s*(?:page\s+)?\d{1,4}(?:\s*(?:of|\/)\s*\d{1,4})?\s*$/i;
const FENCE = /^\s{0,3}(`{3,}|~{3,})/;
const HEADING = /^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/;
const TABLE_ROW = /^\s*\|.*\|\s*$/;
const NUMBERED = /^\s{0,3}\d{1,3}[.)]\s+/;
const BULLET = /^\s{0,3}[-*+]\s+/;

export function countWords(text: string): number {
  const m = text.trim().match(/\S+/g);
  return m ? m.length : 0;
}

/** Splits Markdown into blocks, keeping fenced code exactly as written. */
function markdownBlocks(source: string, checks: Check[]): Block[] {
  const lines = source.split("\n");
  const blocks: Block[] = [];
  let para: string[] = [];
  let removedPageLines = 0;

  const flushPara = () => {
    const text = para.join("\n").trim();
    if (text) blocks.push({ kind: "paragraph", text });
    para = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fence = FENCE.exec(line);
    if (fence) {
      flushPara();
      const marker = fence[1];
      const body = [line];
      let closed = false;
      for (i = i + 1; i < lines.length; i++) {
        body.push(lines[i]);
        if (lines[i].trim().startsWith(marker[0].repeat(marker.length))) {
          closed = true;
          break;
        }
      }
      if (!closed) {
        checks.push({
          level: "error",
          code: "unclosed_code_block",
          message: "A code block is never closed, so everything after it was treated as code.",
        });
      }
      blocks.push({ kind: "code", text: body.join("\n") });
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      flushPara();
      blocks.push({ kind: "heading", text: heading[2].trim(), level: heading[1].length });
      continue;
    }
    if (TABLE_ROW.test(line)) {
      flushPara();
      const rows = [line];
      while (i + 1 < lines.length && TABLE_ROW.test(lines[i + 1])) rows.push(lines[++i]);
      blocks.push({ kind: "table", text: rows.join("\n") });
      continue;
    }
    if (NUMBERED.test(line) || BULLET.test(line)) {
      flushPara();
      const items = [line];
      // Keep a list together, including indented continuation lines and blank lines between items.
      while (i + 1 < lines.length) {
        const next = lines[i + 1];
        const continues =
          NUMBERED.test(next) ||
          BULLET.test(next) ||
          (/^\s{2,}\S/.test(next) && !FENCE.test(next)) ||
          (next.trim() === "" && i + 2 < lines.length && (NUMBERED.test(lines[i + 2]) || BULLET.test(lines[i + 2])));
        if (!continues) break;
        items.push(lines[++i]);
      }
      blocks.push({ kind: "list", text: items.join("\n").trim() });
      continue;
    }
    if (line.trim() === "") {
      flushPara();
      continue;
    }
    if (PAGE_NUMBER.test(line)) {
      removedPageLines++;
      continue;
    }
    para.push(line.replace(/[ \t]+/g, " ").trimEnd());
  }
  flushPara();
  if (removedPageLines > 0) {
    checks.push({
      level: "info",
      code: "page_numbers_removed",
      message: `Removed ${removedPageLines} line(s) that looked like page numbers.`,
    });
  }
  return blocks;
}

function textBlocks(source: string, checks: Check[]): Block[] {
  let removed = 0;
  const blocks = source
    .split(/\n\s*\n/)
    .map((p) =>
      p
        .split("\n")
        .filter((l) => {
          if (PAGE_NUMBER.test(l)) {
            removed++;
            return false;
          }
          return true;
        })
        .join("\n")
        .replace(/^\n+/, "")
        .trimEnd(),
    )
    .filter((p) => p.trim() !== "")
    .map((text): Block => ({ kind: /^( {4}|\t)/m.test(text) ? "code" : "paragraph", text }));
  if (removed > 0) {
    checks.push({ level: "info", code: "page_numbers_removed", message: `Removed ${removed} page-number line(s).` });
  }
  return blocks;
}

function checkTables(blocks: Block[], checks: Check[]) {
  for (const b of blocks) {
    if (b.kind !== "table") continue;
    const counts = b.text
      .split("\n")
      .map((r) => r.trim().replace(/^\||\|$/g, "").split("|").length);
    if (new Set(counts).size > 1) {
      checks.push({
        level: "warning",
        code: "table_columns_mismatch",
        message: `A table has rows with different numbers of columns (${[...new Set(counts)].join(", ")}). Check it was extracted intact.`,
      });
    }
  }
}

/** Normalises line endings and strips the byte-order mark and control characters. */
export function normalise(source: string): string {
  return source
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
}

export function parseDocument(raw: string, format: SourceFormat, title: string): ParseResult {
  const checks: Check[] = [];
  const source = normalise(raw);
  if (source.trim() === "") {
    return { chunks: [], checks: [{ level: "error", code: "empty", message: "The document is empty." }] };
  }

  const blocks = format === "markdown" ? markdownBlocks(source, checks) : textBlocks(source, checks);
  checkTables(blocks, checks);
  if (format === "markdown" && !blocks.some((b) => b.kind === "heading")) {
    checks.push({
      level: "info",
      code: "no_headings",
      message: "No headings found, so chunks are split by size only and cite the document title.",
    });
  }

  const chunks: Chunk[] = [];
  const path: { level: number; text: string }[] = [];
  let current: Block[] = [];
  let currentWords = 0;
  let currentPath: string[] = [title];

  const flush = () => {
    if (current.length === 0) return;
    const content = current.map((b) => b.text).join("\n\n");
    chunks.push({
      ordinal: chunks.length,
      headingPath: currentPath,
      content,
      wordCount: countWords(content),
      hasCode: current.some((b) => b.kind === "code"),
      hasTable: current.some((b) => b.kind === "table"),
    });
    current = [];
    currentWords = 0;
  };

  for (const b of blocks) {
    if (b.kind === "heading") {
      flush();
      while (path.length && path[path.length - 1].level >= (b.level ?? 1)) path.pop();
      path.push({ level: b.level ?? 1, text: b.text });
      currentPath = path.map((p) => p.text);
      continue;
    }
    const words = countWords(b.text);
    if (currentWords > 0 && currentWords + words > TARGET_MAX_WORDS) flush();
    current.push(b);
    currentWords += words;
  }
  flush();

  const seen = new Map<string, number>();
  for (const c of chunks) {
    if (c.wordCount > OVERSIZE_WORDS) {
      checks.push({
        level: "warning",
        code: "oversized_chunk",
        chunk: c.ordinal,
        message: `Chunk ${c.ordinal + 1} has ${c.wordCount} words because a single block (code, table or list) is that long and is never split.`,
      });
    }
    if (c.wordCount < TINY_WORDS) {
      checks.push({
        level: "info",
        code: "tiny_chunk",
        chunk: c.ordinal,
        message: `Chunk ${c.ordinal + 1} has only ${c.wordCount} words; check nothing was lost.`,
      });
    }
    const key = c.content.replace(/\s+/g, " ").trim().toLowerCase();
    const first = seen.get(key);
    if (first !== undefined) {
      checks.push({
        level: "warning",
        code: "duplicate_chunk",
        chunk: c.ordinal,
        message: `Chunk ${c.ordinal + 1} repeats chunk ${first + 1} word for word.`,
      });
    } else {
      seen.set(key, c.ordinal);
    }
  }
  return { chunks, checks };
}
