/**
 * The same level, repeated in a grid — copies sit next to and below each other
 * at fixed offsets, all upright and identical, nothing rotated or skewed.
 * Each copy is a group's room. Which room you are in is simply where you stand,
 * which means a teacher can walk from one group to the next, and a student —
 * fenced in by the level's own walls — cannot.
 *
 * Positions inside a room are *local* (the level's own coordinates, as drawn in
 * Inkscape). Player positions are *global*. `originOf` converts between them.
 */

import { add, sub, type Vec2 } from "./Vec2"
import type { BooleanEnvironment } from "../GameClasses/BooleanEnvironment"

export type Rect = { x: number, y: number, w: number, h: number }

export type RoomLayout = {
    ids: string[]
    size: Vec2
    pitch: Vec2
    columns: number
    /** Top-left corner of a room in global coordinates. */
    originOf: (room: string) => Vec2
    rectOf: (room: string) => Rect
    /** Which room a global position falls into. */
    roomAt: (pos: Vec2) => string
    localOf: (pos: Vec2) => Vec2
    globalOf: (pos: Vec2, room: string) => Vec2
    spawnOf: (room: string) => Vec2
    /** Bounding box of every room together — the teacher's camera limits. */
    bounds: () => Rect
}

export type LayoutOptions = {
    /** Empty space between copies, in level units. */
    gap?: number
    columns?: number
    /** Where players appear inside a room, in local coordinates. */
    spawn?: Vec2
}

export function gridLayout(ids: string[], size: Vec2, opts: LayoutOptions = {}): RoomLayout {
    const gap = opts.gap ?? 80
    const columns = Math.max(1, opts.columns ?? Math.min(4, Math.max(1, ids.length)))
    const spawn = opts.spawn ?? { x: size.x / 2, y: size.y / 2 }
    const pitch: Vec2 = { x: size.x + gap, y: size.y + gap }

    const indexOf = (room: string) => {
        const i = ids.indexOf(room)
        return i < 0 ? 0 : i
    }
    const originOfIndex = (i: number): Vec2 =>
        ({ x: (i % columns) * pitch.x, y: Math.floor(i / columns) * pitch.y })

    const originOf = (room: string) => originOfIndex(indexOf(room))

    const roomAt = (pos: Vec2): string => {
        const col = Math.max(0, Math.min(columns - 1, Math.floor(pos.x / pitch.x)))
        const rows = Math.ceil(ids.length / columns)
        const row = Math.max(0, Math.min(rows - 1, Math.floor(pos.y / pitch.y)))
        return ids[Math.min(ids.length - 1, row * columns + col)] ?? ids[0]
    }

    const rows = () => Math.ceil(ids.length / columns)

    return {
        ids, size, pitch, columns,
        originOf,
        rectOf: (room) => {
            const o = originOf(room)
            return { x: o.x, y: o.y, w: size.x, h: size.y }
        },
        roomAt,
        localOf: (pos) => sub(pos, originOf(roomAt(pos))),
        globalOf: (pos, room) => add(pos, originOf(room)),
        spawnOf: (room) => add(spawn, originOf(room)),
        bounds: () => ({
            x: 0, y: 0,
            w: Math.min(ids.length, columns) * pitch.x - (pitch.x - size.x),
            h: rows() * pitch.y - (pitch.y - size.y),
        }),
    }
}

/**
 * Lifts one room's collision test to the whole grid: work out which copy the
 * player is standing in, ask the original environment in its own coordinates,
 * put the answer back. Because the level's walls enclose it, this also keeps
 * students inside their own copy — no extra rule needed. `layout` is an
 * accessor because the grid changes when the class is regrouped.
 */
export const gridEnvironment = (base: BooleanEnvironment, layout: () => RoomLayout): BooleanEnvironment => ({
    canMove(from: Vec2, to: Vec2): Vec2 {
        const l = layout()
        const o = l.originOf(l.roomAt(from))
        return add(base.canMove(sub(from, o), sub(to, o)), o)
    },
})

/**
 * Shifts a collision shape to line up with the drawing. Inkscape puts a
 * transform on every layer group; if the polygon parser reads path coordinates
 * without applying it, the walls end up offset from what you see by exactly
 * that translation. `delta` is the layer's own translate — set it to zero once
 * the parser handles transforms itself.
 */
export const offsetEnvironment = (base: BooleanEnvironment, delta: Vec2): BooleanEnvironment => ({
    canMove: (from: Vec2, to: Vec2): Vec2 =>
        add(base.canMove(sub(from, delta), sub(to, delta)), delta),
})

export const inRect = (p: Vec2, r: Rect): boolean =>
    p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h