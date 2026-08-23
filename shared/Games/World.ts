/**
 * The World holds every piece of data that exists: in hands, on the floor, or
 * in a machine slot. Machines run only while the power is on; switching the
 * power off destroys everything that is not in a permanent machine.
 *
 * Interaction range is *not* checked here — the client decides what you are
 * standing on (see useInteractionEvent) and this game trusts it, in line with
 * the rest of the project. That is also why `drop` carries its position: it
 * keeps the world independent of the player family, so a whole room (world +
 * levels) is a closed product that can be instantiated once per group.
 */

import type { Vec2 } from "../Util/Vec2"
import type { ClosedGame, Family, Sender } from "../GameClasses/Game"
import { type Data, copyData } from "./Data"
import {
    type MachineSpec, type MachineSpecs, type Slots,
    emptySlots, inputsOf, outputsOf,
} from "./Machines"

export type FloorItem = { pos: Vec2, data: Data }

/**
 * Removed items are set to null rather than deleted. The patches that carry
 * state to the clients are merged key by key, and a merge cannot express "this
 * key is gone" — a deleted item would keep lying on every client's floor, look
 * pickable, and do nothing when you pressed space. A null is a value, so it
 * travels. Everything that reads the floor skips the nulls.
 */
export type Floor = Family<FloorItem | null>

export type MachineState = {
    slots: Slots
    /** 0 = idle, otherwise the timestamp at which the machine started working. */
    startedAt: number
    /** Last thing that happened here, shown as a little status line. */
    note: string | null
}

export type WorldState = {
    power: boolean
    /** At most one data per player — `null` means empty hands. */
    hands: Family<Data | null>
    floor: Floor
    machines: Family<MachineState>
    /** Counter for floor item keys. */
    next: number
    /** How often the power has been switched on — lets a level ask for a reboot. */
    cycles: number
}

export type WorldMsg =
    | { type: "power", on: boolean }
    | { type: "pickUp", player: string, item: string }
    | { type: "drop", player: string, pos: Vec2 }
    | { type: "insert", player: string, machine: string, slot: string }
    | { type: "take", player: string, machine: string, slot: string }

// --- reading and editing the world (shared with the client and the levels) ---

export const heldBy = (w: WorldState, player: string): Data | null =>
    w.hands[player] ?? null

export const slotData = (w: WorldState, machine: string, slot: string): Data | null =>
    w.machines[machine]?.slots[slot] ?? null

export const floorItems = (w: WorldState): [string, FloorItem][] =>
    Object.keys(w.floor).flatMap(k => { const it = w.floor[k]; return it ? [[k, it] as [string, FloorItem]] : [] })

export const placeItem = (w: WorldState, data: Data, pos: Vec2): string => {
    const key = `i${w.next++}`
    w.floor[key] = { pos: { x: pos.x, y: pos.y }, data: copyData(data) }
    return key
}

/** Power off: everything vanishes except what a permanent machine holds. */
export const clearVolatile = (w: WorldState, specs: MachineSpecs): void => {
    for (const p in w.hands) w.hands[p] = null
    for (const k in w.floor) w.floor[k] = null
    for (const id in w.machines) {
        const spec = specs[id]
        w.machines[id].startedAt = 0
        w.machines[id].note = null
        if (spec?.permanent) continue
        for (const s in w.machines[id].slots) w.machines[id].slots[s] = null
    }
}

/** Full reset, including the permanent machines — used when a level starts. */
export const resetWorld = (w: WorldState, specs: MachineSpecs): void => {
    w.power = false
    clearVolatile(w, specs)
    for (const id in w.machines) {
        for (const s in w.machines[id].slots) w.machines[id].slots[s] = null
    }
    w.next = 1
    w.cycles = 0
}

/** Every datum that currently exists anywhere — for level goals. */
export const everyData = (w: WorldState): Data[] => {
    const out: Data[] = []
    for (const p in w.hands) { const d = w.hands[p]; if (d) out.push(d) }
    for (const [, it] of floorItems(w)) out.push(it.data)
    for (const m in w.machines) {
        for (const s in w.machines[m].slots) { const d = w.machines[m].slots[s]; if (d) out.push(d) }
    }
    return out
}

