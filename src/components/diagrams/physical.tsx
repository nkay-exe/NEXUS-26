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
const MOD_Z = 2.55; // height of the uplink port on each cabinet

const tone = (s: LinkState) => (s === "up" ? "var(--ok)" : s === "warn" ? "var(--signal)" : "var(--danger)");

/** Jacket colours from TIA-598: yellow for single-mode, aqua for OM3/OM4; copper patch cable drawn blue. */
export type CableKind = "copper" | "multimode" | "singlemode";
const JACKET: Record<CableKind, string> = { copper: "var(--blue)", multimode: "var(--cyan)", singlemode: "var(--signal)" };

function Cabinet({ at, name, detail }: { at: Pt; name: string; detail: string }) {
  const [x, y] = at;
  const [tx, ty] = iso([x + CAB[0] / 2, y + CAB[1] / 2, CAB[2] + 0.1]);
  return (
    <g>
      <Block at={[x, y, 0.12]} size={CAB} tint="var(--line-strong)" strength={0.9} />
      {[0.9, 1.6, 3.0, 3.6].map((h) => {
        const [a, b] = [iso([x + 0.12, y + CAB[1], h]), iso([x + CAB[0] - 0.12, y + CAB[1], h])];
        return <line key={h} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="var(--cyan)" strokeOpacity={0.45} strokeWidth={1.2} />;
      })}
      <Tag x={tx} y={ty - 36} name={name} detail={detail} />
    </g>
  );
}

/** The transceiver (or RJ45 socket) in a cabinet's uplink port, sticking out of the cabinet face. */
function Module({ at, size, led, empty }: { at: Pt; size: [number, number, number]; led: string; empty?: boolean }) {
  const [x, y, z = 0] = at;
  const [cx, cy] = iso([x + size[0], y + size[1], z + size[2] / 2]);
  if (empty) {
    const [ex, ey] = iso([x + size[0] / 2, y + size[1] / 2, z + size[2] / 2]);
    return <rect x={ex - 6} y={ey - 5} width={12} height={9} rx={2} fill="none" stroke={led} strokeWidth={1.5} strokeDasharray="3 2" />;
  }
  return (
    <g>
      <Block at={at} size={size} tint="var(--muted)" strength={1.1} />
      <circle cx={cx} cy={cy} r={2.6} fill={led} />
    </g>
  );
}

type XY = [number, number];
const lerp = (p: XY, q: XY, f: number): XY => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
const pts = (...ps: XY[]) => ps.map((p) => p.join(",")).join(" ");

/** The first fraction `f` of a polyline, by length. */
function part(line: XY[], f: number): XY[] {
  const seg = line.slice(1).map((p, i) => Math.hypot(p[0] - line[i][0], p[1] - line[i][1]));
  let left = seg.reduce((n, l) => n + l, 0) * f;
  const out: XY[] = [line[0]];
  for (let i = 0; i < seg.length; i++) {
    if (left >= seg[i]) {
      out.push(line[i + 1]);
      left -= seg[i];
    } else {
      out.push(lerp(line[i], line[i + 1], left / seg[i]));
      break;
    }
  }
  return out;
}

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

/**
 * The library uplink: two cabinets, a transceiver in each one's uplink port, and the cable between them
 * drawn as its two strands, one for each direction. The first strand carries the library's transmitter
 * to the core's receiver, the second the core's transmitter back. Each kind of fault looks different:
 * no plug, light fading with distance, light spilling out of the wrong fibre, both transmitters on the
 * same strand, two different wavelengths, or a slower fallback.
 */
