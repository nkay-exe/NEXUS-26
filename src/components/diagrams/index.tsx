import type { ReactNode } from "react";
import { ADDRESS_VIEWBOX, AddressCubes } from "./address";
import { ARP_VIEWBOX, ArpScene } from "./arp";
import { HANDSHAKE_VIEWBOX, HandshakeScene } from "./handshake";
import { CLOSET_VIEWBOX, ClosetScene, LINK_VIEWBOX, LinkScene, POE_VIEWBOX, PoeScene } from "./physical";
import { ROUTING_VIEWBOX, RoutingScene } from "./routing";
import { TRACE_VIEWBOX, TraceNote, TraceScene } from "./trace";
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
  "subnet-plan": {
    title: "One /22 carved into subnets for a new building",
    description:
      "The block 10.30.8.0/22 drawn as a floor of four strips, one for each /24 inside it: 10.30.8, 10.30.9, 10.30.10 and 10.30.11. Students fill the first two strips as 10.30.8.0/23. On the third strip, staff take the first half as 10.30.10.0/25, cameras the next quarter as 10.30.10.128/26, and two router links take four addresses as /31s. The rest of the third strip and all of the fourth are left free for growth.",
    viewBox: "-250 -45 560 345",
    draw: () => {
      const L = 11; // one /24 along x
      const ROW = 1.85;
      const D = 1.6; // strip depth
      const H = 0.7;
      const u = (n: number) => (n / 256) * L; // addresses to world units
      const label = (x: number, y: number, z: number, name: string, sub: string, size = 19) => (
        <g transform={onGround([x, y, z])}>
          <text textAnchor="middle" y={-2} fontSize={size} className="fill-foreground font-semibold">
            {name}
          </text>
          <text textAnchor="middle" y={17} className="fill-foreground/85 font-mono text-[15px]">
            {sub}
          </text>
        </g>
      );
      const [lx, ly] = iso([u(196), 2 * ROW + D, 0.1]);
      const [fx, fy] = iso([L, 3 * ROW + D / 2, 0.1]);
      return (
        <>
          <Block at={[u(196), 2 * ROW, 0]} size={[L - u(196), D, 0.12]} tint="var(--ok)" strength={0.5} />
          <Block at={[0, 3 * ROW, 0]} size={[L, D, 0.12]} tint="var(--ok)" strength={0.5} />
          <Block at={[0, 0, 0.1]} size={[L, ROW + D, H]} tint="var(--blue)">
            {label(L / 2, (ROW + D) / 2, 0.1 + H, "Students", "10.30.8.0/23, 510 hosts")}
          </Block>
          <Block at={[0, 2 * ROW, 0.1]} size={[u(128) - 0.06, D, H]} tint="var(--accent)">
            {label(u(64), 2 * ROW + D / 2, 0.1 + H, "Staff", "/25, 126")}
          </Block>
          <Block at={[u(128), 2 * ROW, 0.1]} size={[u(64) - 0.06, D, H]} tint="var(--magenta)">
            {label(u(160), 2 * ROW + D / 2, 0.1 + H, "Cameras", "/26", 15)}
          </Block>
          <Block at={[u(192), 2 * ROW, 0.1]} size={[u(4), D, H]} tint="var(--signal)" />
          {[0, 1, 2, 3].map((r) => (
            <g key={`l${r}`} transform={onGround([-0.9, r * ROW + D / 2, 0.1])}>
              <text textAnchor="end" y={6} className="fill-muted font-mono text-[17px]">
                10.30.{8 + r}
              </text>
            </g>
          ))}
          <Tag x={lx + 6} y={ly + 52} name="2 router links" detail="/31 each" align="start" leader="up" />
          <Tag x={fx - 40} y={fy + 58} name="Free for growth" detail="10.30.10.196 to 10.30.11.255" align="start" leader="up" />
        </>
      );
    },
  },
  "arp-exchange": {
    title: "An ARP request and reply on the lab network",
    description:
      "A lab switch with four devices around it: your PC at 10.8.0.10, the gateway router at 10.8.0.1, a printer at 10.8.0.20 and a student PC at 10.8.0.77. Your PC's ARP request, \"Who has 10.8.0.1?\", is broadcast down every cable to every device, shown as amber dashed lines. Only the gateway answers, with a unicast reply \"10.8.0.1 is at 00:00:5e:00:53:01\", shown as one solid purple line back to your PC.",
    viewBox: ARP_VIEWBOX,
    draw: () => <ArpScene mode="exchange" />,
  },
  "routing-hops": {
    title: "A reply taking the wrong route back",
    description:
      "A campus network. The core router sits in the middle, linked to the science block router (students on 10.30.8.0/22 behind it), the old annex router at 10.1.1.254, the finance server LAN and the Internet provider. The link from the core router to the annex router is lit red: a reply for 10.30.8.50 matches the old static route 10.30.0.0/16, which points at the annex, so it never reaches the science block.",
    viewBox: ROUTING_VIEWBOX,
    draw: () => <RoutingScene to="annex" wrong caption="reply to 10.30.8.50" />,
  },
  "trace-path": {
    title: "Traceroute probes and a lost ICMP message",
    description:
      "Seven devices in a row from left to right: your laptop in the hostel, the hostel router, the provider's router, the campus firewall, the core router, the datacentre router and the portal server. A large probe with don't-fragment set has travelled as far as the core router, whose tunnel to the datacentre only carries 1,400 bytes. The tunnel from the core router to the datacentre router is drawn as a wide amber pipe labelled MTU 1,400. The core router's ICMP \"fragmentation needed\" message, shown as a red dashed line, heads back towards the laptop but is dropped at the campus firewall, marked with a red cross. The provider's router is faded because it never answers traceroute. The laptop never hears about the problem.",
    viewBox: TRACE_VIEWBOX,
    draw: () => (
      <>
        <TraceScene reached={4} outcome="frag-needed" lostAt={3} silent={[2]} />
        <TraceNote i={0} text="1,500 B, don't fragment" tone="var(--signal)" width={230} dx={30} dy={-118} />
        <TraceNote i={3} text="frag needed: dropped here" tone="var(--danger)" width={250} dx={20} dy={-118} />
      </>
    ),
  },
  "tcp-handshake": {
    title: "The TCP three-way handshake",
    description:
      "Two tall pillars, a staff office PC on the left using port 50322 and the booking server on the right on port 443, with time running downwards. Three arrows cross between them, each lower than the last: SYN from the PC with sequence number 1000, SYN-ACK from the server with sequence number 5000 and acknowledgement 1001, and ACK from the PC acknowledging 5001, after which the connection is open. A fourth, dashed arrow carries the booking request.",
    viewBox: HANDSHAKE_VIEWBOX,
    draw: () => <HandshakeScene />,
  },
  "fibre-link": {
    title: "The library uplink: two cabinets joined by single-mode fibre",
    description:
      "A cabinet in the library closet on the left and a cabinet in the comms room on the right, 238 metres of cable apart. A 10GBASE-LR transceiver sticks out of each cabinet's uplink port, and a yellow OS2 single-mode fibre cable runs from one to the other along a duct in the ground. The cable is drawn as its two strands, one for each direction, both lit green with light travelling along them, because the link is up.",
    viewBox: LINK_VIEWBOX,
    draw: () => (
      <LinkScene state="up" medium="OS2 single-mode fibre" length="238 m duct" portA="10GBASE-LR" portB="10GBASE-LR" caption="link up at 10 Gb/s" />
    ),
  },
  "poe-closet": {
    title: "One PoE switch powering an access point, a phone and a camera",
    description:
      "The library switch in the middle of the floor, labelled 802.3at with 30 watts per port and 312 of its 370 watt power budget in use. Powered cables run from three of its ports: to an access point (class 4, 30 watts set aside at the port) and a desk phone (class 2, 7 watts), both lit and powered, and a dashed amber cable to the entrance camera, a class 6 device that needs 51 watts but can only be given 30 watts by this switch, so it runs with its heater and motor switched off.",
    viewBox: POE_VIEWBOX,
    draw: () => <PoeScene />,
  },
  "wiring-closet": {
    title: "The library's wiring closet as Efua found it",
    description:
      "The basement closet, Comms L-B1: one open four-post rack with a hot aisle behind it and a cold aisle with a perforated floor tile in front, where the room air is 22 degrees. From the bottom up: a UPS at 80 percent load with about 4 minutes of battery, an open 3U gap outlined in red where hot air leaks, the PoE switch with port-side exhaust fans, a cable manager with patch cords, two 24-port patch panels, an LC fibre panel to the MDF and two blanking panels. A vertical PDU runs up the back. Red arrows show hot air from behind the rack being pulled into the back of the switch and blown out of its front into the cold aisle, so the switch's inlet reads 36 degrees.",
    viewBox: CLOSET_VIEWBOX,
    draw: () => <ClosetScene reversed blanks={false} inletC={36} hotC={36} upsLabel="80% load, 4 min" upsTone="var(--danger)" inletTone="var(--danger)" />,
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
