import type { ReactNode } from "react";

/**
 * A tiny isometric drawing kit for lesson diagrams. World units: x runs to the lower right, y to the
 * lower left, z straight up. Everything is plain SVG coloured from the site's CSS variables.
 */

export const UNIT = 26; // screen pixels per world unit along the ground
const C = Math.cos(Math.PI / 6) * UNIT;
const S = Math.sin(Math.PI / 6) * UNIT;

export type Pt = [number, number, number?];

export function iso([x, y, z = 0]: Pt): [number, number] {
  return [(x - y) * C, (x + y) * S - z * UNIT];
}

const pts = (list: Pt[]) => list.map((p) => iso(p).map((n) => n.toFixed(1)).join(",")).join(" ");

/** SVG transform that lays text flat on the ground plane (or a plane at height z) along the x axis. */
export function onGround([x, y, z = 0]: Pt, along: "x" | "y" = "x") {
  const [tx, ty] = iso([x, y, z]);
  return along === "x" ? `matrix(0.866 0.5 -0.866 0.5 ${tx} ${ty})` : `matrix(0.866 -0.5 0.866 0.5 ${tx} ${ty})`;
}

/** A solid block with lit top, mid right face and dark front face. */
export function Block({
  at,
  size,
  tint = "var(--accent)",
  strength = 1,
  children,
}: {
  at: Pt;
  size: [number, number, number];
  tint?: string;
  strength?: number;
  children?: ReactNode;
}) {
  const [x, y, z = 0] = at;
  const [w, d, h] = size;
  const top: Pt[] = [
    [x, y, z + h],
    [x + w, y, z + h],
    [x + w, y + d, z + h],
    [x, y + d, z + h],
  ];
  const front: Pt[] = [
    [x, y + d, z],
    [x + w, y + d, z],
    [x + w, y + d, z + h],
    [x, y + d, z + h],
  ];
  const right: Pt[] = [
    [x + w, y, z],
    [x + w, y + d, z],
    [x + w, y + d, z + h],
    [x + w, y, z + h],
  ];
  const mix = (pct: number) => `color-mix(in oklab, ${tint} ${Math.round(pct * strength)}%, var(--surface))`;
  return (
    <g strokeLinejoin="round">
      <polygon points={pts(front)} fill={mix(30)} stroke={mix(70)} strokeWidth={0.8} />
      <polygon points={pts(right)} fill={mix(45)} stroke={mix(80)} strokeWidth={0.8} />
      <polygon points={pts(top)} fill={mix(65)} stroke={`color-mix(in oklab, ${tint} 90%, white)`} strokeWidth={0.9} />
      {children}
    </g>
  );
}

/** A glowing cable along the ground between two points. */
export function Cable({ from, to, lit = false }: { from: Pt; to: Pt; lit?: boolean }) {
  const [x1, y1] = iso(from);
  const [x2, y2] = iso(to);
  return (
    <g>
      {lit ? <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--accent)" strokeOpacity={0.25} strokeWidth={7} strokeLinecap="round" /> : null}
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={lit ? "var(--accent-strong)" : "var(--line-strong)"}
        strokeWidth={lit ? 1.8 : 1.4}
        strokeLinecap="round"
        strokeDasharray={lit ? undefined : "3 4"}
      />
    </g>
  );
}

