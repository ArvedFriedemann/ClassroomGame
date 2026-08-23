/**
 * What a machine *is*. Pure description plus a pure `run` — no state, no
 * mutation, no knowledge of players. `World.ts` owns the state and calls these;
 * the client reads the same specs to wire up interactions.
 *
 * Every machine and every slot names the SVG layer it lives on, so the whole
 * mapping between drawing and rules sits in one table (see ComputerRoom.ts).
 */

import type { Family } from "../GameClasses/Game"
import type { Data, DataKind } from "./Data"

export type Slots = Family<Data | null>

export type SlotSpec = {
    id: string
    label: string
    /** Layer name in the level SVG, e.g. "CPUInput1". */
    element: string
    /**
     * What *belongs* here. Inserting something else is deliberately allowed —
     * that is how you find out what a program slot is for. `run` decides what
     * the wrong thing produces.
     */
    accepts: DataKind[]
    /** Input slots only. Default true: the machine waits until it is filled. */
    required?: boolean
}

export type MachineSpec = {
    label: string
    /** Layer name of the machine body — interacting with it shows `info`. */
    element: string
    /** The informative text students get from the big machine. */
    info: string
    inputs?: SlotSpec[]
    outputs?: SlotSpec[]
    /** Milliseconds the machine takes once it has everything it needs. */
    duration?: number
    /** Contents survive the power being switched off (the Speicher). */
    permanent?: boolean
    /** Taking leaves a copy behind instead of emptying the slot. */
    copyOnTake?: boolean
    /** Inserting into a full slot is allowed; the old contents are gone. */
    replaceOnInsert?: boolean
    /** Interacting with the body toggles the power instead of showing info. */
    isSwitch?: boolean
    /** Renders whatever sits in its single input slot (the Bildschirm). */
    displays?: boolean
    /** Layer pair for the two visual states, swapped on power on/off. */
    states?: { on: string, off: string }
    /** Extra condition beyond "all required inputs present, outputs empty". */
    canRun?: (inputs: Slots) => boolean
    /** Inputs are consumed, the returned data fills the output slots. */
    run?: (inputs: Slots) => Slots
}

export type MachineSpecs = Family<MachineSpec>

// --- reading a spec ---------------------------------------------------------

export const inputsOf = (spec: MachineSpec): SlotSpec[] => spec.inputs ?? []
export const outputsOf = (spec: MachineSpec): SlotSpec[] => spec.outputs ?? []
export const allSlots = (spec: MachineSpec): SlotSpec[] => [...inputsOf(spec), ...outputsOf(spec)]

export const slotSpec = (spec: MachineSpec, slot: string): SlotSpec | undefined =>
    allSlots(spec).find(s => s.id === slot)

export const isOutput = (spec: MachineSpec, slot: string): boolean =>
    outputsOf(spec).some(s => s.id === slot)

/** True if this is where the thing belongs — drives the highlight, not the rules. */
export const fits = (slot: SlotSpec, d: Data | null): boolean =>
    d !== null && slot.accepts.includes(d.kind)

export const emptySlots = (spec: MachineSpec): Slots => {
    const s: Slots = {}
    for (const sl of allSlots(spec)) s[sl.id] = null
    return s
}

/** Reverse index for the client: layer name -> which machine/slot it is. */
export type ElementRole =
    | { kind: "body", machine: string }
    | { kind: "slot", machine: string, slot: string }

export const elementRoles = (specs: MachineSpecs): Family<ElementRole> => {
    const out: Family<ElementRole> = {}
    for (const m in specs) {
        out[specs[m].element] = { kind: "body", machine: m }
        for (const s of allSlots(specs[m])) out[s.element] = { kind: "slot", machine: m, slot: s.id }
    }
    return out
}