export function LinkScene({
  state,
  fault,
  kind = "singlemode",
  medium,
  length,
  portA,
  portB,
  caption,
}: {
  state: LinkState;
  fault?: LinkFault;
  kind?: CableKind;
  medium: string;
  length: string;
  portA: string;
  portB: string;
  caption?: string;
}) {
  const modA: Pt = [LIB[0] + CAB[0], LIB[1] + 0.6, MOD_Z];
  const modB: Pt = [CORE[0] + 0.6, CORE[1] + CAB[1], MOD_Z];
  const a: Pt = [LIB[0] + CAB[0] + 0.3, LIB[1] + 0.8, 0.12];
  const b: Pt = [CORE[0] + 0.8, CORE[1] + CAB[1] + 0.3, 0.12];
  const mid: Pt = [(a[0] + b[0]) / 2 + 0.6, (a[1] + b[1]) / 2 + 0.6, 0.12];
  const strand = (k: number): XY[] =>
    [[modA[0] + 0.3, modA[1] + 0.2, MOD_Z + 0.15], [a[0], a[1], 0.12], mid, [b[0], b[1], 0.12], [modB[0] + 0.2, modB[1] + 0.3, MOD_Z + 0.15]].map(
      ([x, y, z = 0]) => iso([x + k * 0.07, y - k * 0.07, z + k * 0.1]) as XY,
    );
  const [s1, s2] = [strand(1), strand(-1).reverse()]; // s1 runs library -> core, s2 core -> library
  const [A, M, B] = [iso(a), iso(mid), iso(b)] as XY[];
  const [lx, ly] = M;
  const c = tone(state);
  const jacket = JACKET[kind];
  const line = { fill: "none", stroke: c, strokeWidth: 2, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  const dark = { ...line, stroke: "var(--line-strong)", strokeDasharray: "3 4" } as const;
  const gradId = `fade-${portA}-${portB}-${length}`.replace(/[^\w-]/g, "");

  let run: ReactNode;
  if (fault === "plug") {
    // Nothing fits the socket, so nothing is lit.
    run = null;
  } else if (fault === "length") {
    // Both ends send, but the signal fades out before it reaches the far end.
    run = (
      <>
        <defs>
          <linearGradient id={gradId} gradientUnits="userSpaceOnUse" x1={A[0]} y1={A[1]} x2={B[0]} y2={B[1]}>
            <stop offset="0" stopColor={c} stopOpacity={1} />
            <stop offset="0.38" stopColor={c} stopOpacity={0.12} />
            <stop offset="0.62" stopColor={c} stopOpacity={0.12} />
            <stop offset="1" stopColor={c} stopOpacity={1} />
          </linearGradient>
        </defs>
        <polyline points={pts(...s1)} {...line} stroke={`url(#${gradId})`} />
        <polyline points={pts(...s2)} {...line} stroke={`url(#${gradId})`} />
      </>
    );
  } else if (fault === "fibre") {
    // Each transmitter's light barely gets into the glass and spills out sideways.
    const [p1, p2] = [part(s1, 0.3), part(s2, 0.3)];
    run = (
      <>
        <polyline points={pts(...s1)} {...dark} />
        <polyline points={pts(...s2)} {...dark} />
        <polyline points={pts(...p1)} {...line} />
        <polyline points={pts(...p2)} {...line} />
        <Spill at={p1[p1.length - 1]} colour={c} />
        <Spill at={p2[p2.length - 1]} colour={c} />
      </>
    );
  } else if (fault === "polarity") {
    // Both transmitters are on the same strand, pushing light at each other; the other strand is dark.
    const fromA = part(s1, 0.46);
    const fromB = part([...s1].reverse(), 0.46);
    run = (
      <>
        <polyline points={pts(...s2)} {...dark} />
        <polyline points={pts(...fromA)} {...line} />
        <polyline points={pts(...fromB)} {...line} />
        <Arrow from={fromA[fromA.length - 2]} tip={fromA[fromA.length - 1]} colour={c} />
        <Arrow from={fromB[fromB.length - 2]} tip={fromB[fromB.length - 1]} colour={c} />
      </>
    );
  } else if (fault === "mismatch") {
    // Each end speaks its own wavelength, and neither understands the other.
    run = (
      <>
        <polyline points={pts(...part(s1, 0.55))} {...line} stroke="var(--cyan)" />
        <polyline points={pts(...part(s2, 0.55))} {...line} stroke="var(--magenta)" />
        <circle cx={M[0]} cy={M[1]} r={3.5} fill={c} />
      </>
    );
  } else {
    run = (
      <>
        <polyline points={pts(...s1)} {...line} strokeDasharray={fault === "speed" ? "8 5" : undefined} />
        <polyline points={pts(...s2)} {...line} strokeDasharray={fault === "speed" ? "8 5" : undefined} />
        {state === "up" ? (
          <>
            <polyline points={pts(...s1)} pathLength={100} className="nx-light" {...line} stroke="white" strokeWidth={2.6} />
            <polyline points={pts(...s2)} pathLength={100} className="nx-light" {...line} stroke="white" strokeWidth={2.6} />
          </>
        ) : null}
      </>
    );
  }

  const [ta, tb] = [iso([modA[0] + 0.3, modA[1] + 0.2, MOD_Z + 0.15]), iso([modB[0] + 0.2, modB[1] + 0.3, MOD_Z + 0.15])];
  return (
    <g>
      <Block at={[-1, -1, 0]} size={[9.6, 9.6, 0.12]} tint="var(--line)" strength={0.5} />
      <polyline points={pts(A, M, B)} fill="none" stroke="var(--line)" strokeWidth={18} strokeLinejoin="round" strokeLinecap="round" />
      <Cabinet at={LIB} name="Library closet" detail="access switch" />
      <Cabinet at={CORE} name="Comms room" detail="core switch" />
      {/* The cable's jacket, coloured by type, under its two strands. */}
      {fault === "plug" ? null : (
        <polyline
          points={pts(...strand(0))}
          fill="none"
          stroke={jacket}
          strokeOpacity={0.55}
          strokeWidth={11}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}
      {run}
      <Module at={modA} size={[0.35, 0.4, 0.3]} led={c} empty={fault === "plug"} />
      <Module at={modB} size={[0.4, 0.35, 0.3]} led={c} empty={fault === "plug"} />
      <text x={ta[0] + 14} y={ta[1] - 10} className="fill-foreground font-mono text-[14px] font-semibold">
        {portA}
      </text>
      <text x={tb[0] - 14} y={tb[1] - 10} textAnchor="end" className="fill-foreground font-mono text-[14px] font-semibold">
        {portB}
      </text>
      <text x={lx} y={ly + 30} textAnchor="middle" fill={jacket} className="text-[16px] font-semibold">
        {medium}
      </text>
      <text x={lx} y={ly + 50} textAnchor="middle" className="fill-muted font-mono text-[14px]">
        {length}
      </text>
      {caption ? (
        <text x={lx} y={ly + 76} textAnchor="middle" fill={c} className="text-[16px] font-semibold">
          {caption}
        </text>
      ) : null}
    </g>
  );
}

/* ---------- Lesson 2: one switch port and the device at the other end of its cable ---------- */

export const PORT_VIEWBOX = "-200 22 396 166";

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
      <Powered at={AP} size={[1.8, 1.8, 0.3]} tint="var(--accent)" name="Access point" detail="class 4: 30 W" on />
      <Powered at={PHONE} size={[1.2, 1.5, 0.6]} tint="var(--blue)" name="Desk phone" detail="class 2: 7 W" on below />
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

/* ---------- Lesson 3: the library's wiring closet, one rack with its airflow ---------- */

export const CLOSET_VIEWBOX = "-256 -224 506 378";

export type ClosetState = {
  /** The switch has port-side exhaust fans, so with its ports at the front it breathes in from the hot side. */
  reversed: boolean;
  /** A blanking panel closes the empty rack space, so hot air can't loop round to the front. */
  blanks: boolean;
  inletC: number;
  hotC: number;
  upsLabel: string;
  upsTone: string;
  inletTone: string;
};

const RW = 2.8; // width of the rack, along x
const RD = 2.4; // depth, along y: the front is the y = RD face, the back is y = 0
const RU = 0.5; // one rack unit, drawn taller than life so 1U equipment can carry its ports
const Z0 = 0.2; // the rack's plinth
const UNITS = 12;
const RH = Z0 + UNITS * RU;
const zOf = (u: number) => Z0 + u * RU;

function FlowArrow({ from, to, colour, dashed }: { from: Pt; to: Pt; colour: string; dashed?: boolean }) {
  const a = iso(from);
  const b = iso(to);
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const [dx, dy] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  const [nx, ny] = [-dy, dx];
  const base: XY = [b[0] - dx * 11, b[1] - dy * 11];
  return (
    <g>
      {/* A dark halo, so an arrow in front of the rack reads as passing in front of what's behind it. */}
      <line x1={a[0]} y1={a[1]} x2={base[0]} y2={base[1]} stroke="var(--surface)" strokeWidth={8} strokeLinecap="round" strokeOpacity={dashed ? 0 : 0.9} />
      <line x1={a[0]} y1={a[1]} x2={base[0]} y2={base[1]} stroke={colour} strokeWidth={4} strokeLinecap="round" strokeDasharray={dashed ? "6 5" : undefined} />
      <polygon points={pts(b as XY, [base[0] + nx * 7.5, base[1] + ny * 7.5], [base[0] - nx * 7.5, base[1] - ny * 7.5])} fill={colour} />
    </g>
  );
}

/** A thin line straight down from a point in the air to the floor, so you can read how high it is. */
function Drop({ at }: { at: Pt }) {
  const [a, b] = [iso(at), iso([at[0], at[1], 0.06])];
  return <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="var(--line-strong)" strokeWidth={1} strokeDasharray="2 3" />;
}

/** A row of small sockets along the front face of a piece of rack equipment. */
function Ports({ u, n, colour, pair }: { u: number; n: number; colour: string; pair?: boolean }) {
  const z = zOf(u) + RU / 2;
  // The front face is the x = RD plane, so a socket is a small parallelogram on it.
  const sock = (w: number, half: number) =>
    pts(...([[w - half, -0.13], [w + half, -0.13], [w + half, 0.13], [w - half, 0.13]] as [number, number][]).map(([y, dz]) => iso([RD - 0.03, y, z + dz]) as XY));
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const w = RW - 0.4 - (i * (RW - 0.8)) / (n - 1);
        return pair ? (
          <g key={i}>
            <polygon points={sock(w - 0.05, 0.04)} fill={colour} />
            <polygon points={sock(w + 0.05, 0.04)} fill={colour} />
          </g>
        ) : (
          <polygon key={i} points={sock(w, 0.07)} fill={colour} />
        );
      })}
    </g>
  );
}

