import { maskFor, subnetInfo, toIPv4 } from "@/modules/labs/subnet";
import { Block, Tag, UNIT, iso, onGround } from "./iso";

/**
 * An IPv4 address as 32 isometric cubes, one row per octet. Network bits stand on a step; host bits
 * drop to the floor of their row's tray. Used as the lesson's large diagram and, live, inside the
 * "find the network" simulator, so moving the prefix visibly drops or lifts one cube at a time.
 */

const W = 0.78; // one bit along x
const ROW = 1.55; // one octet along y
const LIFT = 0.55; // how far network bits stand above host bits
const H = 0.38; // cube height
const TRAY = 0.12;

export const ADDRESS_VIEWBOX = "-172 -96 384 320";

export function AddressCubes({ value, prefix }: { value: number; prefix: number }) {
  const octets = [value >>> 24, (value >>> 16) & 255, (value >>> 8) & 255, value & 255];
  const info = subnetInfo(`${toIPv4(value)}/${prefix}`);
  const cells = octets.flatMap((o, r) =>
    o
      .toString(2)
      .padStart(8, "0")
      .split("")
      .map((bit, c) => ({ bit, r, c, n: r * 8 + c })),
  );
  const network = toIPv4((value & maskFor(prefix)) >>> 0);
  const hostBits = 32 - prefix;
  const [nx, ny] = iso([0, 0, TRAY + LIFT + H]);
  const [hx, hy] = iso([8 * W, 3 * ROW + 0.55, TRAY + H]);
  return (
    <g>
      {octets.map((_, r) => (
        <Block key={`t${r}`} at={[-0.1, r * ROW - 0.1, 0]} size={[8 * W + 0.1, 1.3, TRAY]} tint="var(--line-strong)" strength={0.5} />
      ))}
      {cells.map(({ bit, r, c, n }) => {
        const host = n >= prefix;
        return (
          <g
            key={n}
            style={{ transform: `translateY(${host ? 0 : -LIFT * UNIT}px)` }}
            className="motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out"
          >
            <Block at={[c * W, r * ROW, TRAY]} size={[W - 0.1, 1.1, H]} tint={host ? "var(--cyan)" : "var(--accent)"}>
              <g transform={onGround([c * W + (W - 0.1) / 2, r * ROW + 0.55, TRAY + H])}>
                <text textAnchor="middle" y={6} className="fill-foreground font-mono text-[17px] font-semibold">
                  {bit}
                </text>
              </g>
            </Block>
          </g>
        );
      })}
      {octets.map((o, r) => (
        <g key={`o${r}`} transform={onGround([-0.35, r * ROW + 0.55, TRAY + LIFT + H])}>
          <text textAnchor="end" y={7} className="fill-foreground font-mono text-[19px] font-semibold">
            {o}
          </text>
        </g>
      ))}
      <Tag x={nx} y={ny - 30} name={`Network part, ${prefix} ${prefix === 1 ? "bit" : "bits"}`} detail={network} />
      {hostBits > 0 && info ? (
        <Tag
          x={hx + 18}
          y={hy + 44}
          name={`Host part, ${hostBits} ${hostBits === 1 ? "bit" : "bits"}`}
          detail={`${info.usableHosts.toLocaleString("en-GB")} usable ${info.usableHosts === 1 ? "host" : "hosts"}`}
          align="start"
          leader="up"
        />
      ) : null}
      <text x={-160} y={214} className="fill-muted text-[15px]">
        mask /{prefix} = <tspan className="font-mono">{toIPv4(maskFor(prefix))}</tspan>
      </text>
    </g>
  );
}
