"use client";

import { useState } from "react";

/**
 * "A TCP conversation, one segment at a time": the lesson's three booking-app tickets as ladder diagrams.
 * The staff office connects, uploads a 5,000-byte form and closes (RFC 9293); the library gets a reset
 * because nothing is listening; the science block's SYNs vanish at a firewall and the client retries with
 * a doubling timer (RFC 6298) until it gives up. A switch loses one data segment so you can watch
 * duplicate ACKs trigger a fast retransmit (RFC 5681).
 */

export type Scenario = "staff" | "library" | "science";

export type Segment = {
  dir: "out" | "back";
  flags: string;
  seq?: number;
  ack?: number;
  len?: number;
  fate: "ok" | "lost" | "dropped";
  at?: string;
  tag?: string;
  client: string;
  server: string;
  note: string;
};

export const SERVER = "10.20.5.90";

export const CLIENTS: Record<Scenario, { label: string; ip: string; port: number; dport: number }> = {
  staff: { label: "Staff office", ip: "10.1.20.15", port: 50322, dport: 443 },
  library: { label: "Library", ip: "10.12.3.41", port: 50514, dport: 8443 },
  science: {
    label: "Science block",
    ip: "10.30.9.14",
    port: 41876,
    dport: 443,
  },
};

const C_ISN = 1000;
const S_ISN = 5000;
const MSS = 1000; // kept round so the arithmetic is easy; a real Ethernet MSS is usually 1,460
const UPLOAD = 5; // segments in the upload

