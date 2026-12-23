import { laneX, LANE_W, LANES, routeMap } from "@/lib/route-map";
import { NEEDS, OWNERS, type Owner, type Step } from "@/lib/schema";

const stroke = (o: Owner) => (o === "you" ? "var(--color-signal)" : "var(--color-agent)");

/**
 * The line map. On small screens the step list below draws the same route, so this is hidden there.
 * It is also hidden from screen readers, because that list says the same thing in order.
 */
export function ProcessCanvas({ steps, blocked }: { steps: Step[]; blocked: boolean }) {
  const map = routeMap(steps);
  return (
    <div aria-hidden className="hidden w-[720px] md:block">
      <div className="grid grid-cols-3 border-b border-hairline pb-3 text-label font-semibold">
        {LANES.map((o) => (
          <span key={o} className={`flex items-center gap-2.5 pl-1 ${o === "you" ? "text-signal" : "text-muted"}`}>
            <span className={`block h-1.5 w-7 rounded-full ${o === "you" ? "bg-signal" : o === "agent" ? "bg-agent" : ""}`} style={o === "draft" ? { background: "linear-gradient(var(--color-agent) 2px, var(--color-signal) 2px 4px, var(--color-agent) 4px)" } : undefined} />
            {OWNERS[o]}
          </span>
        ))}
      </div>
      <div className="relative" style={{ height: map.height }}>
        <svg width={map.width} height={map.height} className="absolute inset-0" fill="none" strokeLinejoin="round">
          {LANES.map((o) => (
            <path key={o} d={`M${laneX(o)} 0V${map.height}`} stroke="var(--color-hairline)" strokeWidth={1} />
          ))}
          {map.legs.map((l, i) => (
            <g key={i}>
              <path d={l.d} stroke="var(--color-ground)" strokeWidth={10} />
              <path d={l.d} stroke={stroke(l.owner)} strokeWidth={6} />
              {l.owner === "draft" && <path d={l.d} stroke="var(--color-signal)" strokeWidth={2} />}
            </g>
          ))}
          {map.stations.map((s, i) =>
            s.handover && s.owner === "you" ? (
              <rect key={i} x={s.x - 14} y={s.y - 11} width={28} height={22} rx={11} fill="var(--color-ground)" stroke="var(--color-signal)" strokeWidth={5} />
            ) : (
              <circle key={i} cx={s.x} cy={s.y} r={8} fill="var(--color-ground)" stroke={stroke(s.owner)} strokeWidth={4} />
            ),
          )}
          {blocked && map.stations.length > 0 && (
            <path
              d={`M${map.stations.at(-1)!.x - 14} ${map.stations.at(-1)!.y + 26}h28M${map.stations.at(-1)!.x} ${map.stations.at(-1)!.y + 10}v16`}
              stroke="var(--color-blocked)"
              strokeWidth={6}
            />
          )}
        </svg>
        {map.stations.map((s, i) => (
          <a
            key={i}
            href={`#step-${i + 1}`}
            tabIndex={-1}
            className={`absolute flex -translate-y-1/2 items-center rounded-badge bg-ground px-1.5 py-0.5 text-label hover-row ${s.owner === "you" ? "font-semibold" : ""}`}
            style={{ left: s.x + 18, top: s.y, maxWidth: LANE_W - 48 }}
          >
            <span>
              {steps[i]!.title}
              {steps[i]!.needs.length > 0 && <span className="block text-muted font-normal">{NEEDS[steps[i]!.needs[0]!]}{steps[i]!.needs.length > 1 && `, ${steps[i]!.needs.length - 1} more`}</span>}
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}
