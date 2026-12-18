import type { ReactNode } from "react";
import { Block, Cable, Device, Floor, Slab, Tag, iso, onGround } from "./iso";

/**
 * Large isometric diagrams for the lesson page's right-hand column, chosen by the `diagram:` line in a
 * lesson's ```lesson block. Each one is a teaching illustration with a text description for screen
 * readers; values shown are the real field sizes from the standards each lesson cites.
 */

type Diagram = { title: string; description: string; viewBox: string; draw: () => ReactNode };

const DIAGRAMS: Record<string, Diagram> = {
  "ethernet-frame": {
    title: "An Ethernet frame crossing a small network",
    description:
      "A laptop, an access switch, a router and a server on one floor. Above the cable from the laptop to the switch floats an Ethernet frame, drawn as a slab cut into fields: destination MAC 6 bytes, source MAC 6 bytes, EtherType 2 bytes, payload 46 to 1,500 bytes and FCS 4 bytes, with the preamble shown faintly in front because it is sent on the wire but is not part of the frame.",
    viewBox: "-250 -150 500 400",
    draw: () => (
      <>
        <Floor w={11} d={9} />
        <Cable from={[1.8, 7.5]} to={[5, 4.6]} lit />
        <Cable from={[2.2, 2.2]} to={[5, 4.6]} />
        <Cable from={[6, 4.6]} to={[8.6, 2.6]} lit />
        <Cable from={[9.2, 2.6]} to={[9.4, 6.8]} />
        <Device kind="laptop" at={[0.6, 1.4]} name="Laptop B" detail="00:00:5e:00:53:2b" />
        <Device kind="switch" at={[4.4, 4.2]} name="Access switch" detail="reads MAC addresses only" />
        <Device kind="router" at={[8.3, 2]} name="Router" detail="the edge of this network" />
        <Device kind="server" at={[8.8, 6.4]} name="Print server" />
        <Device kind="laptop" at={[1, 7]} name="Laptop A" detail="00:00:5e:00:53:2a" />
        <g>
          <Slab
            at={[0.2, 4.4, 2.2]}
            depth={1.25}
            fields={[
              { label: "Preamble", sub: "8 B, on the wire", width: 1.6, tint: "var(--muted)", dim: true },
              { label: "Dest MAC", sub: "6 B", width: 1.7, tint: "var(--cyan)" },
              { label: "Src MAC", sub: "6 B", width: 1.7, tint: "var(--blue)" },
              { label: "Type", sub: "2 B", width: 1, tint: "var(--signal)" },
              { label: "Payload", sub: "46–1,500 B", width: 3, tint: "var(--accent)" },
              { label: "FCS", sub: "4 B", width: 1, tint: "var(--magenta)" },
            ]}
          />
          <g transform={onGround([5.3, 5.95, 2.2])}>
            <text textAnchor="middle" className="fill-accent-strong text-[12px] font-semibold tracking-wide">
              Ethernet frame, 64 to 1,518 bytes
            </text>
          </g>
        </g>
      </>
    ),
  },

  "layer-stack": {
    title: "Data travelling down the TCP/IP layers",
    description:
      "Four stacked plates, one per TCP/IP layer: application at the top, then transport, internet and link. A block of 1,000 bytes of data sits on the application plate; each lower plate shows the header that layer adds, TCP 20 bytes, IP 20 bytes, Ethernet 14 bytes plus a 4-byte FCS, and the size of the result: 1,020-byte segment, 1,040-byte packet, 1,058-byte frame.",
    viewBox: "-230 -250 460 470",
    draw: () => {
      const layers = [
        { name: "Application", unit: "data, 1,000 B", adds: "HTTP request", tint: "var(--blue)" },
        { name: "Transport", unit: "segment, 1,020 B", adds: "+ TCP header, 20 B", tint: "var(--ok)" },
        { name: "Internet", unit: "packet, 1,040 B", adds: "+ IP header, 20 B", tint: "var(--signal)" },
        { name: "Link", unit: "frame, 1,058 B", adds: "+ Ethernet 14 B and FCS 4 B", tint: "var(--cyan)" },
      ];
      return (
        <>
          {[...layers].reverse().map((l, ri) => {
            const i = layers.length - 1 - ri; // 0 = top
            const z = (layers.length - 1 - i) * 2.1;
            const [lx, ly] = iso([7.2, 0, z + 0.3]);
            // The parcel on each plate grows as headers are added.
            const len = 2 + i * 0.55;
            return (
              <g key={l.name}>
                <Block at={[0, 0, z]} size={[7, 5, 0.3]} tint={l.tint} strength={0.55} />
                <Block at={[2.5 - i * 0.28, 1.6, z + 0.3]} size={[len, 1.6, 0.7]} tint={l.tint} />
                <g transform={onGround([0.3, 4.4, z + 0.3])}>
                  <text className="fill-foreground text-[13px] font-semibold">{l.name}</text>
                </g>
                <Tag x={lx + 6} y={ly - 2} name={l.unit} detail={l.adds} align="start" />
              </g>
            );
          })}
          {(() => {
            const [x1, y1] = iso([-0.6, 2.5, 6.6]);
            const [, y2] = iso([-0.6, 2.5, 0.6]);
            return (
              <g stroke="var(--accent-strong)" strokeWidth={1.6} fill="none" strokeLinecap="round">
                <line x1={x1} y1={y1} x2={x1} y2={y2} strokeDasharray="2 5" />
                <path d={`M${x1 - 5} ${y2 - 7} L${x1} ${y2} L${x1 + 5} ${y2 - 7}`} />
                <text x={x1 - 10} y={(y1 + y2) / 2} textAnchor="end" stroke="none" className="fill-muted text-[11px]">
                  sending
                </text>
              </g>
            );
          })()}
        </>
      );
    },
  },
};

export function LessonDiagram({ id }: { id?: string }) {
  const d = id ? DIAGRAMS[id] : undefined;
  if (!d) return null;
  return (
    <figure className="lesson-diagram">
      <svg viewBox={d.viewBox} role="img" aria-labelledby={`dia-${id}-t dia-${id}-d`} className="block h-auto w-full overflow-visible">
        <title id={`dia-${id}-t`}>{d.title}</title>
        <desc id={`dia-${id}-d`}>{d.description}</desc>
        {d.draw()}
      </svg>
    </figure>
  );
}

export const DIAGRAM_IDS = Object.keys(DIAGRAMS);
