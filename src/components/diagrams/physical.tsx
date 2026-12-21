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

/* ---------- Lesson 2: one switch port and the device at the other end of its cable ---------- */

export const PORT_VIEWBOX = "-222 -39 443 268";

export type PairState = { lit: [boolean, boolean, boolean, boolean]; broken?: number; crushed?: boolean };

/** The four twisted pairs in T568B order: orange (pins 1-2), green (3-6), blue (4-5), brown (7-8). */
const PAIRS = [
  { name: "orange", colour: "var(--signal)" },
  { name: "green", colour: "var(--ok)" },
  { name: "blue", colour: "var(--blue)" },
  { name: "brown", colour: "color-mix(in oklab, var(--signal) 45%, var(--danger))" },
];

function EndLabel({ x, y, title, mode, running, tone: t }: { x: number; y: number; title: string; mode: string; running: string; tone: string }) {
  return (
    <g>
      <text x={x} y={y} textAnchor="middle" className="fill-foreground text-[16px] font-medium">
        {title}
      </text>
      <text x={x} y={y + 19} textAnchor="middle" className="fill-muted font-mono text-[14px]">
        set to {mode}
      </text>
      <text x={x} y={y + 38} textAnchor="middle" fill={t} className="font-mono text-[14px] font-semibold">
        {running}
      </text>
    </g>
  );
}

/**
 * A switch on the left and an end device on the right, joined by a twisted-pair cable drawn as its four
 * pairs. Lit pairs carry the link (two at 10 or 100 Mb/s, all four at 1 Gb/s); a broken pair has a gap,
 * a crushed cable has a pinch, and collision marks appear at an end running half duplex against full.
 */
export function PortScene({
  pairs,
  device,
  switchMode,
  deviceMode,
  switchRunning,
  deviceRunning,
  switchTone,
  deviceTone,
  collisionsAt,
  port = "Gi1/0/9",
}: {
  port?: string;
  pairs: PairState;
  device: string;
  switchMode: string;
  deviceMode: string;
  switchRunning: string;
  deviceRunning: string;
  switchTone: string;
  deviceTone: string;
  collisionsAt?: "switch" | "device";
}) {
  const SW: Pt = [0, 5.4];
  const DEV: Pt = [5.4, 0];
  const [A, B] = [iso([SW[0] + 2.2, SW[1] + 0.55, 0.3]), iso([DEV[0] + 0.6, DEV[1] + 1.4, 0.3])] as XY[];
  const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const [nx, ny] = [-(B[1] - A[1]) / len, (B[0] - A[0]) / len];
  const off = (p: XY, k: number): XY => [p[0] + nx * k, p[1] + ny * k];
  const pinch = 0.55;
  return (
    <g>
      <Block at={[-1, -1, 0]} size={[9.4, 9.4, 0.12]} tint="var(--line)" strength={0.5} />
      <Block at={[SW[0], SW[1], 0.12]} size={[2.2, 1.1, 0.5]} tint="var(--cyan)" />
      <Block at={[DEV[0], DEV[1], 0.12]} size={[1.2, 1.4, 1.1]} tint="var(--magenta)" />
      {PAIRS.map((p, i) => {
        const k = (i - 1.5) * 4.6;
        const lit = pairs.lit[i];
        const common = { stroke: p.colour, strokeWidth: 2, strokeLinecap: "round" as const, strokeOpacity: lit ? 1 : 0.22 };
        if (pairs.crushed) {
          // The pinch: every pair squeezed together at one point along the run.
          const m = lerp(A, B, pinch);
          return <polyline key={p.name} points={pts(off(A, k), off(lerp(A, B, pinch - 0.08), k), off(m, k * 0.2), off(lerp(A, B, pinch + 0.08), k), off(B, k))} fill="none" {...common} />;
        }
        if (pairs.broken === i) {
          return (
            <g key={p.name}>
              <line x1={off(A, k)[0]} y1={off(A, k)[1]} x2={off(lerp(A, B, 0.42), k)[0]} y2={off(lerp(A, B, 0.42), k)[1]} {...common} strokeOpacity={0.9} />
              <line x1={off(lerp(A, B, 0.58), k)[0]} y1={off(lerp(A, B, 0.58), k)[1]} x2={off(B, k)[0]} y2={off(B, k)[1]} {...common} strokeOpacity={0.9} />
              <circle cx={off(lerp(A, B, 0.42), k)[0]} cy={off(lerp(A, B, 0.42), k)[1]} r={3} fill="var(--danger)" />
              <circle cx={off(lerp(A, B, 0.58), k)[0]} cy={off(lerp(A, B, 0.58), k)[1]} r={3} fill="var(--danger)" />
            </g>
          );
        }
        return <line key={p.name} x1={off(A, k)[0]} y1={off(A, k)[1]} x2={off(B, k)[0]} y2={off(B, k)[1]} {...common} />;
      })}
      {pairs.crushed ? <Spill at={lerp(A, B, pinch)} colour="var(--danger)" /> : null}
      {pairs.broken !== undefined ? (
        <text x={lerp(A, B, 0.5)[0]} y={lerp(A, B, 0.5)[1] - 16} textAnchor="middle" className="fill-danger font-mono text-[13px]">
          brown pair open
        </text>
      ) : null}
      {collisionsAt ? (
        <g stroke="var(--danger)" strokeWidth={2} strokeLinecap="round">
          {[0.12, 0.2].map((f) => {
            const c = lerp(collisionsAt === "switch" ? A : B, collisionsAt === "switch" ? B : A, f);
            return (
              <g key={f}>
                <line x1={c[0] - 5} y1={c[1] - 5 - 12} x2={c[0] + 5} y2={c[1] + 5 - 12} />
                <line x1={c[0] + 5} y1={c[1] - 5 - 12} x2={c[0] - 5} y2={c[1] + 5 - 12} />
              </g>
            );
          })}
        </g>
      ) : null}
      {(() => {
        const [sx, sy] = iso([SW[0] + 1.1, SW[1] + 1.1, 0.12]);
        const [dx, dy] = iso([DEV[0] + 1.2, DEV[1] + 1.4, 0.12]);
        return (
          <>
            <EndLabel x={sx - 10} y={sy + 26} title={`Switch, ${port}`} mode={switchMode} running={switchRunning} tone={switchTone} />
            <EndLabel x={dx + 10} y={dy + 26} title={device} mode={deviceMode} running={deviceRunning} tone={deviceTone} />
          </>
        );
      })()}
    </g>
  );
}

