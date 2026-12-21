"use client";

import { useEffect, useId, useRef, useState } from "react";
import { PORT_VIEWBOX, PortScene, type PairState } from "@/components/diagrams/physical";

/**
 * "Read the port": set each end of a copper link to auto-negotiate or to a fixed speed and duplex, pick
 * the state of the cable, and read what the switch reports. Follows IEEE 802.3 clause 28
 * auto-negotiation: an auto end facing a fixed end learns the speed by parallel detection but must
 * assume half duplex. Counter names follow RFC 3635 (FCS errors, late collisions) as Cisco IOS shows them.
 */

export type Mode = "auto" | "100-full" | "100-half" | "10-half";
export type CableState = "good" | "crushed" | "brown-open";

export const MODES: Record<Mode, string> = {
  auto: "Auto-negotiate",
  "100-full": "Fixed 100 Mb/s, full duplex",
  "100-half": "Fixed 100 Mb/s, half duplex",
  "10-half": "Fixed 10 Mb/s, half duplex",
};

export const CABLES: Record<CableState, string> = {
  good: "Good cable",
  crushed: "Crushed cable",
  "brown-open": "Brown pair broken",
};

type End = { speed: 10 | 100 | 1000; duplex: "full" | "half" };

export type PortReport = {
  up: boolean;
  sw?: End;
  dev?: End;
  verdict: "ok" | "slow" | "errors" | "down";
  headline: string;
  why: string;
  counters: { crc: number; runts: number; collisions: number; late: number };
  collisionsAt?: "switch" | "device";
};

const fixed = (m: Exclude<Mode, "auto">): End => ({ speed: m.startsWith("100") ? 100 : 10, duplex: m.endsWith("full") ? "full" : "half" });

export function portReport({ sw, dev, cable, devMax = 1000 }: { sw: Mode; dev: Mode; cable: CableState; devMax?: 100 | 1000 }): PortReport {
  const none = { crc: 0, runts: 0, collisions: 0, late: 0 };
  let a: End;
  let b: End;
  if (sw === "auto" && dev === "auto") {
    // Both advertise everything; the best common mode is 1000BASE-T full duplex, which needs all four pairs.
    a = b = cable === "brown-open" || devMax === 100 ? { speed: 100, duplex: "full" } : { speed: 1000, duplex: "full" };
  } else if (sw === "auto" || dev === "auto") {
    // Parallel detection: the auto end can sense the other end's speed, but not its duplex, so it assumes half.
    const f = fixed((sw === "auto" ? dev : sw) as Exclude<Mode, "auto">);
    const auto: End = { speed: f.speed, duplex: "half" };
    [a, b] = sw === "auto" ? [auto, f] : [f, auto];
  } else {
    a = fixed(sw);
    b = fixed(dev);
    if (a.speed !== b.speed)
      return {
        up: false,
        verdict: "down",
        headline: "No link: the speeds don't match",
        why: `The switch is fixed at ${a.speed} Mb/s and the device at ${b.speed} Mb/s. Neither end will negotiate, so they never agree and the port stays down (notconnect). Set both ends to auto, or to the same speed.`,
        counters: none,
      };
  }

  if (a.duplex !== b.duplex) {
    const halfAtSwitch = a.duplex === "half";
    const cause =
      sw === "auto" || dev === "auto"
        ? `The ${halfAtSwitch ? "switch" : "device"} is set to auto and the ${halfAtSwitch ? "device" : "switch"} is fixed at full duplex. A fixed end doesn't negotiate, so the auto end can detect the speed but has to assume half duplex.`
        : "One end is fixed at full duplex and the other at half.";
    return {
      up: true,
      sw: a,
      dev: b,
      verdict: "errors",
      headline: "Duplex mismatch",
      why: `${cause} The full-duplex end sends whenever it likes; the half-duplex end sees that as collisions, including late ones, and the full-duplex end receives cut-off frames, so its CRC and runt counters climb. Pings work, but big transfers crawl. Set both ends to auto.`,
      counters: halfAtSwitch ? { crc: 3, runts: 0, collisions: 1872, late: 641 } : { crc: 2381, runts: 517, collisions: 0, late: 0 },
      collisionsAt: halfAtSwitch ? "switch" : "device",
    };
  }

  if (cable === "crushed")
    return {
      up: true,
      sw: a,
      dev: b,
      verdict: "errors",
      headline: "CRC errors: the cable is damaged",
      why: "Speed and duplex agree, but the crushed cable lets noise corrupt bits in flight. Each damaged frame fails its frame check sequence (the CRC) and is thrown away, so the CRC counter climbs with no collisions at all. A cable test (TDR) finds the fault's distance. Replace the cable.",
      counters: { crc: 4127, runts: 0, collisions: 0, late: 0 },
    };

  const both = `${a.speed} Mb/s, ${a.duplex} duplex`;
  if (sw === "auto" && dev === "auto" && cable === "brown-open" && devMax === 1000)
    return {
      up: true,
      sw: a,
      dev: b,
      verdict: "slow",
      headline: "Up, but only at 100 Mb/s",
      why: "1000BASE-T needs all four pairs. 100BASE-TX only uses the orange and green pairs, so with the brown pair broken the two ends settle at 100 Mb/s (many switches call this a downshift). Nothing logs an error. The clue is the speed. Re-terminate the cable.",
      counters: none,
    };
  if (a.duplex === "half")
    return {
      up: true,
      sw: a,
      dev: b,
      verdict: "slow",
      headline: `Working, at ${both}`,
      why: `Both ends agree on ${both}. Half duplex means taking turns, so ordinary collisions are normal here, but late collisions should stay at zero. It works, slowly. Unless the device really is that old, set both ends to auto.`,
      counters: { crc: 0, runts: 0, collisions: 214, late: 0 },
    };
  if (sw === "auto" && dev === "auto")
    return {
      up: true,
      sw: a,
      dev: b,
      verdict: "ok",
      headline: "Link up at 100 Mb/s, full duplex",
      why: "Both ends advertised what they can do and chose the best match. This device's network card tops out at 100 Mb/s, so 100 Mb/s full duplex is the right answer, and every error counter stays at zero.",
      counters: none,
    };
  return {
    up: true,
    sw: a,
    dev: b,
    verdict: a.speed === 1000 ? "ok" : "slow",
    headline: a.speed === 1000 ? "Link up at 1 Gb/s, full duplex" : `Working, at ${both}`,
    why:
      a.speed === 1000
        ? "Both ends advertised everything they can do and chose the best match: 1000 Mb/s, full duplex, on all four pairs. Every error counter stays at zero."
        : `Both ends are fixed at ${both}, so they match and the counters stay clean. It works, but neither end will ever run faster, and the next person to set one end to auto creates a duplex mismatch.`,
    counters: none,
  };
}