/** True if anything anywhere satisfies the predicate. */
export const anyData = (w: WorldState, p: (d: Data) => boolean): boolean =>
    everyData(w).some(p)

// --- the game ---------------------------------------------------------------

export function WorldGame(specs: MachineSpecs): ClosedGame<WorldMsg, WorldState> {
    const freshMachine = (spec: MachineSpec): MachineState =>
        ({ slots: emptySlots(spec), startedAt: 0, note: null })

    return {
        initial() {
            const machines: Family<MachineState> = {}
            for (const id in specs) machines[id] = freshMachine(specs[id])
            return { power: false, hands: {}, floor: {}, machines, next: 1, cycles: 0 }
        },

        create(w: WorldState) {

            /** Tolerate a state that predates a machine being added to the spec. */
            const ensure = () => {
                for (const id in specs) if (!(id in w.machines)) w.machines[id] = freshMachine(specs[id])
            }

            const ready = (spec: MachineSpec, m: MachineState): boolean => {
                for (const s of inputsOf(spec)) {
                    if ((s.required ?? true) && m.slots[s.id] === null) return false
                }
                for (const s of outputsOf(spec)) if (m.slots[s.id] !== null) return false
                return spec.canRun ? spec.canRun(m.slots) : true
            }

            const finish = (spec: MachineSpec, m: MachineState) => {
                const produced = spec.run!(m.slots)
                for (const s of inputsOf(spec)) m.slots[s.id] = null
                for (const s of outputsOf(spec)) m.slots[s.id] = produced[s.id] ?? null
                m.startedAt = 0
            }

            return {
                update(_time: number) {
                    ensure()
                    if (!w.power) return
                    const now = Date.now()
                    for (const id in specs) {
                        const spec = specs[id], m = w.machines[id]
                        if (!spec.run) continue
                        if (m.startedAt !== 0) {
                            if (now - m.startedAt >= (spec.duration ?? 0)) finish(spec, m)
                        } else if (ready(spec, m)) {
                            m.startedAt = now
                            if (!spec.duration) finish(spec, m)
                        }
                    }
                },

                receive(msg: WorldMsg) {
                    ensure()
                    switch (msg.type) {
                        case "power": {
                            if (w.power === msg.on) return
                            w.power = msg.on
                            if (msg.on) w.cycles++
                            else clearVolatile(w, specs)
                            return
                        }
                        case "pickUp": {
                            if (heldBy(w, msg.player) !== null) return   // one item per person
                            const it = w.floor[msg.item]
                            if (!it) return
                            w.hands[msg.player] = it.data     // moved, not copied
                            w.floor[msg.item] = null
                            return
                        }
                        case "drop": {
                            const d = heldBy(w, msg.player)
                            if (d === null) return
                            placeItem(w, d, msg.pos)
                            w.hands[msg.player] = null
                            return
                        }
                        case "insert": {
                            const spec = specs[msg.machine], m = w.machines[msg.machine]
                            if (!spec || !m || !(msg.slot in m.slots)) return
                            const d = heldBy(w, msg.player)
                            if (d === null) return
                            if (m.slots[msg.slot] !== null && !spec.replaceOnInsert) return
                            const overwritten = m.slots[msg.slot]
                            m.slots[msg.slot] = d                 // an overwritten datum is gone
                            m.startedAt = 0
                            m.note = overwritten
                                ? `${overwritten.label} wurde überschrieben`
                                : null
                            w.hands[msg.player] = null
                            return
                        }
                        case "take": {
                            const spec = specs[msg.machine], m = w.machines[msg.machine]
                            if (!spec || !m) return
                            if (heldBy(w, msg.player) !== null) return
                            const d = m.slots[msg.slot]
                            if (d === null || d === undefined) return
                            if (spec.copyOnTake) {
                                // Only the permanent memory duplicates: reading it
                                // leaves the original where it was.
                                w.hands[msg.player] = copyData(d)
                            } else {
                                w.hands[msg.player] = d
                                m.slots[msg.slot] = null
                                m.startedAt = 0
                            }
                            return
                        }
                    }
                },

                getState: () => w,
            }
        },

        permit: (msg: WorldMsg, sender: Sender) => {
            if (sender.role === "teacher") return true
            if (msg.type === "power") return true          // the switch is part of the puzzle
            return msg.player === sender.user              // no acting for someone else
        },
    }
}