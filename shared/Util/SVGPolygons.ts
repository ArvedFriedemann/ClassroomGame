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
    const push = (p: Vec2) => { current.push(p); cursor = p }
    const flush = () => { if (current.length >= 2) polys.push(current); current = [] }

    while (i < tokens.length) {
        if (IS_CMD.test(tokens[i])) cmd = tokens[i++]
        else if (cmd === "M") cmd = "L"   // implicit lineto after moveto
        else if (cmd === "m") cmd = "l"

        switch (cmd) {
            case "M": { flush(); start = { x: num(), y: num() }; push(start); break }
            case "m": { flush(); start = { x: cursor.x + num(), y: cursor.y + num() }; push(start); break }
            case "L": push({ x: num(), y: num() }); break
            case "l": push({ x: cursor.x + num(), y: cursor.y + num() }); break
            case "H": push({ x: num(), y: cursor.y }); break
            case "h": push({ x: cursor.x + num(), y: cursor.y }); break
            case "V": push({ x: cursor.x, y: num() }); break
            case "v": push({ x: cursor.x, y: cursor.y + num() }); break
            case "Z": case "z": { flush(); cursor = start; break }
            default: throw new Error(`Unsupported path command: ${cmd}`)
        }
    }
    flush()
    return polys
}