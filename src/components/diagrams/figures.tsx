import type { ReactNode } from "react";

/**
 * Flat, drawn figures that sit inside a lesson's text, chosen by a ```figure block. Unlike the large
 * isometric diagrams, each one explains a single idea at the point in the story where it's needed:
 * light in a fibre core, a crossed fibre pair, the PoE handshake, a cable-test echo, and so on. Every
 * figure has a text description for screen readers and a caption that says what to notice.
 */

type Figure = { title: string; description: string; caption: string; viewBox: string; draw: () => ReactNode };

const T = { name: "fill-foreground text-[17px] font-medium", detail: "fill-muted font-mono text-[14px]", small: "fill-muted text-[14px]" };
const OK = "var(--ok)";
const BAD = "var(--danger)";
const HOT = "var(--danger)";
const COLD = "var(--cyan)";

function Head({ x, y, colour, size = 9, angle }: { x: number; y: number; colour: string; size?: number; angle: number }) {
  const r = (angle * Math.PI) / 180;
  const p = (dx: number, dy: number) => `${(x + dx * Math.cos(r) - dy * Math.sin(r)).toFixed(1)},${(y + dx * Math.sin(r) + dy * Math.cos(r)).toFixed(1)}`;
  return <polygon points={`${p(0, 0)} ${p(-size, -size * 0.55)} ${p(-size, size * 0.55)}`} fill={colour} />;
}

/** A straight arrow from (x1, y1) to (x2, y2). */
function Arrow({ x1, y1, x2, y2, colour, width = 2.5, dashed }: { x1: number; y1: number; x2: number; y2: number; colour: string; width?: number; dashed?: boolean }) {
  const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  const len = Math.hypot(x2 - x1, y2 - y1);
  const k = (len - 8) / len;
  return (
    <g>
      <line x1={x1} y1={y1} x2={x1 + (x2 - x1) * k} y2={y1 + (y2 - y1) * k} stroke={colour} strokeWidth={width} strokeLinecap="round" strokeDasharray={dashed ? "6 5" : undefined} />
      <Head x={x2} y={y2} colour={colour} angle={angle} />
    </g>
  );
}

function Cross({ x, y, colour = BAD, r = 6 }: { x: number; y: number; colour?: string; r?: number }) {
  return (
    <g stroke={colour} strokeWidth={2.5} strokeLinecap="round">
      <line x1={x - r} y1={y - r} x2={x + r} y2={y + r} />
      <line x1={x + r} y1={y - r} x2={x - r} y2={y + r} />
    </g>
  );
}

/* ---------- Cables and transceivers ---------- */

function zigzag(x0: number, x1: number, top: number, bottom: number, period: number, phase = 0) {
  const pts: string[] = [];
  const half = period / 2;
  let x = x0 - phase * half;
  let up = true;
  while (x < x1 + half) {
    pts.push(`${Math.max(x0, Math.min(x1, x)).toFixed(1)},${(up ? top : bottom).toFixed(1)}`);
    x += half;
    up = !up;
  }
  return pts.join(" ");
}

function FibreRow({ y, name, detail, core, colour, rays }: { y: number; name: string; detail: string; core: number; colour: string; rays: ReactNode }) {
  // Drawn to scale: 0.8 px per micrometre, so the 125 µm cladding is 100 px tall.
  const clad = 100;
  const mid = y + 30 + clad / 2;
  const coreH = core * 0.8;
  return (
    <g>
      <text x={0} y={y} className={T.name}>
        {name}
      </text>
      <text x={0} y={y + 19} className={T.detail}>
        {detail}
      </text>
      <rect x={0} y={mid - clad / 2} width={392} height={clad} rx={4} fill="color-mix(in oklab, var(--line-strong) 35%, var(--surface))" />
      <rect x={0} y={mid - coreH / 2} width={392} height={coreH} fill={`color-mix(in oklab, ${colour} 28%, var(--surface))`} />
      <g clipPath={`url(#core-${core})`}>{rays}</g>
      <defs>
        <clipPath id={`core-${core}`}>
          <rect x={0} y={mid - coreH / 2 - 1} width={392} height={coreH + 2} />
        </clipPath>
      </defs>
      {/* Dimension marks on the right: the core, then the cladding round it. */}
      <g stroke="var(--line-strong)" strokeWidth={1}>
        <line x1={402} y1={mid - coreH / 2} x2={402} y2={mid + coreH / 2} />
        <line x1={398} y1={mid - coreH / 2} x2={406} y2={mid - coreH / 2} />
        <line x1={398} y1={mid + coreH / 2} x2={406} y2={mid + coreH / 2} />
        <line x1={402} y1={mid - clad / 2} x2={402} y2={mid - coreH / 2 - 4} strokeDasharray="2 3" />
        <line x1={398} y1={mid - clad / 2} x2={406} y2={mid - clad / 2} />
      </g>
      <text x={414} y={mid + 5} fill={colour} className="font-mono text-[14px] font-semibold">
        core {core} µm
      </text>
      <text x={414} y={mid - clad / 2 + 5} className={T.detail}>
        cladding 125 µm
      </text>
      <text x={0} y={mid + clad / 2 + 22} className={T.small}>
        {core > 20 ? "Each path takes a different time, so pulses smear out over distance." : "The core is so narrow that light can only take one path."}
      </text>
    </g>
  );
}

