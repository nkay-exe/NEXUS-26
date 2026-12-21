import type { ReactNode } from "react";
import { Block, Tag, iso, type Pt } from "./iso";

/**
 * The library uplink from the physical layer lessons: a cabinet in the library closet and a cabinet in
 * the comms room, joined by a run of cable laid in a duct. Each cabinet has a switch with a transceiver
 * (or an RJ45 port) at the end of the run. The same scene is the lesson's large diagram and the
 * simulator's live picture, so the link state colours the run and the transceivers.
 */

export const LINK_VIEWBOX = "-226 -88 452 322";

export type LinkState = "up" | "down" | "warn";
/** Why a link isn't up, so the picture can show it: no plug, signal fading, light not entering the core,
 * transmitter facing transmitter, two ends speaking different wavelengths, or a slower fallback. */
export type LinkFault = "plug" | "length" | "fibre" | "polarity" | "mismatch" | "speed";

const LIB: Pt = [0, 6];
const CORE: Pt = [6, 0];
const CAB: [number, number, number] = [1.6, 1.6, 4];

const tone = (s: LinkState) => (s === "up" ? "var(--ok)" : s === "warn" ? "var(--signal)" : "var(--danger)");

function Cabinet({ at, name, detail, port, state, empty }: { at: Pt; name: string; detail: string; port: string; state: LinkState; empty?: boolean }) {
  const [x, y] = at;
  const [tx, ty] = iso([x + CAB[0] / 2, y + CAB[1] / 2, CAB[2] + 0.1]);
  // The port on the cabinet's front face, about two thirds of the way up.
  const [px, py] = iso([x + 0.4, y + CAB[1], 2.7]);
  return (
    <g>
      <Block at={[x, y, 0.12]} size={CAB} tint="var(--line-strong)" strength={0.9} />
      {[0.9, 1.6, 2.3, 3.0, 3.6].map((h) => {
        const [a, b] = [iso([x + 0.12, y + CAB[1], h]), iso([x + CAB[0] - 0.12, y + CAB[1], h])];
        return <line key={h} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="var(--cyan)" strokeOpacity={0.55} strokeWidth={1.2} />;
      })}
      {empty ? (
        <rect x={px - 6.5} y={py - 5.5} width={13} height={8} rx={2} fill="none" stroke={tone(state)} strokeWidth={1.5} />
      ) : (
        <rect x={px - 7} y={py - 6} width={14} height={9} rx={2} fill={tone(state)} />
      )}
      <text x={px + 14} y={py + 2} className="fill-foreground font-mono text-[14px]">
        {port}
      </text>
      <Tag x={tx} y={ty - 36} name={name} detail={detail} />
    </g>
  );
}

type XY = [number, number];
const lerp = (p: XY, q: XY, f: number): XY => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
const pts = (...ps: XY[]) => ps.map((p) => p.join(",")).join(" ");

/** A small arrowhead at `tip`, pointing away from `from`. */
function Arrow({ from, tip, colour }: { from: XY; tip: XY; colour: string }) {
  const len = Math.hypot(tip[0] - from[0], tip[1] - from[1]) || 1;
  const [dx, dy] = [(tip[0] - from[0]) / len, (tip[1] - from[1]) / len];
  const [nx, ny] = [-dy, dx];
  const base: XY = [tip[0] - dx * 9, tip[1] - dy * 9];
  return <polygon points={pts(tip, [base[0] + nx * 5, base[1] + ny * 5], [base[0] - nx * 5, base[1] - ny * 5])} fill={colour} />;
}

/** Light leaking out of the side of the fibre where a multimode beam meets a single-mode core. */
function Spill({ at, colour }: { at: XY; colour: string }) {
  return (
    <g stroke={colour} strokeWidth={1.6} strokeLinecap="round">
      {[-60, -90, -120].map((deg) => {
        const r = (deg * Math.PI) / 180;
        return <line key={deg} x1={at[0] + Math.cos(r) * 5} y1={at[1] + Math.sin(r) * 5} x2={at[0] + Math.cos(r) * 14} y2={at[1] + Math.sin(r) * 14} />;
      })}
    </g>
  );
}

