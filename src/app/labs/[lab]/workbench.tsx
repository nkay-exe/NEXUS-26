"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  runCommand,
  replay,
  type Command,
  type PingResult,
  type SimEvent,
  type SimState,
} from "@/modules/netsim/engine";
import { saveLab, type LabSave } from "@/modules/netsim/actions";
import {
  getLab,
  runChecks,
  shapeProblem,
  type Run,
} from "@/modules/netsim/labs";
import {
  freePort,
  topologySchema,
  type Device,
  type Topology,
} from "@/modules/netsim/topology";
import { Bench, frameColour, type Flight } from "./bench";
import { Inspector } from "./inspector";

type Saved = {
  topology: unknown;
  history: Run[];
  answers?: Record<string, number>;
} | null;
type Tab = "tasks" | "device" | "log";
const SPEEDS = { slow: 1400, normal: 800, fast: 350 } as const;

function initial(
  slug: string,
  saved: Saved,
): { topology: Topology; history: Run[] } {
  const lab = getLab(slug)!;
  const parsed = topologySchema.safeParse(saved?.topology);
  if (parsed.success && !shapeProblem(lab, parsed.data))
    return { topology: parsed.data, history: saved?.history.slice(-40) ?? [] };
  return { topology: lab.start(), history: [] };
}

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Workbench({
  slug,
  saved,
  savedAnswers,
}: {
  slug: string;
  saved: Saved;
  savedAnswers: Record<string, number>;
}) {
  const lab = getLab(slug)!;
  const [{ topology, history }, setWork] = useState(() => initial(slug, saved));
  const [sim, setSim] = useState<SimState>(
    () =>
      replay(initial(slug, saved).topology, initial(slug, saved).history).state,
  );
  const [selected, setSelected] = useState<string | null>(null);
  const [mode, setMode] = useState<"select" | "connect">("select");
  const [connectFrom, setConnectFrom] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("tasks");
  const [pingFrom, setPingFrom] = useState<string>("");
  const [pingTo, setPingTo] = useState<string>("");
  const [command, setCommand] = useState<Command>("ping");
  const [run, setRun] = useState<PingResult | null>(null);
  const [tick, setTick] = useState(0);
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<keyof typeof SPEEDS>("normal");
  const [answers, setAnswers] = useState<Record<string, number>>(savedAnswers);
  const [graded, setGraded] = useState<LabSave | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [saving, startSaving] = useTransition();
  const logEnd = useRef<HTMLLIElement>(null);

  const tasks = useMemo(
    () => runChecks(lab, topology, history),
    [lab, topology, history],
  );
  const doneTasks = lab.tasks.filter((t) => tasks[t.id].ok).length;
  const lastTick = run
    ? run.events.reduce((m, e) => Math.max(m, e.tick), 0)
    : 0;
  const finished = !!run && !playing && tick >= lastTick && progress >= 1;
  const byId = (id: string) => topology.devices.find((d) => d.id === id);
  const sources = topology.devices.filter((d) => d.kind !== "switch");
  const targets = topology.devices.flatMap((d) =>
    d.ifaces.filter((i) => i.ip).map((i) => ({ d, ip: i.ip! })),
  );
  const knownNames = [
    ...new Set(
      topology.devices.flatMap((d) => (d.records ?? []).map((r) => r.name)),
    ),
  ];

  const setTopology = (fn: (t: Topology) => Topology) =>
    setWork((w) => ({ ...w, topology: fn(w.topology) }));

  // Plays the run: each tick, every frame sent at that tick crosses its cable.
  useEffect(() => {
    if (!playing || !run) return;
    let raf = 0;
    let start: number | null = null;
    const step = (now: number) => {
      start ??= now - progress * SPEEDS[speed];
      const p = Math.min(1, (now - start) / SPEEDS[speed]);
      setProgress(p);
      if (p >= 1) {
        if (tick >= lastTick) {
          setPlaying(false);
          setSim(run.state);
          return;
        }
        setTick((t) => t + 1);
        setProgress(0);
        return;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // progress is read only to resume mid-tick after a pause.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, run, tick, speed, lastTick]);

  // Saves quietly whenever another task is completed, so progress isn't lost if the learner never presses save.
  const savedTasks = useRef(doneTasks);
  // Bumped by every save the learner asks for, so a quiet save that finishes later never hides its message.
  const manualSaves = useRef(0);
  const autosave = useRef<Promise<unknown> | null>(null);
  const autosavedAt = useRef(0);
  useEffect(() => {
    if (doneTasks <= savedTasks.current) return;
    const timer = setTimeout(() => {
      savedTasks.current = doneTasks;
      const asked = manualSaves.current;
      autosave.current = saveLab(slug, { topology, history }, answers).then(
        (r) => {
          autosavedAt.current = Date.now();
          autosave.current = null;
          if (asked === manualSaves.current && !("error" in r) && !r.saveError)
            setSaveMessage("Progress saved.");
        },
      );
    }, 1500);
    return () => clearTimeout(timer);
    // Only a new completed task triggers a save; the latest work is captured when it fires.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doneTasks]);

  useEffect(() => {
    logEnd.current?.scrollIntoView({ block: "nearest" });
  }, [tick, run]);

  const skipToEnd = () => {
    if (!run) return;
    setPlaying(false);
    setTick(lastTick);
    setProgress(1);
    setSim(run.state);
  };

  const stepOnce = () => {
    if (!run) return;
    setPlaying(false);
    if (progress < 1) setProgress(1);
    else if (tick < lastTick) {
      setTick(tick + 1);
      setProgress(1);
    }
    if (tick >= lastTick || (progress >= 1 && tick + 1 >= lastTick))
      setSim(run.state);
  };

  const sendPing = () => {
    const to = pingTo.trim();
    if (!pingFrom || !to) return;
    if (run && !finished) skipToEnd();
    const base = run && !finished ? run.state : sim;
    const result = runCommand(topology, base, pingFrom, to, command);
    const entry: Run =
      command === "ping" ? { from: pingFrom, to } : { from: pingFrom, to, command };
    setWork((w) => ({
      ...w,
      history: [...w.history, entry].slice(-40),
    }));
    setRun(result);
    setTab("log");
    setTick(0);
    if (result.events.length === 0 || prefersReducedMotion()) {
      setTick(result.events.reduce((m, e) => Math.max(m, e.tick), 0));
      setProgress(1);
      setPlaying(false);
      setSim(result.state);
    } else {
      setProgress(0);
      setPlaying(true);
    }
  };

  const select = (id: string | null) => {
    setNotice(null);
    if (mode !== "connect" || !id) {
      setSelected(id);
      if (id) setTab("device");
      return;
    }
    if (!connectFrom) {
      setConnectFrom(id);
      setNotice(`Now choose the device to cable ${byId(id)?.name} to.`);
      return;
    }
    if (connectFrom === id) {
      setConnectFrom(null);
      return;
    }
    const a = byId(connectFrom)!;
    const b = byId(id)!;
    const pa = freePort(topology, a);
    const pb = freePort(topology, b);
    if (!pa || !pb) {
      setNotice(
        `${(!pa ? a : b).name} has no free port. Unplug a cable first.`,
      );
      setConnectFrom(null);
      return;
    }
    const n =
      Math.max(
        0,
        ...topology.links.map((l) => Number(l.id.split("-")[1]) || 0),
      ) + 1;
    setTopology((t) => ({
      ...t,
      links: [
        ...t.links,
        {
          id: `l-${n}`,
          a: { device: a.id, iface: pa.name },
          b: { device: b.id, iface: pb.name },
        },
      ],
    }));
    setNotice(`Cabled ${a.name} ${pa.name} to ${b.name} ${pb.name}.`);
    setConnectFrom(null);
  };

  const flights: Flight[] =
    run && (playing || progress < 1)
      ? run.events
          .filter(
            (e): e is Extract<SimEvent, { kind: "frame" }> =>
              e.kind === "frame" && e.tick === tick,
          )
          .map((e, i) => ({
            id: `${tick}-${i}`,
            from: e.from.device,
            to: e.to.device,
            frame: e.frame,
            progress: progress < 1 ? easeInOut(progress) : 1,
          }))
      : [];
  const visibleLog = run ? run.events.filter((e) => e.tick <= tick) : [];

  const save = () =>
    startSaving(async () => {
      manualSaves.current += 1;
      setSaveMessage(null);
      // Wait out a quiet save in flight; the server accepts one save a second.
      if (autosave.current) await autosave.current;
      const wait = autosavedAt.current + 1100 - Date.now();
      if (wait > 0) await new Promise((done) => setTimeout(done, wait));
      const r = await saveLab(slug, { topology, history }, answers);
      if ("error" in r) {
        setSaveMessage(r.error);
        return;
      }
      setGraded(r);
      setSaveMessage(
        r.saveError ??
          (r.completed
            ? "Lab complete. Your work is saved."
            : "Saved. Finish the remaining items to complete the lab."),
      );
    });

  const sel = selected ? byId(selected) : undefined;

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
      <section
        className="panel flex flex-col overflow-hidden"
        aria-label="Network bench"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div
            role="radiogroup"
            aria-label="Tool"
            className="flex rounded-full border border-line-strong p-0.5"
          >
            {(["select", "connect"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={mode === m}
                onClick={() => {
                  setMode(m);
                  setConnectFrom(null);
                  setNotice(
                    m === "connect"
                      ? "Choose the first device to cable."
                      : null,
                  );
                }}
                className={`rounded-full px-3.5 py-1 text-sm font-medium transition-colors ${mode === m ? "bg-foreground text-accent-contrast" : "text-muted hover:text-foreground"}`}
              >
                {m === "select" ? "Select and move" : "Connect cable"}
              </button>
            ))}
          </div>
          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              sendPing();
            }}
          >
            <label htmlFor="command" className="sr-only">
              Command
            </label>
            <select
              id="command"
              value={command}
              onChange={(e) => setCommand(e.target.value as Command)}
              className="px-2.5 py-1.5 text-sm"
            >
              <option value="ping">Ping</option>
              <option value="traceroute">Traceroute</option>
            </select>
            <label htmlFor="ping-from" className="text-sm text-muted">
              from
            </label>
            <select
              id="ping-from"
              value={pingFrom}
              onChange={(e) => setPingFrom(e.target.value)}
              className="px-2.5 py-1.5 text-sm"
            >
              <option value="">Choose</option>
              {sources.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <label htmlFor="ping-to" className="text-sm text-muted">
              to
            </label>
            <input
              id="ping-to"
              list="ping-targets"
              value={pingTo}
              onChange={(e) => setPingTo(e.target.value)}
              placeholder="address or name"
              spellCheck={false}
              autoComplete="off"
              maxLength={63}
              className="w-44 px-2.5 py-1.5 font-mono text-sm"
            />
            <datalist id="ping-targets">
              {targets
                .filter((t) => t.d.id !== pingFrom)
                .map((t) => (
                  <option key={`${t.d.id}-${t.ip}`} value={t.ip}>
                    {t.d.name}
                  </option>
                ))}
              {knownNames.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={!pingFrom || !pingTo.trim()}
            >
              {command === "ping" ? "Send ping" : "Run traceroute"}
            </button>
          </form>
        </div>

        <p className="sr-only" aria-live="polite">
          {notice}
        </p>
        <div className="relative">
          <div className="overflow-x-auto">
            <Bench
              topology={topology}
              selected={selected}
              connectFrom={connectFrom}
              flights={flights}
              onSelect={select}
              onMove={(id, x, y) =>
                setTopology((t) => ({
                  ...t,
                  devices: t.devices.map((d) =>
                    d.id === id ? { ...d, x, y } : d,
                  ),
                }))
              }
              label={`${lab.title} network. Use Tab to reach a device, Enter to select it, and arrow keys to move it.`}
            />
          </div>
          {notice ? (
            <p
              className="glass pointer-events-none absolute left-4 top-4 max-w-[70%] rounded-full px-3.5 py-1.5 text-sm"
              aria-hidden="true"
            >
              {notice}
            </p>
          ) : null}
        </div>
        <Legend />
        {run?.trace && finished ? <TraceList trace={run.trace} /> : null}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
          {run ? (
            <p
              role="status"
              className={`flex items-center gap-2 text-sm ${!finished ? "text-muted" : run.ok ? "text-ok" : "text-danger"}`}
            >
              <span
                className={`led ${!finished ? "animate-led text-signal" : ""}`}
                aria-hidden="true"
              />
              {finished
                ? run.summary
                : `Step ${Math.min(tick + 1, lastTick + 1)} of ${lastTick + 1}`}
            </p>
          ) : (
            <p className="text-sm text-muted">
              Send a ping or run a traceroute to watch frames cross the
              network.
            </p>
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={!run || finished}
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? "Pause" : "Play"}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={!run || finished}
              onClick={stepOnce}
            >
              Step
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={!run || finished}
              onClick={skipToEnd}
            >
              Skip to end
            </button>
            <label htmlFor="speed" className="sr-only">
              Speed
            </label>
            <select
              id="speed"
              value={speed}
              onChange={(e) => setSpeed(e.target.value as keyof typeof SPEEDS)}
              className="px-2 py-1 text-sm"
            >
              <option value="slow">Slow</option>
              <option value="normal">Normal</option>
              <option value="fast">Fast</option>
            </select>
          </div>
        </div>
      </section>

      <aside className="panel flex flex-col gap-4 p-5" aria-label="Lab panel">
        <div
          role="tablist"
          aria-label="Lab panel"
          className="flex gap-1 border-b border-line"
        >
          {(
            [
              ["tasks", `Tasks ${doneTasks}/${lab.tasks.length}`],
              ["device", "Device"],
              ["log", "Wire log"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              id={`tab-${key}`}
              type="button"
              role="tab"
              aria-selected={tab === key}
              aria-controls={`panel-${key}`}
              onClick={() => setTab(key)}
              className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors ${tab === key ? "border-accent text-foreground" : "border-transparent text-muted hover:text-foreground"}`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "tasks" ? (
          <div
            id="panel-tasks"
            role="tabpanel"
            aria-labelledby="tab-tasks"
            className="flex flex-col gap-5"
          >
            <ol className="flex flex-col gap-3">
              {lab.tasks.map((t, i) => {
                const r = tasks[t.id];
                return (
                  <li
                    key={t.id}
                    className={`flex gap-3 rounded-xl border p-3 ${r.ok ? "border-ok/40 bg-ok/5" : "border-line"}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${r.ok ? "border-ok bg-ok text-accent-contrast" : "border-line-strong text-muted"}`}
                    >
                      {r.ok ? "✓" : i + 1}
                    </span>
                    <div className="flex flex-col gap-1">
                      <p className="font-medium">
                        {t.title}
                        <span className="sr-only">
                          {r.ok ? " (done)" : " (not done yet)"}
                        </span>
                      </p>
                      <p className="text-sm text-muted">
                        {r.ok
                          ? t.detail
                          : r.hint === "Done."
                            ? t.detail
                            : `${t.detail} ${r.hint}`}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>

            <section className="flex flex-col gap-4 border-t border-line pt-4">
              <h3 className="font-semibold">Check your understanding</h3>
              {lab.questions.map((q) => {
                const g = graded?.questions[q.id];
                return (
                  <fieldset key={q.id} className="flex flex-col gap-2">
                    <legend className="mb-1 text-sm font-medium">
                      {q.prompt}
                    </legend>
                    {q.choices.map((c, i) => (
                      <label
                        key={i}
                        className="flex cursor-pointer items-start gap-2 text-sm"
                      >
                        <input
                          type="radio"
                          name={q.id}
                          className="mt-1"
                          checked={answers[q.id] === i}
                          onChange={() => {
                            setAnswers((a) => ({ ...a, [q.id]: i }));
                            setGraded((gr) => {
                              if (!gr) return gr;
                              const rest = { ...gr.questions };
                              delete rest[q.id];
                              return { ...gr, questions: rest };
                            });
                          }}
                        />
                        <span>{c}</span>
                      </label>
                    ))}
                    {g ? (
                      <p
                        className={`rounded-lg border px-3 py-2 text-sm ${g.correct ? "border-ok/40 bg-ok/10" : "border-danger/40 bg-danger/10"}`}
                      >
                        <span className="font-medium">
                          {g.correct ? "Correct. " : "Not quite. "}
                        </span>
                        {g.explanation}
                      </p>
                    ) : null}
                  </fieldset>
                );
              })}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={save}
                  disabled={saving}
                >
                  {saving ? "Checking…" : "Check answers and save"}
                </button>
                {confirmReset ? (
                  <button
                    type="button"
                    className="btn btn-ghost text-danger"
                    onClick={() => {
                      setWork({ topology: lab.start(), history: [] });
                      setSim({ mac: {}, arp: {} });
                      setRun(null);
                      setSelected(null);
                      setConfirmReset(false);
                      setNotice("The lab is back to its starting network.");
                    }}
                  >
                    Confirm reset
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => setConfirmReset(true)}
                  >
                    Reset lab
                  </button>
                )}
              </div>
              {saveMessage ? (
                <p
                  role="status"
                  className={`text-sm ${graded?.completed ? "text-ok" : "text-muted"}`}
                >
                  {saveMessage}
                </p>
              ) : null}
            </section>
          </div>
        ) : null}

        {tab === "device" ? (
          <div id="panel-device" role="tabpanel" aria-labelledby="tab-device">
            {sel ? (
              <Inspector
                key={sel.id}
                topology={topology}
                device={sel}
                locked={lab.locked.includes(sel.name)}
                addressesLocked={(lab.lockedAddresses ?? []).includes(
                  sel.name,
                )}
                state={sim}
                onUpdate={(d: Device) =>
                  setTopology((t) => ({
                    ...t,
                    devices: t.devices.map((x) => (x.id === d.id ? d : x)),
                  }))
                }
                onUnplug={(id) =>
                  setTopology((t) => ({
                    ...t,
                    links: t.links.filter((l) => l.id !== id),
                  }))
                }
              />
            ) : (
              <p className="text-sm text-muted">
                Select a device on the bench to set its addresses and see its
                tables.
              </p>
            )}
          </div>
        ) : null}

        {tab === "log" ? (
          <div
            id="panel-log"
            role="tabpanel"
            aria-labelledby="tab-log"
            className="flex flex-col gap-2"
          >
            {!run ? (
              <p className="text-sm text-muted">
                Every frame and every decision of your next ping will be listed
                here, in order.
              </p>
            ) : (
              <ol
                className="flex max-h-[34rem] flex-col gap-1.5 overflow-y-auto pr-1 text-sm"
                aria-live="polite"
              >
                {visibleLog.map((e, i) =>
                  e.kind === "frame" ? (
                    <li
                      key={i}
                      className="flex gap-2.5 rounded-lg bg-surface-2 px-2.5 py-1.5"
                    >
                      <span
                        className="mt-1.5 size-2.5 shrink-0 rounded-full"
                        style={{ background: frameColour(e.frame) }}
                        aria-hidden="true"
                      />
                      <span className="flex flex-col">
                        <span className="font-mono text-[0.8rem]">
                          {e.label}
                        </span>
                        <span className="text-xs text-muted">
                          {byId(e.from.device)?.name} {e.from.iface} to{" "}
                          {byId(e.to.device)?.name} {e.to.iface}
                        </span>
                      </span>
                    </li>
                  ) : (
                    <li
                      key={i}
                      className={`px-2.5 py-0.5 ${e.tone === "ok" ? "text-ok" : e.tone === "error" ? "text-danger" : e.tone === "warn" ? "text-signal" : "text-muted"}`}
                    >
                      {e.text}
                    </li>
                  ),
                )}
                <li ref={logEnd} aria-hidden="true" />
              </ol>
            )}
          </div>
        ) : null}
      </aside>
    </div>
  );
}

const easeInOut = (t: number) =>
  t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;

function Legend() {
  const items = [
    ["var(--signal)", "ARP"],
    ["var(--accent)", "Echo request"],
    ["var(--ok)", "Echo reply"],
    ["var(--danger)", "ICMP error"],
    ["var(--cyan)", "DNS"],
  ];
  return (
    <ul
      className="flex flex-wrap justify-end gap-x-4 gap-y-1 px-4 pb-3 text-xs text-muted"
      aria-label="Packet colours"
    >
      {items.map(([c, l]) => (
        <li key={l} className="flex items-center gap-1.5">
          <span
            className="size-2.5 rounded-full"
            style={{ background: c }}
            aria-hidden="true"
          />
          {l}
        </li>
      ))}
    </ul>
  );
}

/** Traceroute's answers, one row per TTL, the way a terminal prints them. */
function TraceList({ trace }: { trace: NonNullable<PingResult["trace"]> }) {
  return (
    <section
      className="mx-4 mb-3 rounded-xl border border-line bg-surface-2 px-4 py-3"
      aria-label="Traceroute result"
    >
      <h4 className="mb-2 text-sm font-medium">Traceroute</h4>
      <ol className="flex flex-col gap-0.5 font-mono text-[0.8rem]">
        {trace.map((h) => (
          <li key={h.ttl} className="flex gap-4">
            <span className="w-5 text-right text-muted">{h.ttl}</span>
            {h.address ? (
              <span>
                {h.address}
                {h.device ? (
                  <span className="text-muted"> ({h.device})</span>
                ) : null}
              </span>
            ) : (
              <span className="text-muted">* no answer</span>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
