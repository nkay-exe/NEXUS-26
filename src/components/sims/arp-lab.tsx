"use client";

import { useId, useReducer } from "react";
import { ARP_VIEWBOX, ArpScene, type ArpSceneMode } from "@/components/diagrams/arp";

/**
 * "ARP on the lab network": send traffic from one PC, watch its ARP cache fill (RFC 826), then let a
 * student PC send a forged reply and see the cache poisoned, unless the switch runs dynamic ARP
 * inspection. Addresses are from the documentation ranges (RFC 5737, RFC 9542).
 */

type Host = { name: string; ip: string; mac: string };

export const HOSTS: Record<"me" | "gateway" | "peer" | "rogue", Host> = {
  me: { name: "Your PC", ip: "10.8.0.10", mac: "00:00:5e:00:53:0a" },
  gateway: { name: "Gateway", ip: "10.8.0.1", mac: "00:00:5e:00:53:01" },
  peer: { name: "Printer", ip: "10.8.0.20", mac: "00:00:5e:00:53:14" },
  rogue: { name: "Student PC .77", ip: "10.8.0.77", mac: "00:00:5e:00:53:66" },
};

const REMOTE = "203.0.113.80"; // a web server on another network

type Kind = "broadcast" | "unicast" | "dropped" | "intercepted" | "note";
export type LogEntry = { kind: Kind; text: string };
export type ArpState = { cache: Record<string, string>; log: LogEntry[]; dai: boolean; scene: ArpSceneMode };
export type ArpAction = { type: "send"; to: "peer" | "remote" } | { type: "spoof" } | { type: "clear" } | { type: "dai" };

const owner = (mac: string) => Object.values(HOSTS).find((h) => h.mac === mac);
const sameSubnet24 = (a: string, b: string) => a.split(".").slice(0, 3).join(".") === b.split(".").slice(0, 3).join(".");

export const initialArp: ArpState = { cache: {}, log: [], dai: false, scene: "idle" };

export function arpReducer(state: ArpState, action: ArpAction): ArpState {
  const { me, gateway, rogue } = HOSTS;
  if (action.type === "clear") return { ...state, cache: {}, scene: "idle", log: [{ kind: "note", text: "Cache cleared. Your PC has forgotten every MAC address." }] };
  if (action.type === "dai") {
    const dai = !state.dai;
    return {
      ...state,
      dai,
      scene: "idle",
      log: [{ kind: "note", text: dai ? "Dynamic ARP inspection is on: the switch checks every ARP message against its DHCP snooping table." : "Dynamic ARP inspection is off: the switch forwards any ARP message." }],
    };
  }
  if (action.type === "spoof") {
    const lie: LogEntry = { kind: "unicast", text: `${rogue.name} → Your PC: ARP reply "${gateway.ip} is at ${rogue.mac}". Nobody asked.` };
    if (state.dai)
      return {
        ...state,
        scene: "blocked",
        log: [lie, { kind: "dropped", text: `Switch drops it: DHCP snooping says ${gateway.ip} belongs to ${gateway.mac}, not ${rogue.mac}.` }],
      };
    return {
      ...state,
      cache: { ...state.cache, [gateway.ip]: rogue.mac },
      scene: "lie",
      log: [lie, { kind: "note", text: `Your PC believes it and overwrites its cache. ARP has no way to check who is telling the truth.` }],
    };
  }
  // Sending: decide the next hop first (RFC 1122, 3.3.1), then ARP for the next hop only.
  const dest = action.to === "peer" ? HOSTS.peer.ip : REMOTE;
  const local = sameSubnet24(me.ip, dest);
  const hop = local ? HOSTS.peer : gateway;
  const log: LogEntry[] = [
    {
      kind: "note",
      text: local
        ? `${dest} is on your subnet (10.8.0.0/24), so you deliver it directly.`
        : `${dest} is on another network, so the next hop is your gateway, ${gateway.ip}.`,
    },
  ];
  const cache = { ...state.cache };
  const asked = !cache[hop.ip];
  if (asked) {
    log.push({ kind: "broadcast", text: `Your PC → everyone (ff:ff:ff:ff:ff:ff): "Who has ${hop.ip}? Tell ${me.ip}."` });
    log.push({ kind: "unicast", text: `${hop.name} → Your PC: "${hop.ip} is at ${hop.mac}."` });
    cache[hop.ip] = hop.mac;
  } else {
    log.push({ kind: "note", text: `Cache hit: ${hop.ip} is at ${cache[hop.ip]}. No ARP needed.` });
  }
  const mac = cache[hop.ip];
  const who = owner(mac);
  if (who && who.mac !== hop.mac) {
    log.push({ kind: "unicast", text: `Frame for ${dest} goes to ${mac}: that's ${who.name}, not the ${hop.name.toLowerCase()}.` });
    log.push({ kind: "intercepted", text: `${who.name} reads your traffic, then passes it on to the real gateway so you don't notice. Man in the middle.` });
  } else {
    log.push({ kind: "unicast", text: `Frame to ${mac} (IP destination ${dest}) delivered to the ${hop.name.toLowerCase()}.` });
  }
  const intercepted = Boolean(who && who.mac !== hop.mac);
  const scene: ArpSceneMode = intercepted ? "intercepted" : asked && !local ? "exchange" : local ? "local" : "to-gateway";
  return { ...state, cache, log, scene };
}

