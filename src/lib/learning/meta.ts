/**
 * A lesson's page settings, written in its Markdown right after the title so they are reviewed with
 * the text in the Knowledge Core:
 *
 *   ```lesson
 *   subtitle: How devices on one network find each other.
 *   diagram: ethernet-frame
 *   simulator: mac-decoder
 *   simulator-label: Try the simulator
 *   ```
 *
 * The Markdown renderer does not show this block; the lesson page reads it with lessonMeta().
 */
export type LessonMeta = { subtitle?: string; diagram?: string; simulator?: string; simulatorLabel?: string };

const KEYS: Record<string, keyof LessonMeta> = {
  subtitle: "subtitle",
  diagram: "diagram",
  simulator: "simulator",
  "simulator-label": "simulatorLabel",
};

export function lessonMeta(markdown: string): LessonMeta | null {
  const m = /^```lesson[ \t]*\n([\s\S]*?)\n```[ \t]*$/m.exec(markdown);
  if (!m) return null;
  const meta: LessonMeta = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i < 0) continue;
    const key = KEYS[line.slice(0, i).trim().toLowerCase()];
    const value = line.slice(i + 1).trim();
    if (key && value) meta[key] = value;
  }
  return meta;
}