const fibreCores: Figure = {
  title: "Multimode and single-mode fibre, drawn to scale",
  description:
    "Two lengths of fibre drawn to the same scale, each with 125 micrometre cladding. The multimode fibre has a 50 micrometre core with several light paths bouncing at different angles, so pulses spread out over distance. The single-mode fibre has a 9 micrometre core with a single straight light path.",
  caption: "Same glass, same outside diameter. The size of the core decides how many paths the light can take, and so how far a pulse stays sharp.",
  viewBox: "-8 -22 560 376",
  draw: () => (
    <>
      <FibreRow
        y={0}
        name="Multimode (OM3, OM4)"
        detail="aqua jacket, 850 nm, up to 300 to 400 m at 10G"
        core={50}
        colour={COLD}
        rays={
          <g fill="none" stroke={COLD} strokeWidth={1.8} strokeLinejoin="round">
            <line x1={0} y1={80} x2={392} y2={80} />
            <polyline points={zigzag(0, 392, 60, 100, 120)} strokeOpacity={0.85} />
            <polyline points={zigzag(0, 392, 60, 100, 64, 1)} strokeOpacity={0.6} />
          </g>
        }
      />
      <FibreRow
        y={196}
        name="Single-mode (OS2)"
        detail="yellow jacket, 1310 nm, up to 10 km at 10G"
        core={9}
        colour="var(--signal)"
        rays={<line x1={0} y1={276} x2={392} y2={276} stroke="var(--signal)" strokeWidth={2.4} />}
      />
    </>
  ),
};

function End({ x, y, name, flip }: { x: number; y: number; name: string; flip?: boolean }) {
  // A switch port with its two fibres: Tx on top, Rx underneath.
  const w = 96;
  return (
    <g>
      <rect x={x} y={y} width={w} height={74} rx={6} fill="color-mix(in oklab, var(--cyan) 14%, var(--surface))" stroke="var(--line-strong)" />
      <text x={x + w / 2} y={y - 10} textAnchor="middle" className="fill-foreground text-[15px] font-medium">
        {name}
      </text>
      {[
        ["Tx", 22],
        ["Rx", 52],
      ].map(([t, dy]) => (
        <g key={t}>
          <rect x={flip ? x - 6 : x + w - 6} y={y + Number(dy) - 7} width={12} height={14} rx={2} fill="var(--line-strong)" />
          <text x={flip ? x + 14 : x + w - 14} y={y + Number(dy) + 5} textAnchor={flip ? "start" : "end"} className="fill-foreground font-mono text-[14px] font-semibold">
            {t}
          </text>
        </g>
      ))}
    </g>
  );
}

const lcPolarity: Figure = {
  title: "Reversed and correct fibre polarity",
  description:
    "Two rows, each showing the library switch on the left and the core switch on the right, each with a transmit port above a receive port. In the top row the polarity is reversed: transmit is connected to transmit and receive to receive, so no light arrives at either receiver and the link stays down. In the bottom row the polarity is correct: each transmitter is connected to the other end's receiver and the link comes up.",
  caption: "Polarity is correct when each end's transmitter lights the other end's receiver. Reversed, both ends shout into the same strand and neither hears anything.",
  viewBox: "-10 -36 560 330",
  draw: () => {
    const row = (y: number, crossed: boolean) => {
      const c = crossed ? OK : BAD;
      const [ax, bx] = [96 + 6, 444 - 6];
      const [t, r] = [y + 22, y + 52];
      return (
        <g>
          <End x={0} y={y} name="Library switch" />
          <End x={444} y={y} name="Core switch" flip />
          {crossed ? (
            <>
              <Arrow x1={ax} y1={t} x2={bx} y2={r} colour={c} />
              <Arrow x1={bx} y1={t} x2={ax} y2={r} colour={c} />
            </>
          ) : (
            <>
              {/* Both transmitters push light into the same strand; it meets in the middle and no receiver is lit. */}
              <Arrow x1={ax} y1={t} x2={262} y2={t} colour={c} />
              <Arrow x1={bx} y1={t} x2={278} y2={t} colour={c} />
              <Cross x={270} y={t - 16} />
              <line x1={ax} y1={r} x2={bx} y2={r} stroke="var(--line-strong)" strokeWidth={2.5} strokeDasharray="4 5" />
            </>
          )}
          <text x={270} y={y + 98} textAnchor="middle" fill={c} className="text-[15px] font-semibold">
            {crossed ? "Correct polarity: each Tx lights the far Rx, link up" : "Reversed polarity: Tx meets Tx, no light at either Rx"}
          </text>
        </g>
      );
    };
    return (
      <>
        {row(0, false)}
        {row(170, true)}
      </>
    );
  },
};

