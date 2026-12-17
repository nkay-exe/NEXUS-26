/**
 * Cover art for lessons and courses, drawn in SVG from the topic. There are no lesson images, so
 * each topic gets a small diagram-like motif (stacked layers, a bit grid, an echo…) on one of
 * three violet/blue gradients. Purely decorative: it says nothing the title does not.
 */

type Motif = "servers" | "layers" | "ports" | "address" | "bits" | "arp" | "routing" | "echo" | "transport" | "network";

function motifFor(key: string): Motif {
  const k = key.toLowerCase();
  if (/server|system|infra/.test(k)) return "servers";
  if (/layer/.test(k)) return "layers";
  if (/ethernet|mac|switch/.test(k)) return "ports";
  if (/subnet/.test(k)) return "bits";
  if (/ipv4|address/.test(k)) return "address";
  if (/arp/.test(k)) return "arp";
  if (/rout/.test(k)) return "routing";
  if (/icmp|ping|trace/.test(k)) return "echo";
  if (/tcp|udp|transport/.test(k)) return "transport";
  return "network";
}

const PALETTES = [
  ["#2a1660", "#5b3bd6", "#e27bff"],
  ["#141a52", "#3f5bea", "#9b72ff"],
  ["#2b0f4a", "#8a3fd8", "#7f9bff"],
] as const;

function hash(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

function MotifShape({ motif }: { motif: Motif }) {
  const line = {
    fill: "none",
    stroke: "rgb(255 255 255 / 0.85)",
    strokeWidth: 2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  } as const;
  const soft = { ...line, stroke: "rgb(255 255 255 / 0.35)" };
  switch (motif) {
    case "servers":
      return (
        <g transform="translate(160 92)">
          {[-48, -16, 16].map((y, i) => (
            <g key={y}>
              <rect
                x={-70}
                y={y}
                width={140}
                height={26}
                rx={6}
                {...(i === 1 ? line : soft)}
                fill={i === 1 ? "rgb(255 255 255 / 0.12)" : "none"}
              />
              <circle cx={-54} cy={y + 13} r={3} fill="rgb(255 255 255 / 0.8)" />
              <path d={`M10 ${y + 13} H56`} {...soft} />
            </g>
          ))}
        </g>
      );
    case "layers":
      return (
        <g transform="translate(160 92)">
          {[36, 12, -12, -36].map((y, i) => (
            <path
              key={y}
              d={`M-70 ${y} L0 ${y - 22} L70 ${y} L0 ${y + 22} Z`}
              {...(i === 1 ? line : soft)}
              fill={i === 1 ? "rgb(255 255 255 / 0.12)" : "none"}
            />
          ))}
        </g>
      );
    case "ports":
      return (
        <g transform="translate(76 62)">
          <rect x={-6} y={-8} width={180} height={76} rx={10} {...soft} />
          {Array.from({ length: 12 }, (_, i) => (
            <rect
              key={i}
              x={6 + (i % 6) * 27}
              y={i < 6 ? 6 : 34}
              width={18}
              height={18}
              rx={3}
              {...(i === 3 || i === 8 ? line : soft)}
              fill={i === 3 || i === 8 ? "rgb(255 255 255 / 0.2)" : "none"}
            />
          ))}
        </g>
      );
    case "bits":
      return (
        <g transform="translate(64 52)" fontFamily="ui-monospace, monospace" fontSize="15">
          {Array.from({ length: 32 }, (_, i) => (
            <text
              key={i}
              x={(i % 8) * 25}
              y={Math.floor(i / 8) * 26}
              fill={i < 26 ? "rgb(255 255 255 / 0.9)" : "rgb(255 255 255 / 0.35)"}
            >
              {(0xc0a80a4d >>> (31 - i)) & 1}
            </text>
          ))}
        </g>
      );
    case "address":
      return (
        <g transform="translate(160 92)">
          {[-96, -32, 32, 96].map((x, i) => (
            <g key={x}>
              <rect
                x={x - 26}
                y={-18}
                width={52}
                height={36}
                rx={8}
                {...(i === 3 ? line : soft)}
                fill={i === 3 ? "rgb(255 255 255 / 0.14)" : "none"}
              />
              {i < 3 ? <circle cx={x + 32} cy={12} r={2.5} fill="rgb(255 255 255 / 0.7)" /> : null}
            </g>
          ))}
        </g>
      );
    case "arp":
      return (
        <g transform="translate(160 92)">
          <circle cx={-80} r={20} {...line} />
          <circle cx={80} r={20} {...line} fill="rgb(255 255 255 / 0.12)" />
          <path d="M-56 -6 H56 M46 -14 56 -6 46 2" {...line} />
          <path d="M56 10 H-56 M-46 2 -56 10 -46 18" {...soft} />
        </g>
      );
    case "routing":
      return (
        <g transform="translate(160 92)">
          <path d="M-110 30 L-50 -30 L10 20 L70 -34 L120 10" {...soft} />
          <path d="M-110 30 L-50 -30 L10 20" {...line} />
          {[
            [-110, 30],
            [-50, -30],
            [10, 20],
            [70, -34],
            [120, 10],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={8} {...(i < 3 ? line : soft)} fill="rgb(20 12 40)" />
          ))}
        </g>
      );
    case "echo":
      return (
        <g transform="translate(110 92)">
          <circle r={8} fill="rgb(255 255 255 / 0.9)" />
          {[28, 52, 76, 100].map((r, i) => (
            <path
              key={r}
              d={`M${r * 0.7} ${-r * 0.7} A${r} ${r} 0 0 1 ${r * 0.7} ${r * 0.7}`}
              {...(i === 0 ? line : soft)}
            />
          ))}
        </g>
      );
    case "transport":
      return (
        <g transform="translate(160 92)">
          <path d="M-90 -40 V40 M90 -40 V40" {...soft} />
          <path d="M-90 -26 L90 -6 M90 4 L-90 24 M-90 34 L90 40" {...line} />
        </g>
      );
    default:
      return (
        <g transform="translate(160 92)">
          <path d="M-80 20 L-20 -30 L40 10 L90 -24 M-20 -30 L-10 40 L40 10" {...soft} />
          {[
            [-80, 20],
            [-20, -30],
            [40, 10],
            [90, -24],
            [-10, 40],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={6} fill="rgb(255 255 255 / 0.85)" />
          ))}
        </g>
      );
  }
}

export function CoverArt({ topic, className = "" }: { topic: string; className?: string }) {
  const [deep, mid, glow] = PALETTES[hash(topic) % PALETTES.length];
  const id = `cv-${hash(topic).toString(36)}`;
  return (
    <svg
      viewBox="0 0 320 184"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={deep} />
          <stop offset="1" stopColor="#0d0a18" />
        </linearGradient>
        <radialGradient id={`${id}-glow`} cx="0.78" cy="0.2" r="0.75">
          <stop offset="0" stopColor={glow} stopOpacity="0.55" />
          <stop offset="0.45" stopColor={mid} stopOpacity="0.35" />
          <stop offset="1" stopColor={mid} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="320" height="184" fill={`url(#${id}-bg)`} />
      <rect width="320" height="184" fill={`url(#${id}-glow)`} />
      <MotifShape motif={motifFor(topic)} />
    </svg>
  );
}