export function tcpScript(
  scenario: Scenario,
  { lose = false, fixed = false }: { lose?: boolean; fixed?: boolean } = {},
): Segment[] {
  const syn: Segment = {
    dir: "out",
    flags: "SYN",
    seq: C_ISN,
    fate: "ok",
    client: "SYN-SENT",
    server: "SYN-RECEIVED",
    note: `The PC picks a starting sequence number (${C_ISN} here; real ones are random) and asks to open a connection.`,
  };

  if (scenario === "library" && !fixed)
    return [
      {
        ...syn,
        server: "CLOSED",
        note: `The library's shortcut still points at port 8443, the test copy that was switched off on Friday. The SYN reaches ${SERVER}, but nothing is listening on 8443.`,
      },
      {
        dir: "back",
        flags: "RST, ACK",
        seq: 0,
        ack: C_ISN + 1,
        fate: "ok",
        client: "CLOSED",
        server: "CLOSED",
        note: `The server's TCP answers at once with a reset. The browser reports "connection refused" (ECONNREFUSED) within milliseconds: the host is up, but no program has that port open.`,
      },
    ];

  if (scenario === "science" && !fixed) {
    const waits = [0, 1, 3, 7, 15, 31, 63];
    const out: Segment[] = waits.map((t, i) => ({
      ...syn,
      fate: "dropped",
      at: `${t} s`,
      tag: i ? `retry ${i}` : "dropped at firewall",
      server: "LISTEN",
      note:
        i === 0
          ? "The SYN leaves the science block, but the firewall in front of the server has no rule for 10.30.8.0/22 and silently drops it. No reply, no error."
          : `No answer after ${waits[i] - waits[i - 1]} s, so the PC sends the SYN again and doubles its wait. Every copy dies at the firewall.`,
    }));
    out[out.length - 1].note += " That was the last try Linux makes by default (six retries).";
    return [
      ...out,
      {
        dir: "out",
        flags: "(gives up)",
        fate: "ok",
        at: "127 s",
        client: "CLOSED",
        server: "LISTEN",
        note: `After waiting 64 s more, the PC gives up and the browser reports "connection timed out" (ETIMEDOUT). A slow failure with no reply points at something dropping packets on the way.`,
      },
    ];
  }

  const s: Segment[] = [
    { ...syn, client: "SYN-SENT", server: "SYN-RECEIVED" },
    {
      dir: "back",
      flags: "SYN, ACK",
      seq: S_ISN,
      ack: C_ISN + 1,
      fate: "ok",
      client: "ESTABLISHED",
      server: "SYN-RECEIVED",
      note: `The server picks its own starting number (${S_ISN}) and acknowledges the PC's: ack=${C_ISN + 1} means "I got your SYN, send byte ${C_ISN + 1} next". A SYN counts as one byte.`,
    },
    {
      dir: "out",
      flags: "ACK",
      seq: C_ISN + 1,
      ack: S_ISN + 1,
      fate: "ok",
      client: "ESTABLISHED",
      server: "ESTABLISHED",
      note: `The PC acknowledges the server's SYN with ack=${S_ISN + 1}. Three segments, and both sides agree on where each byte stream starts.`,
    },
  ];

  if (scenario !== "staff") {
    s[0] = {
      ...s[0],
      note:
        scenario === "library"
          ? "Efua pushed a new shortcut to the library PCs: https://10.20.5.90, which means port 443. This time the SYN goes to the port the booking app really listens on."
          : "Efua added a firewall rule allowing 10.30.8.0/22 to 10.20.5.90 on TCP port 443. This time the SYN gets through the firewall.",
    };
    s[2] = {
      ...s[2],
      note: `${s[2].note} The booking page loads, and ticket ${scenario === "library" ? 4519 : 4521} is closed.`,
    };
    return s;
  }

  const est = { client: "ESTABLISHED", server: "ESTABLISHED" };
  const data = (i: number, fate: Segment["fate"] = "ok", note = ""): Segment => ({
    dir: "out",
    flags: "data",
    seq: C_ISN + 1 + i * MSS,
    ack: S_ISN + 1,
    len: MSS,
    fate,
    ...est,
    note: note || `Upload part ${i + 1} of ${UPLOAD}: bytes ${C_ISN + 1 + i * MSS} to ${C_ISN + (i + 1) * MSS}.`,
  });
  const ackTo = (n: number, note: string): Segment => ({
    dir: "back",
    flags: "ACK",
    seq: S_ISN + 1,
    ack: n,
    fate: "ok",
    ...est,
    note,
  });
  const end = C_ISN + 1 + UPLOAD * MSS;

  if (!lose) {
    s.push(
      data(0),
      data(1),
      ackTo(
        C_ISN + 1 + 2 * MSS,
        `One ACK covers both segments: ack=${C_ISN + 1 + 2 * MSS} means "everything before byte ${C_ISN + 1 + 2 * MSS} arrived". Receivers usually ACK every second segment.`,
      ),
      data(2),
      data(3),
      ackTo(C_ISN + 1 + 4 * MSS, `Another cumulative ACK, for parts 3 and 4.`),
      data(4),
      ackTo(end, `All ${UPLOAD * MSS} bytes are in. Nothing had to be sent twice.`),
    );
  } else {
    const missing = C_ISN + 1 + MSS;
    s.push(
      data(0),
      ackTo(missing, `The server acknowledges part 1. (Here it ACKs every segment so you can see each one.)`),
      {
        ...data(1, "lost", `Part 2 (bytes ${missing} onwards) is lost on the way, perhaps dropped by a busy switch.`),
        tag: "lost",
      },
      data(2),
      {
        ...ackTo(
          missing,
          `Part 3 arrives, but there is a gap before it. The server keeps part 3 and repeats ack=${missing}: "I'm still waiting for byte ${missing}". This is duplicate ACK number 1.`,
        ),
        tag: "duplicate 1",
      },
      data(3),
      {
        ...ackTo(missing, `Duplicate ACK number 2. The PC doesn't know yet whether part 2 is lost or just late.`),
        tag: "duplicate 2",
      },
      data(4),
      {
        ...ackTo(missing, `Duplicate ACK number 3. Three duplicates are the signal: part 2 is almost certainly lost.`),
        tag: "duplicate 3",
      },
      {
        ...data(
          1,
          "ok",
          `Fast retransmit: the PC resends part 2 straight away instead of waiting for its timer. It also halves its sending rate, because loss usually means congestion.`,
        ),
        tag: "resent",
      },
      ackTo(
        end,
        `The gap is filled, and the server held on to parts 3 to 5, so one cumulative ACK (ack=${end}) covers everything. Only one segment was sent twice.`,
      ),
    );
  }

  const reply = 300;
  s.push(
    {
      dir: "back",
      flags: "data",
      seq: S_ISN + 1,
      ack: end,
      len: reply,
      fate: "ok",
      ...est,
      note: `The server answers "booking saved": ${reply} bytes in its own byte stream, starting at ${S_ISN + 1}.`,
    },
    {
      dir: "out",
      flags: "ACK",
      seq: end,
      ack: S_ISN + 1 + reply,
      fate: "ok",
      ...est,
      note: `The PC acknowledges the reply.`,
    },
    {
      dir: "out",
      flags: "FIN, ACK",
      seq: end,
      ack: S_ISN + 1 + reply,
      fate: "ok",
      client: "FIN-WAIT-1",
      server: "CLOSE-WAIT",
      note: `The PC has nothing more to send, so it sends FIN. Like SYN, a FIN uses up one sequence number.`,
    },
    {
      dir: "back",
      flags: "FIN, ACK",
      seq: S_ISN + 1 + reply,
      ack: end + 1,
      fate: "ok",
      client: "TIME-WAIT",
      server: "LAST-ACK",
      note: `The server acknowledges the FIN and sends its own in the same segment.`,
    },
    {
      dir: "out",
      flags: "ACK",
      seq: end + 1,
      ack: S_ISN + 2 + reply,
      fate: "ok",
      client: "TIME-WAIT",
      server: "CLOSED",
      note: `The last ACK. The server forgets the connection; the PC waits in TIME-WAIT for a while in case that ACK gets lost and the FIN comes again.`,
    },
  );
  return s;
}