/** The lines of `show interfaces` that matter here, in the shape Cisco IOS prints them. */
export function showInterface(r: PortReport, port = "1/0/9") {
  const c = r.counters;
  const status = r.up ? `GigabitEthernet${port} is up, line protocol is up (connected)` : `GigabitEthernet${port} is down, line protocol is down (notconnect)`;
  const mode = r.sw ? `  ${r.sw.duplex === "full" ? "Full" : "Half"}-duplex, ${r.sw.speed === 1000 ? "1000" : r.sw.speed}Mb/s, media type is 10/100/1000BaseTX` : "  Auto-duplex, Auto-speed, media type is 10/100/1000BaseTX";
  return [
    status,
    mode,
    `     ${c.runts} runts, 0 giants, 0 throttles`,
    `     ${c.crc} input errors, ${c.crc} CRC, 0 frame, 0 overrun, 0 ignored`,
    `     0 output errors, ${c.collisions} collisions, 0 interface resets`,
    `     0 babbles, ${c.late} late collision, 0 deferred`,
  ].join("\n");
}

export const DEVICES = {
  "Access point": { port: "1/0/9", max: 1000, label: "Reading-room access point (up to 1 Gb/s)" },
  "Receipt printer": { port: "1/0/20", max: 100, label: "Issue-desk receipt printer (up to 100 Mb/s)" },
} as const;
type Device = keyof typeof DEVICES;
const PORT_OF = (d: Device) => DEVICES[d].port;

const PRESETS: { label: string; sw: Mode; dev: Mode; cable: CableState; device: Device }[] = [
  { label: "Reading-room access point", sw: "auto", dev: "auto", cable: "crushed", device: "Access point" },
  { label: "Issue-desk printer", sw: "auto", dev: "100-full", cable: "good", device: "Receipt printer" },
  { label: "Fixed at both ends", sw: "100-full", dev: "100-full", cable: "good", device: "Receipt printer" },
  { label: "Both on auto", sw: "auto", dev: "auto", cable: "good", device: "Receipt printer" },
];

/** Roughly the share of the long-run totals that arrives in one minute after the counters are cleared. */
const PER_MINUTE = 0.092;

const TONE = { ok: "var(--ok)", slow: "var(--signal)", errors: "var(--danger)", down: "var(--danger)" } as const;
const TEXT = { ok: "text-ok", slow: "text-signal", errors: "text-danger", down: "text-danger" } as const;
const BORDER = { ok: "border-ok", slow: "border-signal", errors: "border-danger", down: "border-danger" } as const;