const CHIP: Record<Kind, string> = {
  broadcast: "border-signal/50 text-signal",
  unicast: "border-accent/50 text-accent-strong",
  dropped: "border-danger/50 text-danger",
  intercepted: "border-danger/50 text-danger",
  note: "border-line-strong text-muted",
};

export function ArpLabSim() {
  const [state, dispatch] = useReducer(arpReducer, initialArp);
  const id = useId();
  const poisoned = state.cache[HOSTS.gateway.ip] === HOSTS.rogue.mac;
  const rows = Object.entries(state.cache).sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true }));

  return (
    <figure className="panel my-1 flex flex-col overflow-hidden" aria-label="Simulation: ARP on the lab network">
      <figcaption className="flex items-center gap-2 border-b border-line px-4 py-2.5 text-sm text-muted">
        <span className="led animate-led text-ok" aria-hidden="true" />
        Simulator: ARP on the lab network
      </figcaption>

      <div className="flex flex-col gap-5 px-4 py-5">
        <p className="text-sm text-muted">
          You are <span className="font-mono text-foreground">10.8.0.10/24</span>, gateway <span className="font-mono text-foreground">10.8.0.1</span>. Send
          something, then try the attack.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:gap-x-8">
          <div role="group" aria-labelledby={`${id}-send`} className="flex flex-col gap-1.5">
            <span id={`${id}-send`} className="text-xs text-muted">
              Send from your PC
            </span>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => dispatch({ type: "send", to: "peer" })}>
                Print to 10.8.0.20
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => dispatch({ type: "send", to: "remote" })}>
                Open a website ({REMOTE})
              </button>
            </div>
          </div>
          <div role="group" aria-labelledby={`${id}-attack`} className="flex flex-col gap-1.5">
            <span id={`${id}-attack`} className="text-xs text-muted">
              Attack and defend
            </span>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-ghost btn-sm border-danger/50 text-danger" onClick={() => dispatch({ type: "spoof" })}>
                Student PC sends a fake reply
              </button>
              <button
                type="button"
                role="switch"
                aria-checked={state.dai}
                className={`btn btn-ghost btn-sm ${state.dai ? "border-ok/60 text-ok" : ""}`}
                onClick={() => dispatch({ type: "dai" })}
              >
                <span className={`inline-block size-2.5 rounded-full ${state.dai ? "bg-ok" : "bg-line-strong"}`} aria-hidden="true" />
                Dynamic ARP inspection: {state.dai ? "on" : "off"}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => dispatch({ type: "clear" })}>
                Clear your ARP cache
              </button>
            </div>
          </div>
        </div>

        <svg viewBox={ARP_VIEWBOX} aria-hidden="true" className="mx-auto hidden sm:block w-full max-w-lg">
          <ArpScene mode={state.scene} />
        </svg>

        <div className="grid gap-6 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
          <div className="flex flex-col gap-2 rounded-lg border border-line p-3">
            <span className="text-sm font-medium">Your ARP cache</span>
            {rows.length ? (
              <table className="w-full font-mono text-sm">
                <tbody>
                  {rows.map(([ip, mac]) => (
                    <tr key={ip} className={poisoned && ip === HOSTS.gateway.ip ? "text-danger" : ""}>
                      <td className="py-1 pr-3">{ip}</td>
                      <td className="py-1">{mac}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-sm text-muted">Empty. Send something to fill it.</p>
            )}
            {poisoned ? (
              <p className="border-l-2 border-danger pl-3 text-sm">
                Your gateway entry now holds {HOSTS.rogue.mac}, which is the student PC&apos;s MAC. On a machine that has talked to both, <code>arp -a</code> shows one MAC
                against two IP addresses, one of them the gateway: the signature of ARP spoofing.
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-2 rounded-lg border border-line p-3">
            <span className="text-sm font-medium">What happened</span>
            <ol aria-live="polite" className="flex flex-col gap-2 text-sm">
              {state.log.length ? (
                state.log.map((e, i) => (
                  <li key={`${i}-${e.text}`} className="flex items-start gap-2">
                    <span className={`mt-0.5 shrink-0 rounded border px-1.5 py-px font-mono text-xs ${CHIP[e.kind]}`}>{e.kind}</span>
                    <span>{e.text}</span>
                  </li>
                ))
              ) : (
                <li className="text-muted">Nothing yet.</li>
              )}
            </ol>
          </div>
        </div>
      </div>
    </figure>
  );
}