const copperChannel: Figure = {
  title: "The 100-metre copper channel",
  description:
    "A horizontal strip from a switch to a desk. A patch cord of up to 5 metres runs from the switch to the patch panel, up to 90 metres of solid cable runs inside the wall to the wall outlet, and a patch cord of up to 5 metres runs from the outlet to the desk. Together they make the 100 metre channel.",
  caption: "The 100 m limit covers everything between the two ports: 90 m in the wall, plus up to 10 m of patch cords between the two ends.",
  viewBox: "-6 0 556 170",
  draw: () => {
    const y = 70;
    const segs: [number, number, string, string, string][] = [
      [62, 112, "patch cord", "5 m", "var(--blue)"],
      [122, 428, "permanent link, in the wall", "up to 90 m", "var(--accent)"],
      [438, 488, "patch cord", "5 m", "var(--blue)"],
    ];
    return (
      <>
        <rect x={0} y={y - 8} width={60} height={32} rx={4} fill="color-mix(in oklab, var(--cyan) 25%, var(--surface))" stroke="var(--cyan)" />
        <rect x={490} y={y - 8} width={56} height={32} rx={4} fill="color-mix(in oklab, var(--magenta) 25%, var(--surface))" stroke="var(--magenta)" />
        {segs.map(([a, b, name, len, c]) => (
          <g key={a}>
            <rect x={a} y={y + 2} width={b - a} height={12} rx={6} fill={c} fillOpacity={0.85} />
            <text x={(a + b) / 2} y={y - 30} textAnchor="middle" className="fill-foreground text-[15px] font-medium">
              {name}
            </text>
            <text x={(a + b) / 2} y={y - 12} textAnchor="middle" className={T.detail}>
              {len}
            </text>
          </g>
        ))}
        {[117, 433].map((x) => (
          <rect key={x} x={x - 5} y={y - 4} width={10} height={24} rx={2} fill="var(--line-strong)" />
        ))}
        {(
          [
            [30, "Switch"],
            [117, "Patch panel"],
            [433, "Wall outlet"],
            [518, "Desk"],
          ] as const
        ).map(([x, t]) => (
          <text key={t} x={x} y={y + 46} textAnchor="middle" className={T.small}>
            {t}
          </text>
        ))}
        <path d={`M 30 ${y + 60} v 8 H 518 v -8`} fill="none" stroke="var(--line-strong)" />
        <text x={274} y={y + 90} textAnchor="middle" className="fill-foreground font-mono text-[15px] font-semibold">
          channel: 100 m at most
        </text>
      </>
    );
  },
};

/* ---------- PoE and cable faults ---------- */