export function PortCountersSim() {
  const id = useId();
  const [sw, setSw] = useState<Mode>("auto");
  const [dev, setDev] = useState<Mode>("auto");
  const [cable, setCable] = useState<CableState>("crushed");
  const [device, setDevice] = useState<Device>("Access point");
  const r = portReport({ sw, dev, cable, devMax: DEVICES[device].max });
  // "Clear counters, wait a minute": counters restart from zero and climb for a minute's worth of traffic.
  const key = `${sw}|${dev}|${cable}|${device}`;
  const [clearedFor, setClearedFor] = useState<string | null>(null);
  const [progress, setProgress] = useState(1);
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const clearAndWait = () => {
    cancelAnimationFrame(frame.current);
    setClearedFor(key);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setProgress(1);
      return;
    }
    const start = performance.now();
    setProgress(0);
    const tick = () => {
      const p = Math.min(1, (performance.now() - start) / 1600);
      setProgress(p);
      if (p < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  };
  const cleared = clearedFor === key;
  const shown: PortReport =
    !cleared ? r : { ...r, counters: Object.fromEntries(Object.entries(r.counters).map(([k, v]) => [k, Math.round(v * PER_MINUTE * progress)])) as PortReport["counters"] };
  const select = "h-11 rounded-lg border border-line bg-black/30 px-3 text-sm";
  const speed = r.sw?.speed ?? 0;
  const lit = (r.up ? (speed === 1000 ? [true, true, true, true] : [true, true, false, false]) : [false, false, false, false]) as PairState["lit"];
  const running = (e?: End) => (e ? `${e.speed} Mb/s ${e.duplex}` : "no link");
  const endTone = (e?: End) => (!e ? "var(--danger)" : r.verdict === "errors" && e.duplex === "half" && r.collisionsAt ? "var(--danger)" : TONE[r.verdict]);

  return (
    <figure className="panel my-1 flex flex-col overflow-hidden" aria-label="Simulation: read the port">
      <figcaption className="flex items-center gap-2 border-b border-line px-4 py-2.5 text-sm text-muted">
        <span className="led animate-led text-ok" aria-hidden="true" />
        Simulator: read the port
      </figcaption>

      <div className="flex flex-col gap-5 px-4 py-5">
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">Replay the afternoon</span>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => {
              const on = p.sw === sw && p.dev === dev && p.cable === cable && p.device === device;
              return (
                <button
                  key={p.label}
                  type="button"
                  aria-pressed={on}
                  className={`btn btn-ghost btn-sm ${on ? "border-accent/60 text-accent-strong" : ""}`}
                  onClick={() => {
                    setSw(p.sw);
                    setDev(p.dev);
                    setCable(p.cable);
                    setDevice(p.device);
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-device`} className="text-sm font-medium">
            Device at the far end
          </label>
          <select id={`${id}-device`} className={select} value={device} onChange={(e) => setDevice(e.target.value as Device)}>
            {(Object.keys(DEVICES) as Device[]).map((k) => (
              <option key={k} value={k}>
                {DEVICES[k].label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-sw`} className="text-sm font-medium">
              Switch port
            </label>
            <select id={`${id}-sw`} className={select} value={sw} onChange={(e) => setSw(e.target.value as Mode)}>
              {(Object.keys(MODES) as Mode[]).map((k) => (
                <option key={k} value={k}>
                  {MODES[k]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-dev`} className="text-sm font-medium">
              {device}
            </label>
            <select id={`${id}-dev`} className={select} value={dev} onChange={(e) => setDev(e.target.value as Mode)}>
              {(Object.keys(MODES) as Mode[]).map((k) => (
                <option key={k} value={k}>
                  {MODES[k]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-cable`} className="text-sm font-medium">
              Cable
            </label>
            <select id={`${id}-cable`} className={select} value={cable} onChange={(e) => setCable(e.target.value as CableState)}>
              {(Object.keys(CABLES) as CableState[]).map((k) => (
                <option key={k} value={k}>
                  {CABLES[k]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <svg viewBox={PORT_VIEWBOX} aria-hidden="true" className="mx-auto hidden w-full max-w-lg sm:block">
          <PortScene
            pairs={{ lit, broken: cable === "brown-open" ? 3 : undefined, crushed: cable === "crushed" }}
            device={device}
            switchMode={sw === "auto" ? "auto" : MODES[sw].replace("Fixed ", "").replace(", full duplex", " full").replace(", half duplex", " half")}
            deviceMode={dev === "auto" ? "auto" : MODES[dev].replace("Fixed ", "").replace(", full duplex", " full").replace(", half duplex", " half")}
            switchRunning={running(r.sw)}
            deviceRunning={running(r.dev)}
            switchTone={endTone(r.sw)}
            deviceTone={endTone(r.dev)}
            collisionsAt={r.collisionsAt}
            port={`Gi${PORT_OF(device)}`}
          />
        </svg>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">
            On the switch: <span className="font-mono">show interfaces gi{PORT_OF(device)}</span> (trimmed)
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={clearAndWait}>
              Clear counters, wait a minute
            </button>
            <span className="text-sm text-muted">{cleared ? (progress < 1 ? "Counting…" : "One minute after clearing") : "Totals since the switch started"}</span>
          </div>
          <pre className="m-0 overflow-x-auto rounded-lg border border-line bg-black/30 p-3 font-mono text-sm leading-relaxed">
            {showInterface(shown, PORT_OF(device))}
          </pre>
        </div>

        <div role="status" aria-atomic="true" className={`border-l-2 pl-3 ${BORDER[r.verdict]}`}>
          <p className={`m-0 font-semibold ${TEXT[r.verdict]}`}>{r.headline}</p>
          <p className="m-0 mt-1">{r.why}</p>
        </div>
      </div>
    </figure>
  );
}
