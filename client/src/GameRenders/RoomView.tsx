import { For, Show, onMount, type JSX } from "solid-js"
import { createStore } from "solid-js/store"
import type { Vec2 } from "../../../shared/Util/Vec2"
import type { WorldState } from "../../../shared/Games/World"
import { allSlots, elementRoles, type MachineSpecs } from "../../../shared/Games/Machines"
import { floorItems } from "../../../shared/Games/World"
import { asset } from "../ParseSVG"
import { ItemSprite } from "./ItemSprite"

/**
 * One copy of the level — one group's room. Drawn inside a nested <svg>, which
 * gives two things for free: local coordinates (everything inside a room, from
 * item positions to slot contents, is in the level's own units) and clipping, so
 * the background artwork that runs past the viewBox cannot bleed into the
 * neighbouring copy.
 *
 * Which layer is which machine comes from the specs, not from this file. The
 * only thing hard-coded here is that "Walls" is collision, not scenery.
 */

/** Draw the collision layer, to check it against where you actually get stuck. */
const SHOW_WALLS = false

/**
 * How far outside its own outline a machine can be reached, in level units.
 * Sockets and switches are drawn on walls and consoles you cannot stand on, so
 * an invisible pad around each one is what makes them usable at all.
 */
const REACH = 12

export type InteractTarget =
    | { kind: "body", machine: string }
    | { kind: "slot", machine: string, slot: string }
    | { kind: "item", item: string }
    | { kind: "floor" }

export type Bind = (el: Element, target: InteractTarget) => void

export type Viewport = { vx: number, vy: number, vw: number, vh: number }

export function RoomView(props: {
    room: string,
    origin: Vec2,
    viewport: Viewport,
    /** The parsed level layers, in document order. */
    layers: { [name: string]: any },
    specs: MachineSpecs,
    world: () => WorldState | undefined,
    bind: Bind,
    /** Layer that counts as plain floor — the drop target. */
    floorLayer?: string,
}): JSX.Element {
    const roles = elementRoles(props.specs)

    /** Layer name -> the machine it is a visual state of, and which state. */
    const states: { [name: string]: { machine: string, on: boolean } } = {}
    for (const m in props.specs) {
        const s = props.specs[m].states
        if (!s) continue
        states[s.on] = { machine: m, on: true }
        states[s.off] = { machine: m, on: false }
    }

    // Positions are measured from the drawing rather than written down, so
    // moving a socket in Inkscape moves what sits in it. The wrapper <g> has no
    // transform of its own, so its bbox is already in room coordinates.
    //
    // The measuring has to wait for onMount: getBBox on an element that is not
    // yet in the rendered document reports zeros, and a zero box meant nothing
    // was ever drawn in the slots.
    type Box = { x: number, y: number, w: number, h: number }
    const [box, setBox] = createStore<{ [layer: string]: Box }>({})
    const measure = (el: Element, name: string) => {
        onMount(() => {
            const b = (el as SVGGElement).getBBox()
            if (b.width > 0 || b.height > 0) {
                setBox(name, { x: b.x, y: b.y, w: b.width, h: b.height })
            }
        })
    }
    const centre = (name: string): Vec2 | undefined => {
        const b = box[name]
        return b && { x: b.x + b.w / 2, y: b.y + b.h / 2 }
    }

    /** Every reachable thing, with the layer whose outline it is reached by. */
    const reachable: { name: string, target: InteractTarget, whenOn?: boolean }[] = []
    for (const m in props.specs) {
        const spec = props.specs[m]
        if (spec.states) {
            reachable.push({ name: spec.states.on, target: { kind: "body", machine: m }, whenOn: true })
            reachable.push({ name: spec.states.off, target: { kind: "body", machine: m }, whenOn: false })
        } else {
            reachable.push({ name: spec.element, target: { kind: "body", machine: m } })
        }
        for (const s of allSlots(spec)) {
            reachable.push({ name: s.element, target: { kind: "slot", machine: m, slot: s.id } })
        }
    }

    const powered = () => props.world()?.power === true
    const order = Object.keys(props.layers)

    const targetFor = (name: string): InteractTarget | null => {
        const st = states[name]
        // Both halves of a state pair act as that machine's body, so the power
        // switch still works when it is showing "off".
        if (st) return { kind: "body", machine: st.machine }
        const r = roles[name]
        if (r) return r.kind === "body"
            ? { kind: "body", machine: r.machine }
            : { kind: "slot", machine: r.machine, slot: r.slot }
        if (name === (props.floorLayer ?? "BG")) return { kind: "floor" }
        return null
    }

    const drawLayer = (name: string) => {
        if (name === "Walls" && !SHOW_WALLS) return null
        const st = states[name]
        if (st && st.on !== powered()) return null

        const target = targetFor(name)
        const content = asset(props.layers[name])()
        if (!target) return content
        return (
            <g ref={el => { props.bind(el, target); measure(el, name) }}>
                {content}
            </g>
        )
    }

    const machineIds = Object.keys(props.specs)

    return (
        <svg
            x={props.origin.x} y={props.origin.y}
            width={props.viewport.vw} height={props.viewport.vh}
            viewBox={`${props.viewport.vx} ${props.viewport.vy} ${props.viewport.vw} ${props.viewport.vh}`}
        >
            <For each={order}>{name => drawLayer(name)}</For>

            {/* Invisible reach pads, above the drawing and below anything you can
                carry, so standing next to a socket counts as standing on it. */}
            <For each={reachable}>{r => {
                const b = () => box[r.name]
                const live = () => r.whenOn === undefined || r.whenOn === powered()
                return (
                    <Show when={b() && live()}>
                        <rect
                            x={b().x - REACH} y={b().y - REACH}
                            width={b().w + 2 * REACH} height={b().h + 2 * REACH}
                            fill="none" pointer-events="all"
                            ref={el => props.bind(el, r.target)}
                        />
                    </Show>
                )
            }}</For>

            {/* what sits in the machines */}
            <For each={machineIds}>{m =>
                <For each={allSlots(props.specs[m])}>{s => {
                    const held = () => props.world()?.machines[m]?.slots[s.id] ?? null
                    const at = () => centre(s.element)
                    return (
                        <Show when={held() && at()}>
                            <g transform={`translate(${at().x} ${at().y})`} pointer-events="none">
                                <ItemSprite data={held()!} size={13} />
                            </g>
                        </Show>
                    )
                }}</For>
            }</For>

            {/* the screen shows its contents large — that is what a screen is for */}
            <For each={machineIds.filter(m => props.specs[m].displays)}>{m => {
                const spec = props.specs[m]
                const shown = () => {
                    const ins = spec.inputs?.[0]
                    return ins ? props.world()?.machines[m]?.slots[ins.id] ?? null : null
                }
                const at = () => centre(spec.states?.on ?? spec.element)
                return (
                    <Show when={powered() && shown() && at()}>
                        <g transform={`translate(${at().x} ${at().y})`} pointer-events="none">
                            <ItemSprite data={shown()!} size={46} caption />
                        </g>
                    </Show>
                )
            }}</For>

            {/* things lying around */}
            <For each={props.world() ? floorItems(props.world()!).map(([k]) => k) : []}>{key => {
                const it = () => props.world()?.floor[key] ?? null
                return (
                    <Show when={it()}>
                        <g
                            transform={`translate(${it()!.pos.x} ${it()!.pos.y})`}
                            ref={el => props.bind(el, { kind: "item", item: key })}
                        >
                            <ItemSprite data={it()!.data} caption />
                        </g>
                    </Show>
                )
            }}</For>
        </svg>
    )
}