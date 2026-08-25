import { type Vec2 } from "./Vec2"
import { type Polygon } from "./Polygons"
import type { XmlElement } from "./XmlElements"

// ---------------------------------------------------------------------------
// Transforms. Inkscape puts translate() on every layer and scale() on paths
// whose coordinates are in px while the document is in mm, so the raw `d`
// attribute is not where the shape actually is.
// ---------------------------------------------------------------------------

/** [a, b, c, d, e, f] as in SVG's matrix(). */
type Mat = [number, number, number, number, number, number]

const ID: Mat = [1, 0, 0, 1, 0, 0]

const mul = (m: Mat, n: Mat): Mat => [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
]

const apply = (m: Mat, p: Vec2): Vec2 => ({
    x: m[0] * p.x + m[2] * p.y + m[4],
    y: m[1] * p.x + m[3] * p.y + m[5],
})

const NUM = /-?\d*\.?\d+(?:[eE][+-]?\d+)?/g

function parseTransform(s: string | null): Mat {
    let m = ID
    for (const [, fn, args] of (s ?? "").matchAll(/([a-zA-Z]+)\s*\(([^)]*)\)/g)) {
        const a = (args.match(NUM) ?? []).map(Number)
        const rad = (deg: number) => (deg * Math.PI) / 180
        let t: Mat = ID
        switch (fn) {
            case "matrix": t = [a[0], a[1], a[2], a[3], a[4], a[5]]; break
            case "translate": t = [1, 0, 0, 1, a[0] ?? 0, a[1] ?? 0]; break
            case "scale": t = [a[0] ?? 1, 0, 0, a[1] ?? a[0] ?? 1, 0, 0]; break
            case "skewX": t = [1, 0, Math.tan(rad(a[0] ?? 0)), 1, 0, 0]; break
            case "skewY": t = [1, Math.tan(rad(a[0] ?? 0)), 0, 1, 0, 0]; break
            case "rotate": {
                const c = Math.cos(rad(a[0] ?? 0)), s2 = Math.sin(rad(a[0] ?? 0))
                const rot: Mat = [c, s2, -s2, c, 0, 0]
                t = a.length > 1
                    ? mul(mul([1, 0, 0, 1, a[1], a[2]], rot), [1, 0, 0, 1, -a[1], -a[2]])
                    : rot
                break
            }
        }
        m = mul(m, t)
    }
    return m
}

// ---------------------------------------------------------------------------

/**
 * The layer's own transform, times each shape's. That covers Inkscape's two
 * habits: a translate on every layer after a document resize, and a
 * scale(0.2645833) on paths whose coordinates are in px.
 */
export function parsePolygons(element: XmlElement): Polygon[] {
    if (!element) return []
    const outer = parseTransform(element.getAttribute("transform"))

    return [
        ...[...element.querySelectorAll("path")].flatMap(p => {
            const m = mul(outer, parseTransform(p.getAttribute("transform")))
            return pathToPolygons(p.getAttribute("d") ?? "").map(poly => poly.map(q => apply(m, q)))
        }),
        ...[...element.querySelectorAll("polygon, polyline")].map(p => {
            const m = mul(outer, parseTransform(p.getAttribute("transform")))
            return parsePoints(p.getAttribute("points") ?? "").map(q => apply(m, q))
        }),
    ]
}

function parsePoints(s: string): Polygon {
    const n = (s.match(NUM) ?? []).map(Number)
    return Array.from({ length: n.length >> 1 }, (_, k) => ({ x: n[2 * k], y: n[2 * k + 1] }))
}

const TOKEN = /[MmLlHhVvZzCcSsQqTtAa]|-?\d*\.?\d+(?:[eE][+-]?\d+)?/g
const IS_CMD = /^[MmLlHhVvZzCcSsQqTtAa]$/

function pathToPolygons(d: string): Polygon[] {
    const tokens = d.match(TOKEN) ?? []
    const polys: Polygon[] = []
    let current: Polygon = []
    let cursor: Vec2 = { x: 0, y: 0 }
    let start: Vec2 = { x: 0, y: 0 }
    let cmd = ""
    let i = 0

    const num = () => Number(tokens[i++])
    const skip = (n: number) => { i += n }
    const push = (p: Vec2) => { current.push(p); cursor = p }
    const flush = () => { if (current.length >= 2) polys.push(current); current = [] }

    const abs = (): Vec2 => ({ x: num(), y: num() })
    const rel = (): Vec2 => ({ x: cursor.x + num(), y: cursor.y + num() })

    while (i < tokens.length) {
        if (IS_CMD.test(tokens[i])) cmd = tokens[i++]
        else if (cmd === "M") cmd = "L"   // implicit lineto after moveto
        else if (cmd === "m") cmd = "l"

        switch (cmd) {
            case "M": { flush(); start = abs(); push(start); break }
            case "m": { flush(); start = rel(); push(start); break }
            case "L": push(abs()); break
            case "l": push(rel()); break
            case "H": push({ x: num(), y: cursor.y }); break
            case "h": push({ x: cursor.x + num(), y: cursor.y }); break
            case "V": push({ x: cursor.x, y: num() }); break
            case "v": push({ x: cursor.x, y: cursor.y + num() }); break
            case "Z": case "z": { flush(); cursor = start; break }

            // curves: discard the control points, keep the endpoint
            case "C": skip(4); push(abs()); break    // x1 y1 x2 y2 x y
            case "c": skip(4); push(rel()); break
            case "S": skip(2); push(abs()); break    // x2 y2 x y
            case "s": skip(2); push(rel()); break
            case "Q": skip(2); push(abs()); break    // x1 y1 x y
            case "q": skip(2); push(rel()); break
            case "T": push(abs()); break             // x y
            case "t": push(rel()); break
            case "A": skip(5); push(abs()); break    // rx ry rot large sweep x y
            case "a": skip(5); push(rel()); break

            default: throw new Error(`Unsupported path command: ${cmd}`)
        }
    }
    flush()
    return polys
}