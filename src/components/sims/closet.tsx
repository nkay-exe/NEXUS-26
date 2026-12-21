"use client";

import { useId, useState } from "react";
import { CLOSET_VIEWBOX, ClosetScene } from "@/components/diagrams/physical";

/**
 * "Fix the closet": mount the switch either way round, fit or leave out blanking panels, set the PoE
 * load and pick a UPS, then read the switch's inlet temperature, the heat to remove and the UPS's load
 * and runtime. The thermal and battery figures come from a deliberately simple model, tuned to match the
 * lesson's story: real numbers come from the equipment's data sheets and the UPS's own runtime chart.
 */

export type Ups = "750" | "1500" | "3000";
export const UPSES: Record<Ups, { label: string; watts: number; fullLoadMin: number }> = {
  "750": { label: "750 VA / 500 W", watts: 500, fullLoadMin: 3 },
  "1500": { label: "1500 VA / 1000 W", watts: 1000, fullLoadMin: 4.5 },
  "3000": { label: "3000 VA / 2700 W", watts: 2700, fullLoadMin: 5 },
};

/** The switch's own draw before it powers anything (fans, chips, power supply losses). */
export const SWITCH_OWN_W = 90;
const COLD_C = 22;

export type ClosetReport = {
  loadW: number;
  heatW: number;
  btu: number;
  inletC: number;
  hotC: number;
  upsPct: number;
  runtimeMin: number;
  checks: { ok: "ok" | "warn" | "bad"; text: string }[];
};

export function closetCheck({ reversed, blanks, poeW, ups }: { reversed: boolean; blanks: boolean; poeW: number; ups: Ups }): ClosetReport {
  const u = UPSES[ups];
  // The UPS carries everything the switch draws, including all the PoE power it passes on.
  const loadW = SWITCH_OWN_W + poeW;
  // But PoE power is turned into heat out at the access points and phones. Only the switch's own draw,
  // about 12% lost converting PoE power, and the UPS's own losses (about 8% of its load) heat the closet.
  const heatW = Math.round(SWITCH_OWN_W + poeW * 0.12 + loadW * 0.08);
  const rise = heatW * 0.063;
  const recirculation = blanks ? 0 : rise * 0.4;
  const inletC = Math.round((reversed ? COLD_C + rise : COLD_C) + recirculation);
  // Behind the rack: the switch's exhaust when its fans are right. With port-side exhaust fans the switch
  // breathes that air in instead, so the inlet reading is the temperature behind the rack.
  const hotC = reversed ? inletC : Math.round(inletC + rise);
  const upsPct = Math.round((loadW / u.watts) * 100);
  // Battery runtime falls faster than the load rises (roughly load to the power 1.3).
  const runtimeMin = Math.round(u.fullLoadMin * Math.pow(u.watts / loadW, 1.3));

  const checks: ClosetReport["checks"] = [];
  if (inletC <= 27) checks.push({ ok: "ok", text: `Switch inlet ${inletC} °C: inside the recommended 18 to 27 °C.` });
  else if (inletC <= 32) checks.push({ ok: "warn", text: `Switch inlet ${inletC} °C: above the recommended 27 °C. It will run, but fans are loud and parts age faster.` });
  else checks.push({ ok: "bad", text: `Switch inlet ${inletC} °C: far too hot. ${reversed ? "Its fans are pulling in the hot air from behind the rack." : "Hot air is looping back to the front."}` });
  if (!blanks) checks.push({ ok: inletC > 27 ? "bad" : "warn", text: "The open 3U gap lets hot air loop round through the rack. Fit a blanking panel." });
  if (upsPct >= 80) checks.push({ ok: "bad", text: `UPS at ${upsPct}% load: no headroom, and the battery runs down in minutes.` });
  else if (upsPct > 60) checks.push({ ok: "warn", text: `UPS at ${upsPct}% load: workable, but little room to add devices.` });
  else checks.push({ ok: "ok", text: `UPS at ${upsPct}% load: room to grow.` });
  if (runtimeMin < 10) checks.push({ ok: "bad", text: `About ${runtimeMin} minutes on battery: not enough to ride out a typical power cut.` });
  else checks.push({ ok: "ok", text: `About ${runtimeMin} minutes on battery.` });
  return { loadW, heatW, btu: Math.round(heatW * 3.412), inletC, hotC, upsPct, runtimeMin, checks };
}

const PRESETS: { label: string; note: string; reversed: boolean; blanks: boolean; poeW: number; ups: Ups }[] = [
  { label: "Before the PoE devices", note: "Yesterday: the fans were already wrong, but with no PoE load nobody noticed.", reversed: true, blanks: false, poeW: 0, ups: "750" },
  { label: "As Efua found it", note: "16:40 today: 312 W of PoE on the same switch, the same fans and the same small UPS.", reversed: true, blanks: false, poeW: 312, ups: "750" },
  { label: "Fans swapped", note: "Port-side intake fans and power supplies fitted. The gap is still open.", reversed: false, blanks: false, poeW: 312, ups: "750" },
  { label: "Fixed", note: "Blanking panel fitted, and the 1500 VA UPS from Efua's change list.", reversed: false, blanks: true, poeW: 312, ups: "1500" },
];

const TONE = { ok: "var(--ok)", warn: "var(--signal)", bad: "var(--danger)" } as const;
const TEXT = { ok: "text-ok", warn: "text-signal", bad: "text-danger" } as const;
const MARK = { ok: "OK", warn: "Check", bad: "Fix" } as const;