/* ---------- Lesson 2's large diagram: one PoE switch powering an access point, a phone and a camera ---------- */

export const POE_VIEWBOX = "-248 -36 486 322";

function Powered({ at, size, tint, name, detail, on, below }: { at: Pt; size: [number, number, number]; tint: string; name: string; detail: string; on: boolean; below?: boolean }) {
  const [x, y] = at;
  const [tx, ty] = iso([x + size[0] / 2, y + size[1] / 2, size[2] + 0.12]);
  const [lx, ly] = iso([x + size[0] * 0.7, y + size[1], size[2] * 0.6]);
  return (
    <g>
      <Block at={[x, y, 0.12]} size={size} tint={tint} strength={on ? 1 : 0.45} />
      <circle cx={lx} cy={ly} r={3.5} fill={on ? "var(--ok)" : "var(--signal)"} />
      {below ? (
        (() => {
          const [bx, by] = iso([x + size[0], y + size[1], 0.12]);
          return (
            <g>
              <text x={bx} y={by + 22} textAnchor="middle" className="fill-foreground text-[16px] font-medium">
                {name}
              </text>
              <text x={bx} y={by + 40} textAnchor="middle" className="fill-muted font-mono text-[14px]">
                {detail}
              </text>
            </g>
          );
        })()
      ) : (
        <Tag x={tx} y={ty - 30} name={name} detail={detail} />
      )}
    </g>
  );
}

export function PoeScene() {
  const SW: Pt = [1.2, 1.2];
  const swSize: [number, number, number] = [3, 1.6, 0.6];
  // Three ports along the switch's front (lower-left) face.
  const port = (i: number): Pt => [SW[0] + 0.6 + i * 0.9, SW[1] + swSize[1], 0.4];
  const AP: Pt = [8, 0.6];
  const PHONE: Pt = [6.6, 6.8];
  const CAM: Pt = [0.6, 7.6];
  const run = (from: Pt, to: Pt, ok: boolean) => {
    const a = iso(from);
    const b = iso(to);
    const c = "var(--signal)";
    return (
      <g>
        <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={c} strokeOpacity={ok ? 0.22 : 0.1} strokeWidth={8} strokeLinecap="round" />
        <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={c} strokeWidth={2} strokeLinecap="round" strokeDasharray={ok ? undefined : "6 5"} />
      </g>
    );
  };
  const used = 312;
  const budget = 370;
  const [sx, sy] = iso([SW[0] + swSize[0] / 2, SW[1] + swSize[1] / 2, swSize[2] + 0.12]);
  return (
    <g>
      <Block at={[0, 0, 0]} size={[10, 10, 0.12]} tint="var(--line)" strength={0.5} />
      {run([port(2)[0], port(2)[1], 0.12], [AP[0] + 0.9, AP[1] + 1.8, 0.12], true)}
      {run([port(1)[0], port(1)[1], 0.12], [PHONE[0] + 0.6, PHONE[1], 0.12], true)}
      {run([port(0)[0], port(0)[1], 0.12], [CAM[0] + 0.65, CAM[1], 0.12], false)}
      <Block at={[SW[0], SW[1], 0.12]} size={swSize} tint="var(--cyan)" />
      {[0, 1, 2].map((i) => {
        const [px, py] = iso(port(i));
        return <rect key={i} x={px - 6} y={py - 4} width={12} height={7} rx={1.5} fill={i === 0 ? "var(--signal)" : "var(--ok)"} />;
      })}
      <Tag x={sx} y={sy - 34} name="Library switch" detail="802.3at, 30 W per port" />
      <Powered at={AP} size={[1.8, 1.8, 0.3]} tint="var(--accent)" name="Access point" detail="class 4: 25.5 W" on />
      <Powered at={PHONE} size={[1.2, 1.5, 0.6]} tint="var(--blue)" name="Desk phone" detail="class 2: 6.5 W" on below />
      <Powered at={CAM} size={[1.3, 1.3, 1.3]} tint="var(--magenta)" name="Entrance camera" detail="class 6, given 30 W" on={false} />
      <g transform="translate(-240 236)">
        <text x={0} y={0} className="fill-foreground text-[15px] font-medium">
          PoE budget
        </text>
        <rect x={0} y={10} width={160} height={8} rx={4} fill="var(--line)" />
        <rect x={0} y={10} width={(160 * used) / budget} height={8} rx={4} fill="var(--signal)" />
        <text x={0} y={38} className="fill-muted font-mono text-[14px]">
          {used} of {budget} W in use
        </text>
      </g>
    </g>
  );
}
