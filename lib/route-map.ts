import type { Owner, Step } from "./schema";

/** Geometry for the process canvas. Pure code: same steps in, same map out. */
export const LANES: Owner[] = ["agent", "draft", "you"];
export const LANE_W = 240;
export const ROW_H = 84;
const RAIL = 20;
const TOP = 34;
const TURN = 14;

export type Station = { x: number; y: number; owner: Owner; handover: boolean };
export type Leg = { d: string; owner: Owner };
export type RouteMap = { width: number; height: number; stations: Station[]; legs: Leg[] };

export const laneX = (o: Owner) => LANES.indexOf(o) * LANE_W + RAIL;

export function routeMap(steps: Pick<Step, "owner">[]): RouteMap {
  const stations = steps.map((s, i) => ({
    x: laneX(s.owner),
    y: TOP + i * ROW_H,
    owner: s.owner,
    handover: i > 0 && s.owner !== steps[i - 1]!.owner,
  }));
  const legs = stations.slice(1).map((b, i) => {
    const a = stations[i]!;
    if (a.x === b.x) return { d: `M${a.x} ${a.y}V${b.y}`, owner: b.owner };
    const dir = Math.sign(b.x - a.x);
    const mid = b.y - ROW_H * 0.42;
    // Down, 45 degrees, across, 45 degrees, down.
    const d = `M${a.x} ${a.y}V${mid - TURN}l${dir * TURN} ${TURN}H${b.x - dir * TURN}l${dir * TURN} ${TURN}V${b.y}`;
    return { d, owner: b.owner };
  });
  return { width: LANE_W * 3, height: steps.length ? TOP + (steps.length - 1) * ROW_H + 40 : 0, stations, legs };
}