const poeHandshake: Figure = {
  title: "How a PoE switch decides to power a port",
  description:
    "A graph of the voltage on a PoE port over time, in three steps. Detect: the switch applies between 2.7 and 10.1 volts and looks for a 25 kilo-ohm signature. Classify: it raises the voltage to 14.5 to 20.5 volts and reads the current the device draws, which gives its class; an 802.3at switch can only tell classes up to 4, so a class 6 camera reads as class 4. Power: it switches on 50 to 57 volts, limited to 30 watts at an 802.3at port.",
  caption: "Detect, classify, power: all in well under a second. A switch can only grant what it can classify, which is why the class 6 camera ends up on 30 W.",
  viewBox: "-6 -8 560 300",
  draw: () => {
    const x0 = 52;
    const yv = (v: number) => 210 - v * 2.9;
    const band = (a: number, b: number, v0: number, v1: number, c: string) => (
      <rect x={a} y={yv(v1)} width={b - a} height={yv(v0) - yv(v1)} fill={c} fillOpacity={0.14} />
    );
    const steps: [number, number, string, string, string][] = [
      [x0 + 8, 176, "Detect", "a 25 kΩ device?", "2.7–10.1 V"],
      [188, 318, "Classify", "which class?", "14.5–20.5 V"],
      [330, 540, "Power", "up to the port's limit", "50–57 V"],
    ];
    return (
      <>
        <line x1={x0} y1={yv(0)} x2={544} y2={yv(0)} stroke="var(--line-strong)" />
        <line x1={x0} y1={yv(0)} x2={x0} y2={yv(60)} stroke="var(--line-strong)" />
        {[0, 20, 40, 57].map((v) => (
          <g key={v}>
            <line x1={x0 - 4} y1={yv(v)} x2={x0} y2={yv(v)} stroke="var(--line-strong)" />
            <text x={x0 - 8} y={yv(v) + 5} textAnchor="end" className={T.detail}>
              {v === 57 ? "57 V" : v}
            </text>
          </g>
        ))}
        {band(steps[0][0], steps[0][1], 2.7, 10.1, COLD)}
        {band(steps[1][0], steps[1][1], 14.5, 20.5, "var(--blue)")}
        {band(steps[2][0], steps[2][1], 50, 57, "var(--signal)")}
        <polyline
          points={[
            [x0, 0],
            [x0 + 8, 0],
            [x0 + 8, 4],
            [118, 4],
            [118, 9],
            [176, 9],
            [176, 0],
            [188, 0],
            [188, 18],
            [318, 18],
            [318, 7],
            [330, 7],
            [330, 54],
            [540, 54],
          ]
            .map(([x, v]) => `${x},${yv(v).toFixed(1)}`)
            .join(" ")}
          fill="none"
          stroke="var(--foreground)"
          strokeWidth={2.4}
          strokeLinejoin="round"
        />
        {steps.map(([a, b, name, what, volts], i) => (
          <g key={name}>
            <text x={(a + b) / 2} y={yv(0) + 26} textAnchor="middle" className="fill-foreground text-[15px] font-medium">
              {i + 1}. {name}
            </text>
            <text x={(a + b) / 2} y={yv(0) + 45} textAnchor="middle" className={T.small}>
              {what}
            </text>
            <text x={(a + b) / 2} y={(i === 2 ? yv(57) : yv(i === 0 ? 10.1 : 20.5)) - 8} textAnchor="middle" className={T.detail}>
              {volts}
            </text>
          </g>
        ))}
        <text x={253} y={yv(20.5) - 30} textAnchor="middle" fill="var(--signal)" className="text-[14px] font-semibold">
          class 6 camera reads as class 4
        </text>
        <text x={435} y={yv(54) + 26} textAnchor="middle" fill="var(--signal)" className="text-[14px] font-semibold">
          802.3at port: 30 W at most
        </text>
      </>
    );
  },
};

