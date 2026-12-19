/**
 * The id given to a lesson heading. Shared by the Markdown renderer (which sets the id) and the
 * lesson page's contents rail (which links to it), so both derive it the same way from the text.
 */
export function headingId(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** The level-2 headings of a lesson's Markdown, in order, ignoring fenced code blocks. */
export function lessonSections(markdown: string): { id: string; title: string }[] {
  const out: { id: string; title: string }[] = [];
  let fenced = false;
  for (const line of markdown.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    if (fenced) continue;
    const m = /^##\s+(.+?)\s*#*\s*$/.exec(line);
    if (m) {
      const title = m[1].replace(/[*_`]/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
      out.push({ id: headingId(title), title });
    }
  }
  return out;
}
