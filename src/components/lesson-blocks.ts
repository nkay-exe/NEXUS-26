/**
 * Lesson Markdown conventions, kept as plain Markdown so the text still reads well in the Knowledge
 * Core review screen and in retrieval chunks:
 *
 *   > **Scenario:** …            a real-world situation (also: In this lesson, Try it, Watch out, Field note, Mini project)
 *   > **Predict, then check:** … a question; a later paragraph starting **Answer:** is hidden until revealed
 *   > **Quick check:** …         same, for a short self-test
 *
 *   ```steps
 *   Title | Explanation
 *   ```                           an interactive step-through (rendered by <StepThrough>)
 *
 *   ```sim
 *   encapsulation
 *   ```                           an interactive simulation from ./sims
 *
 * `rehypeLessonBlocks` marks callout blockquotes with `data-callout` and wraps answers in
 * <details>. It builds ordinary elements only; raw HTML in lesson text is still never rendered.
 */

type Text = { type: "text"; value: string };
type Element = {
  type: "element";
  tagName: string;
  properties: Record<string, unknown>;
  children: Node[];
};
type Node = Text | Element | { type: string; children?: Node[]; value?: string };
type Root = { type: "root"; children: Node[] };

export const CALLOUTS = {
  "in this lesson": "in-this-lesson",
  scenario: "scenario",
  "try it": "try-it",
  "watch out": "watch-out",
  "field note": "field-note",
  "predict, then check": "predict",
  "quick check": "quick-check",
  "mini project": "mini-project",
} as const;

export type CalloutKind = (typeof CALLOUTS)[keyof typeof CALLOUTS];

const REVEAL: ReadonlySet<CalloutKind> = new Set(["predict", "quick-check"]);

const isElement = (n: Node | undefined, tag?: string): n is Element =>
  !!n && n.type === "element" && (tag === undefined || (n as Element).tagName === tag);

export function textOf(n: Node): string {
  if (n.type === "text") return (n as Text).value;
  return ("children" in n && n.children ? n.children : []).map(textOf).join("");
}

/** The label of a paragraph that starts with bold text, e.g. "Answer" for `**Answer:** …`. */
function leadingLabel(p: Node | undefined): string | null {
  if (!isElement(p, "p")) return null;
  const first = p.children[0];
  if (!isElement(first, "strong")) return null;
  return textOf(first).trim().replace(/:$/, "").trim().toLowerCase();
}

/** Drops the colon from a leading bold label (in either the label or the text after it) and capitalises what follows. */
function tidyLabel(p: Element) {
  const label = p.children[0] as Element;
  const last = label.children[label.children.length - 1];
  if (last && last.type === "text") (last as Text).value = (last as Text).value.replace(/:\s*$/, "");
  const next = p.children[1];
  if (next && next.type === "text") {
    const t = next as Text;
    t.value = t.value.replace(/^:?\s*/, " ");
    t.value = " " + t.value.charAt(1).toUpperCase() + t.value.slice(2);
  }
}

/** Removes the bold label (and a following colon and space) from the start of a paragraph. */
function stripLabel(p: Element) {
  p.children.shift();
  const next = p.children[0];
  if (next && next.type === "text") {
    const t = next as Text;
    t.value = t.value.replace(/^:?\s*/, "");
    t.value = t.value.charAt(0).toUpperCase() + t.value.slice(1);
    if (!t.value) p.children.shift();
  }
}

function transformBlockquote(bq: Element) {
  const blocks = bq.children.filter((c) => isElement(c));
  const first = blocks[0] as Element | undefined;
  const label = leadingLabel(first);
  if (!first || !label || !(label in CALLOUTS)) return;
  const kind = CALLOUTS[label as keyof typeof CALLOUTS];
  bq.properties = { ...bq.properties, dataCallout: kind };
  // The bold label stays as the first <strong> (the page styles it); only its trailing colon goes.
  tidyLabel(first);

  if (!REVEAL.has(kind)) return;
  const answerAt = bq.children.findIndex((c) => leadingLabel(c) === "answer");
  if (answerAt < 0) return;
  const hidden = bq.children.splice(answerAt);
  const answer = hidden.find((c) => isElement(c, "p")) as Element;
  stripLabel(answer);
  bq.children.push({
    type: "element",
    tagName: "details",
    properties: { dataAnswer: "" },
    children: [
      { type: "element", tagName: "summary", properties: {}, children: [{ type: "text", value: "Show answer" }] },
      ...hidden,
    ],
  });
}

function walk(n: Node, steps: { count: number }) {
  for (const c of "children" in n && n.children ? n.children : []) {
    if (isElement(c, "blockquote")) transformBlockquote(c);
    // Number the ```steps blocks so each gets a stable anchor (#steps-1, #steps-2 …).
    if (isElement(c, "pre") && isElement(c.children[0], "code")) {
      const cls = (c.children[0] as Element).properties.className;
      if (Array.isArray(cls) && cls.includes("language-steps")) c.properties = { ...c.properties, dataStepsIndex: ++steps.count };
    }
    walk(c, steps);
  }
}

export function rehypeLessonBlocks() {
  return (tree: Root) => walk(tree, { count: 0 });
}

export type Step = { title: string; body: string };

/** Parses a ```steps block: one step per line, "Title | Explanation". Blank lines are ignored. */
export function parseSteps(source: string): Step[] {
  return source
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const bar = line.indexOf(" | ");
      return bar < 0 ? { title: "", body: line } : { title: line.slice(0, bar).trim(), body: line.slice(bar + 3).trim() };
    });
}
