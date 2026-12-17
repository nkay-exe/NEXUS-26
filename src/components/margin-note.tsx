/**
 * A short handwritten annotation with a pencil arrow, like a note in an engineer's notebook.
 * The arrow points from the note towards what it describes. Use sparingly: one or two per page.
 */
type Direction = "left" | "right" | "down" | "up" | "down-left" | "down-right";

const ARROWS: Record<Direction, string> = {
  right: "M4 18 C 22 6, 42 6, 58 14 M50 6 L58 14 L48 20",
  left: "M58 18 C 40 6, 20 6, 4 14 M12 6 L4 14 L14 20",
  down: "M30 2 C 18 16, 20 34, 28 50 M20 44 L28 50 L34 41",
  up: "M30 50 C 18 36, 20 18, 28 2 M20 9 L28 2 L34 11",
  "down-left": "M56 4 C 44 10, 22 22, 8 44 M8 33 L8 44 L19 42",
  "down-right": "M4 4 C 16 10, 38 22, 52 44 M52 33 L52 44 L41 42",
};

export function MarginNote({
  children,
  arrow,
  className = "",
  arrowFirst = false,
}: {
  children: React.ReactNode;
  arrow?: Direction;
  className?: string;
  arrowFirst?: boolean;
}) {
  const svg = arrow ? (
    <svg viewBox="0 0 62 54" aria-hidden="true" className="h-9 w-10 shrink-0 text-accent-strong/80">
      <path
        d={ARROWS[arrow]}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ) : null;
  return (
    <p
      className={`flex items-center gap-1 font-[family-name:var(--font-hand)] text-2xl leading-none text-accent-strong ${className}`}
    >
      {arrowFirst ? svg : null}
      <span className="-rotate-2">{children}</span>
      {arrowFirst ? null : svg}
    </p>
  );
}