export function ClosetSim() {
  const id = useId();
  const [reversed, setReversed] = useState(true);
  const [blanks, setBlanks] = useState(false);
  const [poeW, setPoeW] = useState(312);
  const [ups, setUps] = useState<Ups>("750");
  const r = closetCheck({ reversed, blanks, poeW, ups });
  const worst = r.checks.some((c) => c.ok === "bad") ? "bad" : r.checks.some((c) => c.ok === "warn") ? "warn" : "ok";
  const tone = (t: number, warn: number, bad: number) => (t > bad ? TONE.bad : t > warn ? TONE.warn : TONE.ok);
  const preset = PRESETS.find((p) => p.reversed === reversed && p.blanks === blanks && p.poeW === poeW && p.ups === ups);

  return (
    <figure className="panel my-1 flex flex-col overflow-hidden" aria-label="Simulation: fix the closet">
      <figcaption className="flex items-center gap-2 border-b border-line px-4 py-2.5 text-sm text-muted">
        <span className="led animate-led text-ok" aria-hidden="true" />
        Simulator: fix the library closet
      </figcaption>

      <div className="flex flex-col gap-5 px-4 py-5">
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">Replay the closet</span>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => {
              const on = p.reversed === reversed && p.blanks === blanks && p.poeW === poeW && p.ups === ups;
              return (
                <button
                  key={p.label}
                  type="button"
                  aria-pressed={on}
                  className={`btn btn-ghost btn-sm ${on ? "border-accent/60 text-accent-strong" : ""}`}
                  onClick={() => {
                    setReversed(p.reversed);
                    setBlanks(p.blanks);
                    setPoeW(p.poeW);
                    setUps(p.ups);
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
          <p className="m-0 min-h-[1.5rem] text-sm text-muted">{preset ? preset.note : "Your own closet: change anything below."}</p>
        </div>

        <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-poe`} className="text-sm font-medium">
              PoE power handed out: {poeW} W
            </label>
            <input
              id={`${id}-poe`}
              type="range"
              min={0}
              max={370}
              step={1}
              value={poeW}
              onChange={(e) => setPoeW(Number(e.target.value))}
              className="h-11 accent-[var(--accent)]"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-ups`} className="text-sm font-medium">
              UPS
            </label>
            <select id={`${id}-ups`} className="h-11 rounded-lg border border-line bg-black/30 px-3 text-sm" value={ups} onChange={(e) => setUps(e.target.value as Ups)}>
              {(Object.keys(UPSES) as Ups[]).map((k) => (
                <option key={k} value={k}>
                  {UPSES[k].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
          {(
            [
              ["Switch fans (port-side)", reversed, (v: boolean) => setReversed(v), ["Exhaust", "Intake"]],
              ["Open 3U gap", !blanks, (v: boolean) => setBlanks(!v), ["Left open", "Blanking panel"]],
            ] as const
          ).map(([label, faulty, set, [bad, good]]) => (
            <div key={label} className="flex flex-col gap-1.5">
              <span id={`${id}-${label}`} className="text-sm font-medium">
                {label}
              </span>
              <div role="group" aria-labelledby={`${id}-${label}`} className="grid grid-cols-2 gap-1 rounded-lg border border-line bg-black/30 p-1">
                {(
                  [
                    [bad, true],
                    [good, false],
                  ] as const
                ).map(([text, isFault]) => {
                  const on = faulty === isFault;
                  return (
                    <button
                      key={text}
                      type="button"
                      aria-pressed={on}
                      onClick={() => set(isFault)}
                      className={`min-h-10 rounded-md px-2 text-sm transition-colors ${
                        on ? (isFault ? "bg-danger/15 font-medium text-danger" : "bg-ok/15 font-medium text-ok") : "text-muted hover:text-foreground"
                      }`}
                    >
                      {text}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <svg viewBox={CLOSET_VIEWBOX} aria-hidden="true" className="mx-auto block w-full max-w-lg">
          <ClosetScene
            reversed={reversed}
            blanks={blanks}
            inletC={r.inletC}
            hotC={r.hotC}
            upsLabel={`${r.upsPct}% load, ${r.runtimeMin} min`}
            upsTone={tone(r.upsPct, 60, 79)}
            inletTone={tone(r.inletC, 27, 32)}
          />
        </svg>

        <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
          {(
            [
              ["UPS load", `${r.loadW} W`],
              ["Heat in the closet", `${r.heatW} W, ${r.btu.toLocaleString("en-GB")} BTU/h`],
              ["Switch inlet", `${r.inletC} °C`],
              ["Battery runtime", `about ${r.runtimeMin} min`],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="flex flex-col">
              <dt className="text-muted">{k}</dt>
              <dd className="m-0 font-mono whitespace-nowrap">{v}</dd>
            </div>
          ))}
        </dl>

        <div role="status" aria-atomic="true" className={`border-l-2 pl-3 ${worst === "ok" ? "border-ok" : worst === "warn" ? "border-signal" : "border-danger"}`}>
          <p className={`m-0 font-semibold ${TEXT[worst]}`}>{worst === "ok" ? "A healthy closet" : worst === "warn" ? "Working, with things to fix" : "This closet needs fixing"}</p>
          <ul className="m-0 mt-1 flex list-none flex-col gap-1 p-0">
            {r.checks.map((c) => (
              <li key={c.text}>
                <span className={`font-semibold ${TEXT[c.ok]}`}>{MARK[c.ok]}:</span> {c.text}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </figure>
  );
}