const tdrEcho: Figure = {
  title: "A cable test finds the crush by its echo",
  description:
    "Above, the 44 metre cable from switch port Gi1/0/9 to the reading-room access point, pinched where a shelf was pushed against it at 41 metres. Below, the trace of the cable test on pair B: a pulse leaves the switch at 0 metres, and an echo comes back from the pinch at 41 metres, where the cable's impedance changes. Pairs B and C show the mismatch; pairs A and D are normal.",
  caption: "The switch times the echo. Half the round trip, at the speed signals travel in the cable, gives the distance to the damage: 41 m, under the bookshelf.",
  viewBox: "-6 -4 560 268",
  draw: () => {
    const x0 = 80;
    const xm = (m: number) => x0 + m * 8.8;
    const base = 196;
    return (
      <>
        <rect x={0} y={14} width={76} height={28} rx={4} fill="color-mix(in oklab, var(--cyan) 25%, var(--surface))" stroke="var(--cyan)" />
        <text x={38} y={33} textAnchor="middle" className="fill-foreground font-mono text-[13px]">
          Gi1/0/9
        </text>
        <rect x={xm(44)} y={14} width={44} height={28} rx={4} fill="color-mix(in oklab, var(--accent) 25%, var(--surface))" stroke="var(--accent)" />
        <text x={xm(44) + 22} y={33} textAnchor="middle" className="fill-foreground font-mono text-[12px]">
          AP
        </text>
        <path d={`M ${x0} 28 H ${xm(39.5)} L ${xm(41)} 23 L ${xm(42.5)} 28 H ${xm(44)}`} fill="none" stroke="var(--blue)" strokeWidth={8} strokeLinejoin="round" />
        <path d={`M ${x0} 28 H ${xm(39.5)} L ${xm(41)} 33 L ${xm(42.5)} 28 H ${xm(44)}`} fill="none" stroke="var(--blue)" strokeWidth={8} strokeLinejoin="round" strokeOpacity={0.6} />
        <text x={xm(44) + 22} y={62} textAnchor="middle" className={T.detail}>
          44 m
        </text>
        <text x={xm(41) - 14} y={62} textAnchor="end" fill={BAD} className="text-[14px] font-semibold">
          crushed at 41 m
        </text>

        <text x={0} y={base - 4} className="fill-foreground font-mono text-[14px] font-semibold">
          pair B
        </text>
        <line x1={x0} y1={base} x2={xm(50)} y2={base} stroke="var(--line-strong)" />
        {[0, 10, 20, 30, 40, 50].map((m) => (
          <g key={m}>
            <line x1={xm(m)} y1={base} x2={xm(m)} y2={base + 5} stroke="var(--line-strong)" />
            <text x={xm(m)} y={base + 22} textAnchor="middle" className={T.detail}>
              {m} m
            </text>
          </g>
        ))}
        <path
          d={`M ${x0} ${base} L ${x0 + 3} ${base - 80} L ${x0 + 10} ${base} H ${xm(40.2)} L ${xm(41)} ${base - 42} L ${xm(41.8)} ${base} H ${xm(50)}`}
          fill="none"
          stroke="var(--signal)"
          strokeWidth={2.2}
          strokeLinejoin="round"
        />
        <text x={x0 + 16} y={base - 66} className={T.small}>
          pulse sent
        </text>
        <text x={xm(41) - 12} y={base - 30} textAnchor="end" className="fill-foreground text-[14px] font-medium">
          echo from the pinch
        </text>
        <path d={`M ${x0 + 14} ${base - 96} Q ${xm(20)} ${base - 130} ${xm(41) - 4} ${base - 52}`} fill="none" stroke="var(--line-strong)" strokeDasharray="4 4" />
        <Head x={xm(41) - 4} y={base - 52} colour="var(--line-strong)" angle={65} size={7} />
        <text x={0} y={base + 54} className={T.small}>
          Pairs B and C: impedance mismatch at 41 m. Pairs A and D: normal.
        </text>
      </>
    );
  },
};

const duplexMismatch: Figure = {
  title: "A duplex mismatch, frame by frame",
  description:
    "Two lanes over time. The switch port, left on auto and so running half duplex, starts sending a frame to the printer. More than 64 bytes in, the printer, fixed at full duplex, starts sending without listening first. The switch hears that while it is still transmitting, treats it as a collision, stops and counts a late collision. The printer receives a cut-off frame that fails its FCS check and counts a CRC error.",
  caption: "Each end follows its own rules correctly. The full-duplex printer never listens; the half-duplex switch port always does, so it keeps stopping for collisions that aren't really there.",
  viewBox: "-6 -6 560 290",
  draw: () => {
    const lane = (y: number, name: string, mode: string) => (
      <g>
        <text x={0} y={y - 6} className="fill-foreground text-[15px] font-medium">
          {name}
        </text>
        <text x={0} y={y + 13} className={T.detail}>
          {mode}
        </text>
        <line x1={124} y1={y + 4} x2={548} y2={y + 4} stroke="var(--line)" />
      </g>
    );
    const [pY, sY] = [60, 172];
    const late = 214;
    return (
      <>
        {lane(pY, "Switch port", "auto, so half")}
        {lane(sY, "Printer", "fixed full")}
        <line x1={186} y1={pY - 28} x2={186} y2={sY + 28} stroke="var(--line-strong)" strokeDasharray="3 4" />
        <text x={186} y={pY - 36} textAnchor="middle" className={T.detail}>
          64 bytes
        </text>
        <rect x={130} y={pY - 6} width={late - 130} height={20} rx={4} fill="var(--signal)" fillOpacity={0.85} />
        <rect x={late} y={pY - 6} width={150} height={20} rx={4} fill="none" stroke="var(--signal)" strokeDasharray="4 4" />
        <text x={late + 75} y={pY + 9} textAnchor="middle" className="fill-muted text-[13px]">
          never sent
        </text>
        <Cross x={late} y={pY + 4} r={8} />
        <text x={late + 14} y={pY - 16} fill={BAD} className="text-[14px] font-semibold">
          late collision: stop, count, try again
        </text>
        <rect x={late - 8} y={sY - 6} width={210} height={20} rx={4} fill={COLD} fillOpacity={0.85} />
        <text x={late + 97} y={sY + 9} textAnchor="middle" className="fill-[var(--surface)] text-[14px] font-semibold">
          sends without listening
        </text>
        <Arrow x1={late - 8} y1={sY - 10} x2={late - 2} y2={pY + 20} colour={COLD} width={2} />
        <Arrow x1={160} y1={pY + 18} x2={160} y2={sY - 8} colour="var(--signal)" width={2} dashed />
        <text x={130} y={sY + 38} fill={BAD} className="text-[14px] font-semibold">
          printer receives a cut-off frame: CRC error
        </text>
        <text x={548} y={sY + 66} textAnchor="end" className={T.detail}>
          time →
        </text>
      </>
    );
  },
};