export function LinkScene({
  state,
  fault,
  medium,
  length,
  portA,
  portB,
  caption,
}: {
  state: LinkState;
  fault?: LinkFault;
  medium: string;
  length: string;
  portA: string;
  portB: string;
  caption?: string;
}) {
  // The duct runs along the ground between the two cabinets' front corners.
  const a: Pt = [LIB[0] + CAB[0] + 0.2, LIB[1] + CAB[1] / 2, 0.12];
  const b: Pt = [CORE[0] + CAB[0] / 2, CORE[1] + CAB[1] + 0.2, 0.12];
  const mid: Pt = [(a[0] + b[0]) / 2 + 0.6, (a[1] + b[1]) / 2 + 0.6, 0.12];
  const [A, M, B] = [iso(a), iso(mid), iso(b)] as XY[];
  const [lx, ly] = M;
  const c = tone(state);
  const line = { fill: "none", stroke: c, strokeWidth: 2.4, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  const gradId = `fade-${portA}-${portB}-${length}`.replace(/[^\w-]/g, "");

  let run: ReactNode;
  if (fault === "plug") {
    // Nothing fits the socket, so nothing is lit: the duct stays empty.
    run = null;
  } else if (fault === "length") {
    // Both ends send, but the signal fades out before it reaches the far end.
    run = (
      <>
        <defs>
          <linearGradient id={gradId} gradientUnits="userSpaceOnUse" x1={A[0]} y1={A[1]} x2={B[0]} y2={B[1]}>
            <stop offset="0" stopColor={c} stopOpacity={1} />
            <stop offset="0.38" stopColor={c} stopOpacity={0.15} />
            <stop offset="0.62" stopColor={c} stopOpacity={0.15} />
            <stop offset="1" stopColor={c} stopOpacity={1} />
          </linearGradient>
        </defs>
        <polyline points={pts(A, M, B)} {...line} stroke={`url(#${gradId})`} />
      </>
    );
  } else if (fault === "fibre") {
    // The light barely gets into the glass: a short stub at each end, spilling out sideways.
    const [sa, sb] = [lerp(A, M, 0.22), lerp(B, M, 0.22)];
    run = (
      <>
        <polyline points={pts(A, sa)} {...line} />
        <polyline points={pts(B, sb)} {...line} />
        <Spill at={sa} colour={c} />
        <Spill at={sb} colour={c} />
      </>
    );
  } else if (fault === "polarity") {
    // Transmitter faces transmitter: both ends push light in and it collides in the middle.
    const [ea, eb] = [lerp(A, M, 0.86), lerp(B, M, 0.86)];
    run = (
      <>
        <polyline points={pts(A, ea)} {...line} />
        <polyline points={pts(B, eb)} {...line} />
        <Arrow from={A} tip={ea} colour={c} />
        <Arrow from={B} tip={eb} colour={c} />
      </>
    );
  } else if (fault === "mismatch") {
    // Each end speaks its own wavelength, and neither understands the other.
    const [ea, eb] = [lerp(A, M, 0.9), lerp(B, M, 0.9)];
    run = (
      <>
        <polyline points={pts(A, ea)} {...line} stroke="var(--cyan)" />
        <polyline points={pts(B, eb)} {...line} stroke="var(--magenta)" />
        <circle cx={M[0]} cy={M[1]} r={3.5} fill={c} />
      </>
    );
  } else {
    run = (
      <>
        <polyline points={pts(A, M, B)} {...line} strokeDasharray={fault === "speed" ? "10 5" : undefined} />
        {state === "up" ? <polyline points={pts(A, M, B)} pathLength={100} className="nx-light" {...line} stroke="white" strokeWidth={3} /> : null}
      </>
    );
  }

  return (
    <g>
      <Block at={[-1, -1, 0]} size={[9.6, 9.6, 0.12]} tint="var(--line)" strength={0.5} />
      <polyline points={pts(A, M, B)} fill="none" stroke="var(--line-strong)" strokeWidth={12} strokeLinejoin="round" strokeLinecap="round" />
      {run}
      <Cabinet at={LIB} name="Library closet" detail="access switch" port={portA} state={state} empty={fault === "plug"} />
      <Cabinet at={CORE} name="Comms room" detail="core switch" port={portB} state={state} empty={fault === "plug"} />
      <text x={lx} y={ly + 26} textAnchor="middle" className="fill-foreground text-[16px] font-medium">
        {medium}
      </text>
      <text x={lx} y={ly + 46} textAnchor="middle" className="fill-muted font-mono text-[14px]">
        {length}
      </text>
      {caption ? (
        <text x={lx} y={ly + 74} textAnchor="middle" fill={c} className="text-[16px] font-semibold">
          {caption}
        </text>
      ) : null}
    </g>
  );
}
