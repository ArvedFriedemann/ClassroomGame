import { type Vec2 } from "./Vec2"
import { type Polygon } from "./Polygons"
import type { XmlElement } from "./XmlElements"


export function parsePolygons(element: XmlElement): Polygon[] {
    return [
        ...[...element.querySelectorAll("path")]
            .flatMap(p => pathToPolygons(p.getAttribute("d") ?? "")),
        ...[...element.querySelectorAll("polygon, polyline")]
            .map(p => parsePoints(p.getAttribute("points") ?? "")),
    ]
}

function parsePoints(s: string): Polygon {
    const n = (s.match(/-?\d*\.?\d+(?:[eE][+-]?\d+)?/g) ?? []).map(Number)
    return Array.from({ length: n.length >> 1 }, (_, k) => ({ x: n[2*k], y: n[2*k+1] }))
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