/* ---------- The wiring closet ---------- */

function SideRow({ y, intake }: { y: number; intake: boolean }) {
  // Side view of the rack: front (the cold aisle and the switch's ports) on the left, back on the right.
  const [a, b] = [184, 364];
  const mid = y + 52;
  const good = intake;
  return (
    <g>
      <text x={0} y={y + 4} className="fill-foreground text-[15px] font-medium">
        {intake ? "Port-side intake fans" : "Port-side exhaust fans"}
      </text>
      <text x={0} y={y + 23} fill={good ? OK : BAD} className="text-[14px] font-semibold">
        {intake ? "right for a switch with its ports at the front" : "wrong here: it breathes the hot aisle"}
      </text>
      <rect x={a} y={mid - 16} width={b - a} height={32} rx={3} fill="color-mix(in oklab, var(--cyan) 22%, var(--surface))" stroke="var(--cyan)" />
      {[0, 1, 2].map((i) => (
        <rect key={i} x={a + 4} y={mid - 11 + i * 8} width={7} height={5} fill="var(--ok)" />
      ))}
      <text x={a + 18} y={mid + 5} className="fill-foreground font-mono text-[13px]">
        ports
      </text>
      <text x={b - 8} y={mid + 5} textAnchor="end" className="fill-foreground font-mono text-[13px]">
        fans
      </text>
      <line x1={a - 6} y1={mid - 34} x2={a - 6} y2={mid + 30} stroke="var(--line-strong)" strokeWidth={3} />
      <line x1={b + 6} y1={mid - 34} x2={b + 6} y2={mid + 30} stroke="var(--line-strong)" strokeWidth={3} />
      {intake ? (
        <>
          <Arrow x1={100} y1={mid} x2={a - 12} y2={mid} colour={COLD} width={4} />
          <Arrow x1={b + 12} y1={mid} x2={460} y2={mid} colour={HOT} width={4} />
        </>
      ) : (
        <>
          <Arrow x1={460} y1={mid} x2={b + 12} y2={mid} colour={HOT} width={4} />
          <Arrow x1={a - 12} y1={mid} x2={100} y2={mid} colour={HOT} width={4} />
        </>
      )}
    </g>
  );
}

const fanDirection: Figure = {
  title: "Port-side intake and port-side exhaust, seen from the side",
  description:
    "Two side views of the same switch mounted with its ports facing the cold aisle at the front. With port-side intake fans, cool air enters at the ports and hot air leaves at the back into the hot aisle. With port-side exhaust fans, the switch pulls air in from the hot aisle at the back and blows it out of the front, into the cold aisle.",
  caption: "The switch doesn't know which way round it's mounted. Its fans decide which aisle it breathes from.",
  viewBox: "-6 -20 560 280",
  draw: () => (
    <>
      <text x={60} y={0} textAnchor="middle" fill={COLD} className="text-[14px] font-semibold">
        front: cold aisle
      </text>
      <text x={500} y={0} textAnchor="middle" fill={HOT} className="text-[14px] font-semibold">
        back: hot aisle
      </text>
      <SideRow y={20} intake />
      <SideRow y={140} intake={false} />
    </>
  ),
};

/** Runtime model used by the closet simulator: minutes at full load, scaled by load to the power 1.3. */
const runtime = (fullW: number, fullMin: number, w: number) => fullMin * Math.pow(fullW / w, 1.3);

