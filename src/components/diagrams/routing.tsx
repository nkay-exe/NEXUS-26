import { Device, Floor, iso, type Pt } from "./iso";

/**
 * The campus from the routing lesson: the core router in the middle, with the science block's router,
 * the old annex router, the finance server LAN and the Internet provider around it. `to` lights the
 * link the core router's chosen route uses; `wrong` marks it as the stale route that loses the reply.
 */

export type Hop = "science" | "annex" | "finance" | "isp";

export const ROUTING_VIEWBOX = "-270 -58 590 388";

const CORE: Pt = [5.6, 4.2];
const CORE_PORT: Pt = [CORE[0] + 0.65, CORE[1] + 0.65];
const PORTS: Record<Hop, Pt> = {
  science: [1.9, 9.3],
  annex: [1.9, 1.3],
  finance: [12.6, 7.6],
  isp: [11.0, 1.0],
};

function Link({ to, state }: { to: Hop; state: "idle" | "lit" | "wrong" }) {
  const [x1, y1] = iso(CORE_PORT);
  const [x2, y2] = iso(PORTS[to]);
  if (state === "idle") return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--line-strong)" strokeWidth={1.6} strokeDasharray="3 4" />;
  const c = state === "wrong" ? "var(--danger)" : "var(--accent-strong)";
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c} strokeOpacity={0.3} strokeWidth={9} strokeLinecap="round" />
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c} strokeWidth={2.2} strokeLinecap="round" />
    </g>
  );
}

export function RoutingScene({ to, wrong = false, caption }: { to: Hop | null; wrong?: boolean; caption?: string }) {
  return (
    <g>
      <Floor w={14} d={10.4} />
      {(Object.keys(PORTS) as Hop[]).map((h) => (
        <Link key={h} to={h} state={to === h ? (wrong ? "wrong" : "lit") : "idle"} />
      ))}
      <Device kind="router" at={[1.4, 0.7]} name="Annex router" detail="10.1.1.254" />
      <Device kind="router" at={[10.4, 0.4]} name="Internet provider" detail="203.0.113.1" />
      <Device kind="router" at={CORE} name="Core router" label="below" />
      <Device kind="server" at={[12, 7.0]} name="Finance server" detail="10.20.5.10" label="below" />
      <Device kind="router" at={[1.4, 8.7]} name="Science block" detail="students 10.30.8.0/22" label="below" />
      {caption ? (
        <g>
          <rect x={-262} y={-48} width={226} height={30} rx={8} fill="var(--surface)" stroke={wrong ? "var(--danger)" : "var(--accent-strong)"} />
          <text x={-149} y={-28} textAnchor="middle" fill={wrong ? "var(--danger)" : "var(--accent-strong)"} className="font-mono text-[14px] font-semibold">
            {caption}
          </text>
        </g>
      ) : null}
    </g>
  );
}
