import { type BooleanEnvironment } from "../GameClasses/BooleanEnvironment"
import { type Vec2, sub, add, scale, length, vecToString } from "./Vec2"

export type Polygon = Vec2[]


// --- internals ------------------------------------------------------------
 
const cross = (u: Vec2, v: Vec2): number => u.x * v.y - u.y * v.x
 
type Edge = {
    poly: number     // which polygon this edge belongs to
    a: Vec2          // start point
    d: Vec2          // b - a
    minX: number
    maxX: number
    minY: number
    maxY: number
}
 
const edgesOf = (poly: Polygon, index: number): Edge[] => {
    const out: Edge[] = []
    for (let i = 0; i < poly.length; i++) {
        const a = poly[i]
        const b = poly[(i + 1) % poly.length]
        if (a.x === b.x && a.y === b.y) continue
        out.push({
            poly: index,
            a,
            d: sub(b, a),
            minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x),
            minY: Math.min(a.y, b.y), maxY: Math.max(a.y, b.y),
        })
    }
    return out
}
 
/**
 * For each polygon, whether p lies inside it. One +x ray cast, parity kept
 * per polygon, so overlapping polygons never interfere with each other.
 */
const containment = (edges: Edge[], n: number, p: Vec2): boolean[] => {
    const inside = new Array<boolean>(n).fill(false)
    for (const e of edges) {
        const { a, d } = e
        if ((a.y > p.y) === (a.y + d.y > p.y)) continue
        const t = (p.y - a.y) / d.y
        if (p.x < a.x + t * d.x) inside[e.poly] = !inside[e.poly]
    }
    return inside
}
 
type Crossing = { t: number, poly: number }
 
/**
 * Where the segment p -> p+d meets each edge, ascending in t. Half-open on
 * the edge (u in [0,1)) so a shared vertex is counted once and each
 * polygon's parity stays consistent.
 */
const crossings = (edges: Edge[], p: Vec2, d: Vec2): Crossing[] => {
    const loX = Math.min(p.x, p.x + d.x), hiX = Math.max(p.x, p.x + d.x)
    const loY = Math.min(p.y, p.y + d.y), hiY = Math.max(p.y, p.y + d.y)
    const out: Crossing[] = []
    for (const e of edges) {
        if (e.minX > hiX || e.maxX < loX || e.minY > hiY || e.maxY < loY) continue
        const denom = cross(d, e.d)
        if (denom === 0) continue          // parallel / collinear: never toggles
        const w = sub(e.a, p)
        const u = cross(w, d) / denom
        if (u < 0 || u >= 1) continue
        const t = cross(w, e.d) / denom
        if (t < 0 || t > 1) continue
        out.push({ t, poly: e.poly })
    }
    return out.sort((x, y) => x.t - y.t)
}
 
// --- environment ----------------------------------------------------------
 
/**
 * Walkable space as a union: a point is legal iff it lies inside at least
 * one walkable polygon and inside no blocking polygon. Walkable polygons may
 * overlap or share edges freely -- no wall appears where they meet.
 *
 * Blocking polygons are obstacles cut out of that union; they take
 * precedence wherever they overlap it. Pass none if you don't need holes.
 *
 * `eps` is how far the result is pulled back from a wall, in world units,
 * so the returned position stays strictly legal.
 *
 * The polygons are read on every call, so a reactive array may be passed in
 * directly and edits to it take effect immediately.
 */
export const polygonEnvironment = (
    walkable: Polygon[],
    blocking: Polygon[] = [],
    eps: number = 1e-6,
): BooleanEnvironment => ({
 
    canMove(from: Vec2, to: Vec2): Vec2 {
        const d = sub(to, from)
        const len = length(d)
        if (len === 0) return from
 
        const all = [...walkable, ...blocking]
        const firstBlocking = walkable.length
        const edges: Edge[] = all.flatMap(edgesOf)
 
        const inside = containment(edges, all.length, from)
        let walk = 0, block = 0
        for (let i = 0; i < inside.length; i++) {
            if (inside[i]) i < firstBlocking ? walk++ : block++
        }
        const legal = () => walk > 0 && block === 0
 
        const cs = crossings(edges, from, d)
        const tEps = eps / len         // coincident-crossing tolerance
        let entry = 0                  // t at which we became legal
        let i = 0
 
        while (i < cs.length) {
            const wasLegal = legal()
            // Apply every crossing at (essentially) this same t before
            // judging: two polygons sharing an edge toggle together.
            const at = cs[i].t
            while (i < cs.length && cs[i].t <= at + tEps) {
                const { poly } = cs[i++]
                const delta = (inside[poly] = !inside[poly]) ? 1 : -1
                poly < firstBlocking ? walk += delta : block += delta
            }
            if (legal()) {
                if (!wasLegal) entry = at
            } else if (wasLegal) {
                const res = add(from, scale(d, Math.max(entry, at - tEps)))
                console.log("Move from %s to %s stopped at %s", vecToString(from), vecToString(to), vecToString(res))
                return res
            }
        }
        console.log("Move from %s to %s is valid", vecToString(from), vecToString(to))
        return to                      // never leaves the legal region
    },
})
 