/** A piece of rack equipment: `u` is its lowest rack unit, `h` its height in units, `depth` how far back it reaches. */
function Gear({ u, h, depth, tint, strength = 1 }: { u: number; h: number; depth: number; tint: string; strength?: number }) {
  return <Block at={[RD - 0.04 - depth, 0.1, zOf(u) + 0.02]} size={[depth, RW - 0.2, h * RU - 0.04]} tint={tint} strength={strength} />;
}

function Post({ x, y, ticks }: { x: number; y: number; ticks?: boolean }) {
  return (
    <g>
      <Block at={[x - 0.06, y - 0.06, 0.12]} size={[0.12, 0.12, RH - 0.12]} tint="var(--line-strong)" strength={1.2} />
      {ticks
        ? Array.from({ length: UNITS + 1 }, (_, i) => {
            const [a, b] = [iso([x + 0.06, y - 0.06, zOf(i)]), iso([x + 0.06, y + 0.06, zOf(i)])];
            return <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="var(--surface)" strokeWidth={1.2} />;
          })
        : null}
    </g>
  );
}

/** A curving arrow through a list of points, for air looping round where it shouldn't. */
function Loop({ via, colour }: { via: Pt[]; colour: string }) {
  const p = via.map((v) => iso(v) as XY);
  let d = `M ${p[0][0]} ${p[0][1]}`;
  for (let i = 1; i < p.length - 1; i++) {
    const m = lerp(p[i], p[i + 1], 0.5);
    d += ` Q ${p[i][0]} ${p[i][1]} ${m[0]} ${m[1]}`;
  }
  const [end, prev] = [p[p.length - 1], p[p.length - 2]];
  const len = Math.hypot(end[0] - prev[0], end[1] - prev[1]) || 1;
  const [dx, dy] = [(end[0] - prev[0]) / len, (end[1] - prev[1]) / len];
  const base: XY = [end[0] - dx * 9, end[1] - dy * 9];
  d += ` L ${base[0]} ${base[1]}`;
  return (
    <g>
      <path d={d} fill="none" stroke={colour} strokeWidth={2.6} strokeDasharray="5 4" strokeLinecap="round" />
      <polygon points={pts(end, [base[0] - dy * 6, base[1] + dx * 6], [base[0] + dy * 6, base[1] - dx * 6])} fill={colour} />
    </g>
  );
}