const upsRuntime: Figure = {
  title: "UPS runtime falls fast as the load rises",
  description:
    "A line chart of battery runtime in minutes against load in watts for two UPSes. The 750 VA / 500 W model gives about 28 minutes at 90 watts, the switch alone, and about 4 minutes at 402 watts, the switch plus today's PoE devices. The 1500 VA / 1000 W model gives about 15 minutes at the same 402 watts.",
  caption: "28 min with the switch alone, 4 min once it powers today's devices, 15 min on the bigger UPS. Illustrative curves shaped like a data sheet's runtime chart: read the real chart for your model.",
  viewBox: "-6 -36 560 326",
  draw: () => {
    const [x0, x1, y0, y1] = [56, 514, 236, 14];
    const X = (w: number) => x0 + (w / 1000) * (x1 - x0);
    const Y = (m: number) => y0 - (Math.min(m, 40) / 40) * (y0 - y1);
    const curve = (fullW: number, fullMin: number, from: number) => {
      const p: string[] = [];
      for (let w = from; w <= fullW; w += 5) p.push(`${X(w).toFixed(1)},${Y(runtime(fullW, fullMin, w)).toFixed(1)}`);
      return p.join(" ");
    };
    const dot = (w: number, m: number, c: string, label: string, dx: number, dy: number, anchor: "start" | "end" = "start") => (
      <g>
        <circle cx={X(w)} cy={Y(m)} r={5} fill={c} stroke="var(--surface)" strokeWidth={2} />
        <text x={X(w) + dx} y={Y(m) + dy} textAnchor={anchor} className="fill-foreground font-mono text-[14px] font-semibold">
          {label}
        </text>
      </g>
    );
    return (
      <>
        {[0, 10, 20, 30, 40].map((m) => (
          <g key={m}>
            <line x1={x0} y1={Y(m)} x2={x1} y2={Y(m)} stroke="var(--line)" strokeWidth={m === 0 ? 1.2 : 0.8} />
            <text x={x0 - 8} y={Y(m) + 5} textAnchor="end" className={T.detail}>
              {m}
            </text>
          </g>
        ))}
        {[0, 250, 500, 750, 1000].map((w) => (
          <text key={w} x={X(w)} y={y0 + 22} textAnchor="middle" className={T.detail}>
            {w} W
          </text>
        ))}
        <text x={x0 - 44} y={y1 - 18} className={T.small}>
          minutes on battery
        </text>
        <line x1={X(402)} y1={y0} x2={X(402)} y2={y1 + 20} stroke="var(--line-strong)" strokeDasharray="4 4" />
        <text x={X(402) + 6} y={y1 + 18} className={T.small}>
          402 W: switch plus PoE
        </text>
        <polyline points={curve(500, 3, 70)} fill="none" stroke="var(--signal)" strokeWidth={2.6} strokeLinejoin="round" />
        <polyline points={curve(1000, 4.5, 190)} fill="none" stroke={COLD} strokeWidth={2.6} strokeLinejoin="round" />
        <text x={X(500) + 8} y={Y(3) - 6} fill="var(--signal)" className="text-[14px] font-semibold">
          750 VA / 500 W
        </text>
        <text x={X(800)} y={Y(runtime(1000, 4.5, 800)) - 12} textAnchor="middle" fill={COLD} className="text-[14px] font-semibold">
          1500 VA / 1000 W
        </text>
        {dot(90, runtime(500, 3, 90), "var(--signal)", "28 min", 12, 5)}
        {dot(402, runtime(500, 3, 402), BAD, "4 min", -10, 22, "end")}
        {dot(402, runtime(1000, 4.5, 402), OK, "15 min after the fix", 12, -6)}
      </>
    );
  },
};


