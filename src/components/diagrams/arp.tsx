import type { ReactNode } from "react";
import { Device, Floor, iso, type Pt } from "./iso";

/**
 * The lab network from the ARP lesson, as one isometric scene that can show different moments: the
 * normal request and reply, a frame going to the gateway or the printer, the forged reply, the frame
 * detouring through the student PC, and the forged reply dropped by dynamic ARP inspection. The
 * lesson's large diagram shows "exchange"; the simulator redraws it after every action.
 */

export type ArpSceneMode = "idle" | "exchange" | "to-gateway" | "local" | "lie" | "intercepted" | "blocked";

export const ARP_VIEWBOX = "-222 -62 532 380";

const SW: Pt = [5.2, 4.2];
const SW_PORT: Pt = [SW[0] + 1, SW[1] + 0.55];
const PORTS = {
  me: [1.1, 8.1] as Pt,
  gateway: [11, 1.0] as Pt,
  printer: [12.3, 6.2] as Pt,
  rogue: [1.8, 0.9] as Pt,
};
type End = keyof typeof PORTS;

type Tone = "broadcast" | "unicast" | "bad";
const STROKE: Record<Tone, string> = { broadcast: "var(--signal)", unicast: "var(--accent-strong)", bad: "var(--danger)" };

function Wire({ from, to, tone, lift = 0 }: { from: Pt; to: Pt; tone: Tone; lift?: number }) {
  const [x1, y1] = iso(from);
  const [x2, y2] = iso(to);
  const stroke = STROKE[tone];
  return (
    <g transform={`translate(0 ${-lift})`}>
      {tone === "broadcast" ? (
        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={stroke} strokeWidth={2} strokeDasharray="5 5" strokeLinecap="round" />
      ) : (
        <>
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={stroke} strokeOpacity={0.3} strokeWidth={8} strokeLinecap="round" />
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={stroke} strokeWidth={2} strokeLinecap="round" />
        </>
      )}
    </g>
  );
}

/** A path through the switch: from one device's port to another's. */
const via = (a: End, b: End, tone: Tone, lift = 0) => (
  <>
    <Wire from={PORTS[a]} to={SW_PORT} tone={tone} lift={lift} />
    <Wire from={SW_PORT} to={PORTS[b]} tone={tone} lift={lift} />
  </>
);

function Bubble({ at, text, tone, width, dx = 0, dy = 0 }: { at: Pt; text: string; tone: Tone; width: number; dx?: number; dy?: number }) {
  const [x, y] = iso(at);
  const cx = x + dx;
  const cy = y + dy;
  return (
    <g>
      <rect x={cx - width / 2} y={cy - 15} width={width} height={30} rx={8} fill="var(--surface)" stroke={STROKE[tone]} />
      <text x={cx} y={cy + 5} textAnchor="middle" fill={STROKE[tone]} className="font-mono text-[14px] font-semibold">
        {text}
      </text>
    </g>
  );
}

function Blocked() {
  const [x, y] = iso(SW_PORT);
  return (
    <g stroke="var(--danger)" strokeWidth={4} strokeLinecap="round">
      <circle cx={x - 40} cy={y - 34} r={14} fill="var(--surface)" strokeWidth={2} />
      <line x1={x - 46} y1={y - 40} x2={x - 34} y2={y - 28} strokeWidth={2.5} />
      <line x1={x - 34} y1={y - 40} x2={x - 46} y2={y - 28} strokeWidth={2.5} />
    </g>
  );
}

const OVERLAY: Record<ArpSceneMode, () => ReactNode> = {
  idle: () => null,
  exchange: () => (
    <>
      {(["gateway", "printer", "rogue"] as End[]).map((e) => (
        <Wire key={e} from={SW_PORT} to={PORTS[e]} tone="broadcast" />
      ))}
      <Wire from={PORTS.me} to={SW_PORT} tone="broadcast" />
      {via("gateway", "me", "unicast", 7)}
      <Bubble at={PORTS.me} text="Who has 10.8.0.1?" tone="broadcast" width={180} dx={70} dy={40} />
      <Bubble at={PORTS.gateway} text="10.8.0.1 is at 00:00:5e:00:53:01" tone="unicast" width={280} dx={-120} dy={-80} />
    </>
  ),
  "to-gateway": () => (
    <>
      {via("me", "gateway", "unicast")}
      <Bubble at={PORTS.me} text="to 00:00:5e:00:53:01" tone="unicast" width={200} dx={70} dy={40} />
    </>
  ),
  local: () => (
    <>
      {via("me", "printer", "unicast")}
      <Bubble at={PORTS.me} text="to 00:00:5e:00:53:14" tone="unicast" width={200} dx={70} dy={40} />
    </>
  ),
  lie: () => (
    <>
      {via("rogue", "me", "bad")}
      <Bubble at={PORTS.gateway} text="10.8.0.1 is at 00:00:5e:00:53:66" tone="bad" width={280} dx={-120} dy={-80} />
    </>
  ),
  intercepted: () => (
    <>
      {via("me", "rogue", "bad")}
      {via("rogue", "gateway", "bad", 7)}
      <Bubble at={PORTS.me} text="to 00:00:5e:00:53:66" tone="bad" width={200} dx={70} dy={40} />
      <Bubble at={PORTS.gateway} text=".77 reads it, then passes it on" tone="bad" width={290} dx={-120} dy={-80} />
    </>
  ),
  blocked: () => (
    <>
      <Wire from={PORTS.rogue} to={SW_PORT} tone="bad" />
      <Blocked />
      <Bubble at={PORTS.gateway} text="Dropped: DAI says no" tone="bad" width={210} dx={-120} dy={-80} />
    </>
  ),
};

export function ArpScene({ mode }: { mode: ArpSceneMode }) {
  return (
    <g>
      <Floor w={13.4} d={9.4} />
      {OVERLAY[mode]()}
      <Device kind="laptop" at={[1.0, 0.4]} name="Student PC" detail="10.8.0.77" />
      <Device kind="router" at={[10.4, 0.4]} name="Gateway" detail="10.8.0.1" label="below" />
      <Device kind="switch" at={SW} name="Lab switch" label="below" />
      <Device kind="printer" at={[11.6, 5.6]} name="Printer" detail="10.8.0.20" label="below" />
      <Device kind="laptop" at={[0.3, 7.6]} name="Your PC" detail="10.8.0.10" />
    </g>
  );
}