/**
 * The library's closet, L-B1: one open 4-post rack between a cold aisle in front (lower left) and a hot
 * aisle behind (upper right), against the closet's back wall. From the bottom up: a 2U UPS, a 3U space
 * that is either open or closed by a blanking panel, the 1U PoE switch, a cable manager, two patch panels,
 * a fibre panel and two blanking panels fitted long ago. The rack has no side panels, so you can watch
 * the air pass through the switch at its own height, front to back, or back to front with the wrong fans.
 */
export function ClosetScene({ reversed, blanks, inletC, hotC, upsLabel, upsTone, inletTone }: ClosetState) {
  const cold = "var(--cyan)";
  const hot = "var(--danger)";
  const U = { ups: 0, gap: 2, sw: 5, mgr: 6, ppA: 7, ppB: 8, fibre: 9, spare: 10 } as const;
  const zs = zOf(U.sw) + RU / 2;
  const zGap = zOf(U.gap) + 1.5 * RU;
  const swDepth = 1.7;

  // Labels in a column to the right, each with a leader to the front-right edge of the rack.
  const items: { z: number; name: string; detail: string; tone?: string; extra?: string; extraTone?: string }[] = [
    { z: zOf(U.fibre) + RU / 2, name: "Fibre panel", detail: "LC, to the MDF" },
    { z: zOf(U.ppA) + RU, name: "Patch panels", detail: "2 × 24 ports" },
    { z: zs, name: "PoE switch", detail: reversed ? "port-side exhaust" : "port-side intake", tone: reversed ? hot : "var(--ok)", extra: `inlet ${inletC} °C`, extraTone: inletTone },
    { z: zGap, name: blanks ? "Blanking panel" : "Open 3U gap", detail: blanks ? "gap closed" : "hot air leaks", tone: blanks ? "var(--ok)" : hot },
    { z: zOf(U.ups) + RU, name: "UPS", detail: upsLabel, tone: upsTone },
  ];
  const anchors = items.map((it) => iso([RD + 0.06, 0, it.z]) as XY);
  const colX = Math.max(...anchors.map((a) => a[0])) + 44;
  // Each label is two lines, or three for the switch; stack them from the top with an even gap.
  const top = anchors[0][1] - 72;
  const heights = items.map((it) => (it.extra ? 58 : 39));
  const gap = (anchors[anchors.length - 1][1] + 26 - top - heights.slice(0, -1).reduce((n, h) => n + h, 0)) / (items.length - 1);
  const ys = items.map((_, i) => top + heights.slice(0, i).reduce((n, h) => n + h, 0) + i * gap);

  const coldTile: [number, number, number, number] = [RD + 0.25, 0.15, 1.6, RW + 0.05];
  const hotTile: [number, number, number, number] = [-2.25, -0.2, 2, RW + 0.4];
  const wallX = -2.5;
  const wa = RW * 0.55; // the air path runs across the middle of the switch's front
  const back = RD - 0.04 - swDepth;
  const plane = (list: Pt[]) => pts(...list.map((p) => iso(p) as XY));
  const [signX, signY] = iso([wallX, RW - 0.2, RH - 0.1]);
  const [hx, hy] = iso([hotTile[0], hotTile[1] + hotTile[3], 0.06]);
  const [cx, cy] = iso([coldTile[0] + coldTile[2], coldTile[1] + coldTile[3], 0.06]);

  return (
    <g>
      {/* The closet: its back wall with the room's label, and the floor. */}
      <polygon
        points={plane([
          [wallX, -0.6, 0],
          [wallX, RW + 0.8, 0],
          [wallX, RW + 0.8, RH + 0.5],
          [wallX, -0.6, RH + 0.5],
        ])}
        fill="color-mix(in oklab, var(--line) 45%, transparent)"
        stroke="var(--line)"
      />
      <g transform={`matrix(0.866 -0.5 0 1 ${signX} ${signY})`}>
        <rect x={0} y={-16} width={86} height={22} rx={3} fill="var(--surface)" stroke="var(--line-strong)" />
        <text x={43} y={0} textAnchor="middle" className="fill-foreground font-mono text-[12px] font-semibold">
          Comms L-B1
        </text>
      </g>
      <Block at={[wallX, -0.6, -0.06]} size={[RD - wallX + 2.5, RW + 1.4, 0.06]} tint="var(--line)" strength={0.5} />
      <Block at={[hotTile[0], hotTile[1], 0]} size={[hotTile[2], hotTile[3], 0.06]} tint={hot} strength={0.3} />
      <Block at={[coldTile[0], coldTile[1], 0]} size={[coldTile[2], coldTile[3], 0.06]} tint={cold} strength={0.35} />
      {/* The rack, back to front: back posts, the vertical PDU, the plinth. */}
      <Post x={0} y={0} />
      <Post x={0} y={RW} />
      <Block at={[0.1, 0.2, zOf(0.5)]} size={[0.12, 0.16, 10.5 * RU]} tint="var(--signal)" strength={0.55} />
      {Array.from({ length: 8 }, (_, i) => {
        const [x, y] = iso([0.22, 0.28, zOf(1.2 + i * 1.2)]);
        return <rect key={i} x={x - 1.6} y={y - 2} width={3.2} height={4} fill="var(--surface)" />;
      })}
      <Block at={[0, 0, 0]} size={[RD, RW, 0.12]} tint="var(--line-strong)" strength={0.7} />

      {/* Air leaving (or, with the wrong fans, entering) the back of the switch. Drawn before the switch, which hides its start. */}
      {reversed ? (
        <FlowArrow from={[-1.9, wa, zs]} to={[back - 0.1, wa, zs]} colour={hot} />
      ) : (
        <FlowArrow from={[back - 0.1, wa, zs]} to={[-1.9, wa, zs]} colour={hot} />
      )}
      <Drop at={[-1.9, wa, zs]} />

      {/* The equipment, bottom up. */}
      <Gear u={U.ups} h={2} depth={RD - 0.3} tint="var(--signal)" strength={0.8} />
      {(() => {
        // The UPS's little status screen on its front face.
        const z = zOf(U.ups) + RU;
        const f = (y: number, dz: number) => iso([RD - 0.03, y, z + dz]) as XY;
        return <polygon points={pts(f(RW - 0.35, -0.16), f(RW - 0.95, -0.16), f(RW - 0.95, 0.16), f(RW - 0.35, 0.16))} fill="var(--surface)" stroke={upsTone} strokeWidth={1.4} />;
      })()}
      {blanks ? (
        <Gear u={U.gap} h={3} depth={0.06} tint="var(--muted)" strength={0.7} />
      ) : (
        // The open gap, outlined on the rack's front so you can see where the blanking panel belongs.
        <polygon
          points={plane([
            [RD, 0.1, zOf(U.gap) + 0.04],
            [RD, RW - 0.1, zOf(U.gap) + 0.04],
            [RD, RW - 0.1, zOf(U.gap + 3) - 0.04],
            [RD, 0.1, zOf(U.gap + 3) - 0.04],
          ])}
          fill="color-mix(in oklab, var(--background) 82%, var(--danger))"
          stroke="var(--danger)"
          strokeWidth={1.4}
          strokeDasharray="5 4"
        />
      )}

      <Gear u={U.sw} h={1} depth={swDepth} tint="var(--cyan)" />
      <Ports u={U.sw} n={12} colour="var(--ok)" />
      <Gear u={U.mgr} h={1} depth={0.3} tint="var(--line-strong)" strength={0.6} />
      {[0.3, RW / 2, RW - 0.3].map((w) => {
        // D-rings on the cable manager's front, which the patch cords pass through.
        const [a, b] = [iso([RD + 0.02, w, zOf(U.mgr) + 0.08]), iso([RD + 0.02, w, zOf(U.mgr) + RU - 0.08])];
        return <path key={w} d={`M ${a[0]} ${a[1]} C ${a[0] + 9} ${a[1] + 5} ${b[0] + 9} ${b[1] + 5} ${b[0]} ${b[1]}`} fill="none" stroke="var(--foreground)" strokeOpacity={0.55} strokeWidth={1.6} />;
      })}
      <Gear u={U.ppA} h={1} depth={0.35} tint="var(--blue)" strength={0.75} />
      <Ports u={U.ppA} n={12} colour="var(--surface)" />
      <Gear u={U.ppB} h={1} depth={0.35} tint="var(--blue)" strength={0.75} />
      <Ports u={U.ppB} n={12} colour="var(--surface)" />
      <Gear u={U.fibre} h={1} depth={1.1} tint="var(--magenta)" strength={0.8} />
      <Ports u={U.fibre} n={6} colour="var(--surface)" pair />
      <Gear u={U.spare} h={2} depth={0.06} tint="var(--muted)" strength={0.5} />

      {/* Patch cords from the switch up through the cable manager to the patch panels. */}
      {[1, 4, 7, 10].map((i, k) => {
        const w = RW - 0.4 - (i * (RW - 0.8)) / 11;
        const w2 = RW - 0.4 - ((i + 1) * (RW - 0.8)) / 11;
        const zTo = zOf(k % 2 ? U.ppB : U.ppA) + RU / 2;
        const [a, c1, c2, b] = [iso([RD, w, zs]), iso([RD + 0.45, w, zs + 0.1]), iso([RD + 0.45, w2, zTo - 0.1]), iso([RD, w2, zTo])];
        return <path key={i} d={`M ${a[0]} ${a[1]} C ${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${b[0]} ${b[1]}`} fill="none" stroke="var(--blue)" strokeOpacity={0.85} strokeWidth={1.4} />;
      })}

      <Post x={RD} y={0} ticks />
      <Post x={RD} y={RW} ticks />
      <polygon
        points={plane([
          [0, 0, RH],
          [RD, 0, RH],
          [RD, RW, RH],
          [0, RW, RH],
        ])}
        fill="none"
        stroke="var(--line-strong)"
        strokeWidth={2}
      />

      {!blanks ? (
        // Hot air loops round through the open gap from the switch's exhaust side to its intake side.
        <Loop
          colour={hot}
          via={
            reversed
              ? [
                  [RD + 0.75, RW * 0.72, zs - 0.15],
                  [RD + 0.75, RW * 0.72, zGap],
                  [0.35, RW * 0.72, zGap],
                  [0.35, RW * 0.72, zs - 0.2],
                ]
              : [
                  [0.5, RW * 0.72, zGap - 0.2],
                  [RD + 0.7, RW * 0.72, zGap],
                  [RD + 0.7, RW * 0.72, zs],
                  [RD + 0.12, RW * 0.72, zs],
                ]
          }
        />
      ) : null}
      {/* Air at the switch's front, in its own height: in from the cold aisle, or out into it with the wrong fans. */}
      {reversed ? (
        <FlowArrow from={[RD + 0.12, wa, zs]} to={[RD + 1.9, wa, zs]} colour={hot} />
      ) : (
        <FlowArrow from={[RD + 1.9, wa, zs]} to={[RD + 0.12, wa, zs]} colour={cold} />
      )}
      <Drop at={[RD + 1.9, wa, zs]} />

      {items.map((it, i) => {
        const [ax, ay] = anchors[i];
        const ly = ys[i];
        return (
          <g key={it.name}>
            {it.extra ? (
              <text x={colX} y={ly + 36} fill={it.extraTone} className="font-mono text-[14px] font-semibold">
                {it.extra}
              </text>
            ) : null}
            <polyline points={pts([ax + 4, ay], [colX - 8, ly], [colX - 3, ly])} fill="none" stroke="var(--line-strong)" strokeWidth={1} />
            <circle cx={ax + 2} cy={ay} r={2} fill="var(--line-strong)" />
            <text x={colX} y={ly - 2} className="fill-foreground text-[16px] font-medium">
              {it.name}
            </text>
            <text x={colX} y={ly + 17} fill={it.tone ?? "var(--foreground)"} fillOpacity={it.tone ? 1 : 0.85} className="font-mono text-[14px]">
              {it.detail}
            </text>
          </g>
        );
      })}

      <text x={hx - 6} y={hy + 20} textAnchor="end" className="fill-foreground text-[16px] font-medium">
        Hot aisle, behind
      </text>
      <text x={hx - 6} y={hy + 39} textAnchor="end" fill={hot} className="font-mono text-[14px] font-semibold">
        {hotC} °C
      </text>
      <text x={cx - 8} y={cy + 24} textAnchor="end" className="fill-foreground text-[16px] font-medium">
        Cold aisle, in front
      </text>
      <text x={cx - 8} y={cy + 43} textAnchor="end" className="fill-foreground/80 font-mono text-[14px]">
        room air 22 °C
      </text>
    </g>
  );
}