const structuredCabling: Figure = {
  title: "Structured cabling in a three-storey building",
  description:
    "A cross-section of a building with three floors. The provider's fibre enters at the entrance facility on the ground floor, next to the MDF, the main comms room with the core switches and routers. Backbone fibre runs from the MDF up a riser to an IDF closet on each upper floor. From each IDF, horizontal twisted-pair cabling of up to 90 metres runs to wall outlets, and a short patch cord connects each outlet to a desk in the work area.",
  caption: "A star of stars: one MDF at the centre, backbone fibre out to an IDF on each floor, horizontal copper from each IDF to the outlets. On a campus the backbone also runs to other buildings, like the library.",
  viewBox: "-6 -14 560 346",
  draw: () => {
    const floors = [208, 118, 28]; // top edge of the ground, first and second floors
    const H = 90;
    const box = (x: number, y: number, w: number, h: number, c: string) => (
      <rect x={x} y={y} width={w} height={h} rx={4} fill={`color-mix(in oklab, ${c} 22%, var(--surface))`} stroke={c} />
    );
    return (
      <>
        {/* The building and its floors. */}
        <rect x={150} y={floors[2]} width={394} height={H * 3} fill="color-mix(in oklab, var(--line) 30%, transparent)" stroke="var(--line-strong)" />
        {floors.slice(0, 2).map((y) => (
          <line key={y} x1={150} y1={y} x2={544} y2={y} stroke="var(--line-strong)" />
        ))}
        <line x1={0} y1={floors[0] + H} x2={548} y2={floors[0] + H} stroke="var(--line-strong)" strokeWidth={1.5} />

        {/* Provider fibre in from the street to the entrance facility. */}
        <path d={`M 0 ${floors[0] + 72} H 170`} stroke="var(--signal)" strokeWidth={3} fill="none" />
        <text x={0} y={floors[0] + 62} className={T.detail}>
          provider fibre
        </text>
        {box(162, floors[0] + 52, 30, 30, "var(--signal)")}
        <text x={177} y={floors[0] + H + 20} textAnchor="middle" className="fill-foreground text-[14px] font-medium">
          entrance facility
        </text>

        {/* MDF and the backbone up the riser. */}
        {box(206, floors[0] + 30, 92, 52, "var(--accent)")}
        <text x={252} y={floors[0] + 52} textAnchor="middle" className="fill-foreground text-[16px] font-semibold">
          MDF
        </text>
        <text x={252} y={floors[0] + 70} textAnchor="middle" className="fill-muted text-[13px]">
          core, routers
        </text>
        <line x1={192} y1={floors[0] + 67} x2={206} y2={floors[0] + 67} stroke="var(--signal)" strokeWidth={3} />
        <path d={`M 298 ${floors[0] + 56} H 338 V ${floors[2] + 58}`} stroke="var(--signal)" strokeWidth={3} fill="none" strokeLinejoin="round" />
        <text x={308} y={floors[1] + 34} textAnchor="end" className="fill-foreground text-[15px] font-medium">
          Backbone fibre
        </text>
        <text x={308} y={floors[1] + 52} textAnchor="end" className={T.detail}>
          in the riser
        </text>

        {/* An IDF on each upper floor, with horizontal cabling to the outlets and a desk. */}
        {[floors[1], floors[2]].map((y, i) => (
          <g key={y}>
            {box(318, y + 40, 56, 34, "var(--cyan)")}
            <text x={346} y={y + 62} textAnchor="middle" className="fill-foreground text-[15px] font-semibold">
              IDF
            </text>
            <path d={`M 374 ${y + 60} H 490`} stroke="var(--blue)" strokeWidth={3} fill="none" />
            <rect x={490} y={y + 52} width={8} height={16} rx={1.5} fill="var(--line-strong)" />
            <path d={`M 498 ${y + 62} q 12 0 14 10`} stroke="var(--blue)" strokeWidth={2} fill="none" />
            <rect x={506} y={y + 72} width={30} height={4} fill="var(--muted)" />
            <rect x={512} y={y + 58} width={18} height={13} rx={1.5} fill="color-mix(in oklab, var(--magenta) 30%, var(--surface))" stroke="var(--magenta)" />
            {i === 1 ? (
              <>
                <text x={380} y={y + 52} className="fill-foreground text-[14px] font-medium">
                  horizontal, up to 90 m
                </text>
                <text x={521} y={y + 16} textAnchor="middle" className="fill-foreground text-[14px] font-medium">
                  work
                </text>
                <text x={521} y={y + 32} textAnchor="middle" className="fill-foreground text-[14px] font-medium">
                  area
                </text>
              </>
            ) : null}
          </g>
        ))}
      </>
    );
  },
};

export const FIGURES: Record<string, Figure> = {
  "structured-cabling": structuredCabling,
  "fibre-cores": fibreCores,
  "lc-polarity": lcPolarity,
  "copper-channel": copperChannel,
  "poe-handshake": poeHandshake,
  "tdr-echo": tdrEcho,
  "duplex-mismatch": duplexMismatch,
  "fan-direction": fanDirection,
  "ups-runtime": upsRuntime,
};

export function LessonFigure({ id }: { id: string }) {
  const f = FIGURES[id];
  if (!f) return null;
  return (
    <figure className="panel my-1 flex flex-col overflow-hidden">
      {/* On a phone the figure keeps a readable size and scrolls sideways rather than shrinking its labels. */}
      <div className="overflow-x-auto px-3 pt-5 pb-3 sm:px-6" tabIndex={0} aria-label={`${f.title}, scrolls sideways on small screens`}>
        <svg viewBox={f.viewBox} role="img" aria-labelledby={`fig-${id}-t fig-${id}-d`} className="mx-auto block w-full max-w-2xl min-w-[30rem]">
          <title id={`fig-${id}-t`}>{f.title}</title>
          <desc id={`fig-${id}-d`}>{f.description}</desc>
          {f.draw()}
        </svg>
      </div>
      <figcaption className="border-t border-line px-4 py-2.5 text-sm leading-relaxed text-muted">
        {f.caption}
        <span className="mt-1.5 block text-xs text-muted/70 italic sm:hidden">Swipe the drawing sideways to see all of it.</span>
      </figcaption>
    </figure>
  );
}