/** A floor plate with a faint grid. */
export function Floor({ w, d }: { w: number; d: number }) {
  const lines: ReactNode[] = [];
  for (let i = 0; i <= w; i += 1) {
    const [a, b] = [iso([i, 0]), iso([i, d])];
    lines.push(<line key={`x${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />);
  }
  for (let j = 0; j <= d; j += 1) {
    const [a, b] = [iso([0, j]), iso([w, j])];
    lines.push(<line key={`y${j}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />);
  }
  return (
    <g>
      <polygon
        points={pts([
          [0, 0],
          [w, 0],
          [w, d],
          [0, d],
        ])}
        fill="color-mix(in oklab, var(--accent) 6%, transparent)"
      />
      <g stroke="var(--line)" strokeWidth={0.6}>
        {lines}
      </g>
    </g>
  );
}

type DeviceKind = "laptop" | "switch" | "router" | "server" | "firewall" | "printer";

/** A network device: a block of the right shape, plus a name tag floating above it. */
export function Device({
  kind,
  at,
  name,
  detail,
  label = "above",
}: {
  kind: DeviceKind;
  at: Pt;
  name: string;
  detail?: string;
  /** Put the name tag under the device, so cables arriving from above don't cross it. */
  label?: "above" | "below";
}) {
  const shape: Record<DeviceKind, { size: [number, number, number]; tint: string }> = {
    laptop: { size: [1.6, 1.1, 0.18], tint: "var(--blue)" },
    switch: { size: [2, 1.1, 0.45], tint: "var(--cyan)" },
    router: { size: [1.3, 1.3, 0.6], tint: "var(--accent)" },
    server: { size: [1.2, 1.2, 2.2], tint: "var(--magenta)" },
    firewall: { size: [1.6, 0.6, 1.2], tint: "var(--signal)" },
    printer: { size: [1.5, 1.2, 0.8], tint: "var(--magenta)" },
  };
  const { size, tint } = shape[kind];
  const [x, y, z = 0] = at;
  const [lx, ly] = iso([x + size[0] / 2, y + size[1] / 2, z + size[2]]);
  return (
    <g>
      <Block at={[x, y, z]} size={size} tint={tint} />
      {kind === "laptop" ? (
        // The screen: a thin upright panel at the back edge.
        <Block at={[x, y - 0.05, z + size[2]]} size={[size[0], 0.08, 1]} tint={tint} strength={0.8} />
      ) : null}
      {kind === "server"
        ? [0.5, 1.1, 1.7].map((h) => {
            const [a, b] = [iso([x + 0.25, y + size[1], z + h]), iso([x + 0.95, y + size[1], z + h])];
            return <line key={h} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={tint} strokeWidth={1.4} />;
          })
        : null}
      {label === "above" ? (
        <Tag x={lx} y={ly - (kind === "laptop" ? 50 : kind === "router" ? 24 : 16)} name={name} detail={detail} />
      ) : (
        (() => {
          const [bx, by] = iso([x + size[0], y + size[1], z]);
          return (
            <g>
              <text x={bx} y={by + 20} textAnchor="middle" className="fill-foreground text-[16px] font-medium">
                {name}
              </text>
              {detail ? (
                <text x={bx} y={by + 38} textAnchor="middle" className="fill-muted font-mono text-[14px]">
                  {detail}
                </text>
              ) : null}
            </g>
          );
        })()
      )}
    </g>
  );
}

/** A label with a short leader line, like the callouts in an engineering drawing. */
export function Tag({
  x,
  y,
  name,
  detail,
  align = "middle",
  leader = "down",
}: {
  x: number;
  y: number;
  name: string;
  detail?: string;
  align?: "start" | "middle" | "end";
  /** Which way the short leader line points from the label towards the thing it names. */
  leader?: "down" | "up";
}) {
  const top = y - (detail ? 18 : 0) - 16;
  return (
    <g>
      {leader === "down" ? (
        <line x1={x} y1={y + 4} x2={x} y2={y + 12} stroke="var(--line-strong)" strokeWidth={1} />
      ) : (
        <line x1={x} y1={top - 8} x2={x} y2={top} stroke="var(--line-strong)" strokeWidth={1} />
      )}
      <text x={x} y={y - (detail ? 18 : 0)} textAnchor={align} className="fill-foreground text-[16px] font-medium">
        {name}
      </text>
      {detail ? (
        <text x={x} y={y} textAnchor={align} className="fill-muted font-mono text-[14px]">
          {detail}
        </text>
      ) : null}
    </g>
  );
}

/** A segmented slab, e.g. an Ethernet frame or a 32-bit address, with each field's name written on its top face. */
export function Slab({
  at,
  depth = 1.3,
  height = 0.35,
  fields,
}: {
  at: Pt;
  depth?: number;
  height?: number;
  fields: { label: string; sub?: string; width: number; tint: string; dim?: boolean }[];
}) {
  const [x0, y, z = 0] = at;
  const starts = fields.map((_, i) => x0 + fields.slice(0, i).reduce((n, f) => n + f.width, 0));
  return (
    <g>
      {fields.map((f, i) => {
        const fx = starts[i];
        return (
          <g key={f.label} opacity={f.dim ? 0.55 : 1}>
            <Block at={[fx, y, z]} size={[f.width, depth, height]} tint={f.tint} />
            <g transform={onGround([fx + f.width / 2, y + depth / 2, z + height])}>
              <text textAnchor="middle" y={f.sub ? -3 : 5} className="fill-foreground text-[15px] font-semibold">
                {f.label}
              </text>
              {f.sub ? (
                <text textAnchor="middle" y={13} className="fill-foreground/80 font-mono text-[13px]">
                  {f.sub}
                </text>
              ) : null}
            </g>
          </g>
        );
      })}
    </g>
  );
}
