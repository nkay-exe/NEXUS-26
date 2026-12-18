import type { ReactNode } from "react";
import { ADDRESS_VIEWBOX, AddressCubes } from "./address";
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
      "Two laptops, an access switch and a router on one floor, joined by cables. Floating above them is an Ethernet frame, drawn as a slab cut into its fields: destination MAC 6 bytes, source MAC 6 bytes, EtherType 2 bytes, payload 46 to 1,500 bytes and FCS 4 bytes. The fields are not drawn to scale.",
    viewBox: "-206 -70 539 334",
    draw: () => (
      <>
        <Floor w={12} d={7.6} />
        <Cable from={[1.4, 6.6]} to={[5, 6.6]} lit />
        <Cable from={[6.9, 6.6]} to={[9.2, 6.6]} />
        <Cable from={[11.3, 0.6]} to={[6.6, 6.1]} lit />
        <Device kind="laptop" at={[0.2, 6.1]} name="Laptop A" detail="00:00:5e:00:53:2a" />
        <Device kind="switch" at={[5, 6.1]} name="Switch" />
        {(() => {
          // Under the switch rather than above it, so it never runs into Laptop A's label on phones.
          const [x, y] = iso([6, 7.2]);
          return (
            <text x={x} y={y + 22} textAnchor="middle" className="fill-muted font-mono text-[14px]">
              reads MACs only
            </text>
          );
        })()}
        <Device kind="router" at={[9.3, 6]} name="Router" />
        <Device kind="laptop" at={[10.6, -0.4]} name="Laptop B" detail="00:00:5e:00:53:2b" />
        <Slab
          at={[0, 2.2, 2.1]}
          depth={1.7}
          height={0.5}
          fields={[
            { label: "Dst MAC", sub: "6 B", width: 2.7, tint: "var(--cyan)" },
            { label: "Src MAC", sub: "6 B", width: 2.7, tint: "var(--blue)" },
            { label: "Type", sub: "2 B", width: 1.5, tint: "var(--signal)" },
            { label: "Payload", sub: "46–1,500 B", width: 3.6, tint: "var(--accent)" },
            { label: "FCS", sub: "4 B", width: 1.5, tint: "var(--magenta)" },
          ]}
        />
        <g transform={onGround([4.2, 0.9, 2.1])}>
          <text textAnchor="middle" className="fill-accent-strong text-[17px] font-semibold">
            Ethernet frame, 64 to 1,518 bytes
          </text>
        </g>
      </>
    ),
  },

  "layer-stack": {
    title: "Data travelling down the TCP/IP layers",
    description:
      "Four stacked plates, one per TCP/IP layer: application at the top, then transport, internet and link. A block of 1,000 bytes of data sits on the application plate; each lower plate shows the header that layer adds, TCP 20 bytes, IP 20 bytes, Ethernet 14 bytes plus a 4-byte FCS, and the size of the result: 1,020-byte segment, 1,040-byte packet, 1,058-byte frame.",
    viewBox: "-160 -225 540 363",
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
            const z = (layers.length - 1 - i) * 2.7;
            const [lx, ly] = iso([6.2, 0, z + 0.3]);
            // The parcel on each plate grows as headers are added.
            const len = 2 + i * 0.55;
            return (
              <g key={l.name}>
                <Block at={[0, 0, z]} size={[6, 4, 0.25]} tint={l.tint} strength={0.55} />
                <Block at={[3 - len / 2, 0.9, z + 0.25]} size={[len, 1.4, 0.6]} tint={l.tint} />
                <g transform={onGround([0.3, 3.5, z + 0.25])}>
                  <text className="fill-foreground text-[17px] font-semibold">{l.name}</text>
                </g>
                <Tag x={lx + 6} y={ly - 2} name={l.unit} detail={l.adds} align="start" />
              </g>
            );
          })}
          {(() => {
            const [x1, y1] = iso([-1.2, 3, 8.6]);
            const [, y2] = iso([-1.2, 3, 0.8]);
            return (
              <g stroke="var(--accent-strong)" strokeWidth={1.6} fill="none" strokeLinecap="round">
                <line x1={x1} y1={y1} x2={x1} y2={y2} strokeDasharray="2 5" />
                <path d={`M${x1 - 5} ${y2 - 7} L${x1} ${y2} L${x1 + 5} ${y2 - 7}`} />
                <text x={x1 - 10} y={(y1 + y2) / 2} textAnchor="end" stroke="none" className="fill-muted text-[15px]">
                  sending
                </text>
              </g>
            );
          })()}
        </>
      );
    },
  },
  "ipv4-address": {
    title: "An IPv4 address split into network and host bits",
    description:
      "The address 192.168.10.77 drawn as 32 small blocks, one per bit, in four rows of eight, one row per octet. The first 26 bits, shaded purple, are the network part: 192.168.10.64. The last 6 bits, shaded cyan, sit lower than the rest, down on the floor of their row, are the host part, which is different for every device on the subnet. The /26 mask, 255.255.255.192, is what draws the line between them.",
    viewBox: ADDRESS_VIEWBOX,
    draw: () => <AddressCubes value={0xc0a80a4d} prefix={26} />,
  },
};

export function LessonDiagram({ id, className }: { id?: string; className?: string }) {
  const d = id ? DIAGRAMS[id] : undefined;
  if (!d) return null;
  return (
    <figure className={`lesson-diagram ${className ?? ""}`}>
      <svg viewBox={d.viewBox} role="img" aria-labelledby={`dia-${id}-t dia-${id}-d`} className="block size-full">
        <title id={`dia-${id}-t`}>{d.title}</title>
        <desc id={`dia-${id}-d`}>{d.description}</desc>
        {d.draw()}
      </svg>
    </figure>
  );
}

export const DIAGRAM_IDS = Object.keys(DIAGRAMS);