const fmt = (s: Segment) =>
  [s.seq !== undefined ? `seq=${s.seq}` : "", s.ack !== undefined ? `ack=${s.ack}` : "", s.len ? `len=${s.len}` : ""]
    .filter(Boolean)
    .join(" ");

const tone = (s: Segment) =>
  s.fate !== "ok"
    ? "text-danger"
    : s.flags.startsWith("RST")
      ? "text-danger"
      : s.flags.includes("SYN")
        ? "text-cyan"
        : s.flags.includes("FIN")
          ? "text-magenta"
          : s.flags === "data"
            ? "text-accent-strong"
            : s.flags === "ACK"
              ? "text-ok"
              : "text-muted";

function Row({ s, active, timed, onSelect }: { s: Segment; active: boolean; timed: boolean; onSelect: () => void }) {
  const out = s.dir === "out";
  const cut = s.fate !== "ok";
  const silent = s.flags.startsWith("(");
  return (
    <li>
      <button
        type="button"
        aria-pressed={active}
        onClick={onSelect}
        className={`grid w-full cursor-pointer ${timed ? "grid-cols-[3.25rem_1fr]" : "grid-cols-1"} items-center gap-2 rounded-md px-1 py-1 text-left transition-colors hover:bg-white/[0.03] focus-visible:outline-2 focus-visible:outline-accent ${active ? "bg-white/[0.06]" : ""}`}
      >
        {timed ? <span className="text-right font-mono text-xs text-muted tabular-nums">{s.at ?? ""}</span> : null}
        <span className={`flex flex-col gap-1 ${tone(s)}`}>
          <span className={`flex flex-wrap items-baseline gap-x-2 text-sm ${out ? "" : "flex-row-reverse text-right"}`}>
            <span className="font-semibold whitespace-nowrap">{s.flags}</span>
            <span className="font-mono text-xs whitespace-nowrap text-muted">{fmt(s)}</span>
            {s.tag ? (
              <span className="rounded-full border border-current px-1.5 text-xs leading-5 whitespace-nowrap">
                {s.tag}
              </span>
            ) : null}
          </span>
          {silent ? null : (
            <span className="relative block h-3" aria-hidden="true">
              <span
                className={`absolute top-1/2 block h-0.5 -translate-y-1/2 bg-current ${cut ? "opacity-60" : ""}`}
                style={
                  out
                    ? { left: 0, width: cut ? "55%" : "calc(100% - 6px)" }
                    : { right: 0, width: cut ? "55%" : "calc(100% - 6px)" }
                }
              />
              {cut ? (
                <span
                  className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 text-lg leading-none font-bold"
                  style={{ left: out ? "55%" : "45%" }}
                >
                  ×
                </span>
              ) : (
                <span
                  className={`absolute top-1/2 size-0 -translate-y-1/2 border-y-[6px] border-y-transparent ${out ? "right-0 border-l-[8px] border-l-current" : "left-0 border-r-[8px] border-r-current"}`}
                />
              )}
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

export function TcpHandshakeSim() {
  const [scenario, setScenario] = useState<Scenario>("staff");
  const [lose, setLose] = useState(false);
  const [fixed, setFixed] = useState(false);
  const [shown, setShownRaw] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const script = tcpScript(scenario, { lose, fixed });
  const done = shown >= script.length;
  const setShown = (n: number | ((n: number) => number)) => {
    setShownRaw(n);
    setPicked(null);
  };
  const at = picked ?? shown - 1;
  const last = at >= 0 ? script[at] : null;
  const client = CLIENTS[scenario];
  const timed = script.some((x) => x.at);

  const port = scenario === "library" && fixed ? 443 : client.dport;
  const pick = (s: Scenario) => {
    setScenario(s);
    setFixed(false);
    setShown(0);
  };

  return (
    <figure
      className="panel my-1 flex flex-col overflow-hidden"
      aria-label="Simulation: a TCP conversation, one segment at a time"
    >
      <figcaption className="flex items-center gap-2 border-b border-line px-4 py-2.5 text-sm text-muted">
        <span className="led animate-led text-ok" aria-hidden="true" />
        Simulator: a TCP conversation, one segment at a time
      </figcaption>

      <div className="flex flex-col gap-5 px-4 py-5">
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">Who is booking?</span>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(CLIENTS) as Scenario[]).map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={scenario === k}
                className={`btn btn-ghost btn-sm ${scenario === k ? "border-accent/60 text-accent-strong" : ""}`}
                onClick={() => pick(k)}
              >
                {CLIENTS[k].label}
              </button>
            ))}
          </div>
        </div>

        {scenario === "staff" ? (
          <button
            type="button"
            role="switch"
            aria-checked={lose}
            className={`btn btn-ghost btn-sm h-auto self-start py-2 text-left whitespace-normal ${lose ? "border-signal/60 text-signal" : ""}`}
            onClick={() => {
              setLose(!lose);
              setShown(0);
            }}
          >
            <span
              className={`inline-block size-2.5 shrink-0 rounded-full ${lose ? "bg-signal" : "bg-line-strong"}`}
              aria-hidden="true"
            />
            Lose upload part 2 on the way: {lose ? "yes" : "no"}
          </button>
        ) : (
          <button
            type="button"
            role="switch"
            aria-checked={fixed}
            className={`btn btn-ghost btn-sm h-auto self-start py-2 text-left whitespace-normal ${fixed ? "border-ok/60 text-ok" : ""}`}
            onClick={() => {
              setFixed(!fixed);
              setShown(0);
            }}
          >
            <span
              className={`inline-block size-2.5 shrink-0 rounded-full ${fixed ? "bg-ok" : "bg-line-strong"}`}
              aria-hidden="true"
            />
            {scenario === "library"
              ? `Efua's fix, shortcut uses port 443: ${fixed ? "applied" : "not yet"}`
              : `Efua's fix, firewall allows 10.30.8.0/22: ${fixed ? "applied" : "not yet"}`}
          </button>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setShown((n) => n + 1)}
            disabled={done}
          >
            {done ? "Conversation over" : shown ? "Send the next segment" : "Send the first segment"}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setShown(script.length)}
            disabled={done}
          >
            Show the whole conversation
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShown(0)} disabled={!shown}>
            Start again
          </button>
        </div>

        <div className="rounded-lg border border-line bg-black/30 p-3">
          <div
            className={`grid gap-2 border-b border-line pb-2 text-sm ${timed ? "grid-cols-[3.25rem_1fr]" : "grid-cols-1"}`}
          >
            {timed ? <span className="self-end text-right font-mono text-xs text-muted">time</span> : null}
            <div className="flex justify-between gap-3">
              <div>
                <div className="font-semibold text-blue">{client.label} PC</div>
                <div className="font-mono text-xs text-muted">
                  {client.ip}:{client.port}
                </div>
                <div className="mt-1 text-xs text-muted">
                  state <span className="font-mono text-foreground">{last?.client ?? "CLOSED"}</span>
                </div>
              </div>
              <div className="text-right">
                <div className="font-semibold text-magenta">Booking server</div>
                <div className="font-mono text-xs text-muted">
                  {SERVER}:{port}
                </div>
                <div className="mt-1 text-xs text-muted">
                  state{" "}
                  <span className="font-mono text-foreground">
                    {last?.server ?? (port === 443 ? "LISTEN" : "CLOSED")}
                  </span>
                </div>
              </div>
            </div>
          </div>
          <ol
            className="m-0 flex list-none flex-col gap-0.5 p-0 pt-2"
            aria-label="Segments sent so far. Select one to read about it."
          >
            {script.slice(0, shown).map((s, i) => (
              <Row key={i} s={s} active={i === at} timed={timed} onSelect={() => setPicked(i)} />
            ))}
            {!shown ? (
              <li className="py-3 text-center text-sm text-muted">
                Nothing sent yet.{" "}
                {port !== 443
                  ? "The server is up, but nothing listens on port 8443."
                  : "The booking app is listening on port 443."}
              </li>
            ) : null}
          </ol>
        </div>

        <p
          role="status"
          aria-atomic="true"
          className={`m-0 border-l-2 pl-3 ${!last ? "border-line" : last.fate !== "ok" || last.flags.startsWith("RST") || last.flags.startsWith("(") ? "border-danger" : "border-accent"}`}
        >
          {last ? (
            <span className="mb-1 block text-sm text-muted">
              Segment {at + 1} of {script.length}: {last.flags}
              {last.tag ? ` (${last.tag})` : ""}
            </span>
          ) : null}
          {last ? last.note : "Pick who is booking, then send the first segment."}
          {shown > 1 ? (
            <span className="mt-1 block text-sm text-muted">Select any segment above to read about it again.</span>
          ) : null}
        </p>
      </div>
    </figure>
  );
}
