import { Block, Cable, Tag, iso, type Pt } from "./iso";

/**
 * The TCP three-way handshake as a 3D ladder: two tall pillars (client and server) standing level with
 * each other, and each segment as a ribbon between them, with time running downwards. Used as the TCP
 * lesson's large diagram.
 */

export const HANDSHAKE_VIEWBOX = "-292 -186 549 352";

const CLIENT: Pt = [0, 8];
const SERVER: Pt = [8, 0];
const TOP = 9;
const W = 1.1;

type Seg = {
  from: "client" | "server";
  label: string;
  detail: string;
  z: number;
  tone: string;
  faint?: boolean;
};

const SEGMENTS: Seg[] = [
  {
    from: "client",
    label: "SYN",
    detail: "seq=1000",
    z: 8,
    tone: "var(--cyan)",
  },
  {
    from: "server",
    label: "SYN-ACK",
    detail: "seq=5000 ack=1001",
    z: 6.1,
    tone: "var(--accent-strong)",
  },
  {
    from: "client",
    label: "ACK",
    detail: "ack=5001, connection open",
    z: 4.2,
    tone: "var(--ok)",
  },
  {
    from: "client",
    label: "data",
    detail: "your booking request",
    z: 2.3,
    tone: "var(--muted)",
    faint: true,
  },
];

// The visible inner edges of each pillar, where ribbons leave and land.
const clientEdge = (z: number): Pt => [CLIENT[0] + W, CLIENT[1] + W, z];
const serverEdge = (z: number): Pt => [SERVER[0], SERVER[1] + W, z];

function Ribbon({ s }: { s: Seg }) {
  const drop = 0.6;
  const a = s.from === "client" ? clientEdge(s.z) : serverEdge(s.z);
  const b = s.from === "client" ? serverEdge(s.z - drop) : clientEdge(s.z - drop);
  const [x1, y1] = iso(a);
  const [x2, y2] = iso(b);
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const head = (dx: number) => `${x2 - 12 * Math.cos(ang + dx)},${y2 - 12 * Math.sin(ang + dx)}`;
  const [mx, my] = [(x1 + x2) / 2, (y1 + y2) / 2];
  return (
    <g opacity={s.faint ? 0.75 : 1}>
      {!s.faint && (
        <line
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke={s.tone}
          strokeOpacity={0.25}
          strokeWidth={9}
          strokeLinecap="round"
        />
      )}
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={s.tone}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeDasharray={s.faint ? "6 6" : undefined}
      />
      <polygon points={`${x2},${y2} ${head(0.45)} ${head(-0.45)}`} fill={s.tone} />
      <text x={mx} y={my - 26} textAnchor="middle" fill={s.tone} className="text-[17px] font-semibold">
        {s.label}
      </text>
      <text x={mx} y={my - 9} textAnchor="middle" className="fill-muted font-mono text-[14px]">
        {s.detail}
      </text>
    </g>
  );
}

export function HandshakeScene() {
  const [cx, cy] = iso([CLIENT[0] + W / 2, CLIENT[1] + W / 2, TOP + 0.12]);
  const [sx, sy] = iso([SERVER[0] + W / 2, SERVER[1] + W / 2, TOP + 0.12]);
  const [t1x, t1y] = iso([CLIENT[0], CLIENT[1] + W, TOP - 0.6]);
  const [, t2y] = iso([CLIENT[0], CLIENT[1] + W, 1.2]);
  return (
    <g>
      <Block
        at={[CLIENT[0] - 0.5, CLIENT[1] - 0.5, 0]}
        size={[W + 1, W + 1, 0.12]}
        tint="var(--line-strong)"
        strength={0.6}
      />
      <Block
        at={[SERVER[0] - 0.5, SERVER[1] - 0.5, 0]}
        size={[W + 1, W + 1, 0.12]}
        tint="var(--line-strong)"
        strength={0.6}
      />
      <Cable
        from={[CLIENT[0] + W + 0.5, CLIENT[1] + W / 2, 0.12]}
        to={[SERVER[0] + W / 2, SERVER[1] + W + 0.5, 0.12]}
      />
      <Block at={[CLIENT[0], CLIENT[1], 0.12]} size={[W, W, TOP]} tint="var(--blue)" strength={0.75} />
      <Block at={[SERVER[0], SERVER[1], 0.12]} size={[W, W, TOP]} tint="var(--magenta)" strength={0.75} />
      {SEGMENTS.map((s) => (
        <Ribbon key={s.label} s={s} />
      ))}
      <Tag x={cx} y={cy - 24} name="Staff office PC" detail="port 50322" />
      <Tag x={sx} y={sy - 24} name="Booking server" detail="port 443" />
      <g className="text-muted">
        <line x1={t1x - 26} y1={t1y} x2={t1x - 26} y2={t2y} stroke="currentColor" strokeWidth={1.5} />
        <polygon points={`${t1x - 26},${t2y + 8} ${t1x - 31},${t2y - 2} ${t1x - 21},${t2y - 2}`} fill="currentColor" />
        <text x={t1x - 36} y={(t1y + t2y) / 2} textAnchor="end" className="fill-muted text-[15px]">
          time
        </text>
      </g>
    </g>
  );
}
