/**
 * Everything that can be carried, inserted, produced or destroyed is a `Data`.
 * There is no separate "item" type: an item on the floor is a position plus a
 * `Data`, a slot is a place that holds a `Data`, a hand holds a `Data`.
 *
 * Keep this file free of game logic — it is the vocabulary, not the rules.
 */

export type DataKind =
    | "program"    // instructions the CPU can execute
    | "file"       // data the CPU can work on
    | "input"      // what keyboard and mouse produce
    | "graphics"   // drawing instructions, the CPU's second output
    | "image"      // a finished picture, the GPU's output
    | "corrupted"  // what you get for putting the wrong thing in the wrong place

export type Data = {
    kind: DataKind
    /** Shown on the item and in the info box. Keep it short. */
    label: string
    /** Only for kind "program": which transformation the CPU performs. */
    program?: string
    /** Only for kind "program": the program asks the user something. */
    needsInput?: boolean
    /** Free text, shown when a player walks over the item. */
    note?: string
    /** Provenance markers, so level goals can ask "was user input involved?". */
    tags?: string[]
}

export const kindLabel: Record<DataKind, string> = {
    program: "Programm",
    file: "Datei",
    input: "Eingabe",
    graphics: "Zeichenbefehle",
    image: "Bild",
    corrupted: "beschädigt",
}

/** Colour hint for the dummy sprites, until real item graphics exist. */
export const kindHue: Record<DataKind, number> = {
    program: 265, file: 205, input: 45, graphics: 150, image: 320, corrupted: 0,
}

// --- constructors -----------------------------------------------------------

export const program = (label: string, id: string, needsInput = false): Data =>
    ({ kind: "program", label, program: id, needsInput })

export const file = (label: string, note?: string): Data =>
    ({ kind: "file", label, note })

export const input = (label: string): Data =>
    ({ kind: "input", label })

export const graphics = (label: string): Data =>
    ({ kind: "graphics", label })

export const image = (label: string): Data =>
    ({ kind: "image", label })

export const corrupted = (why: string): Data =>
    ({ kind: "corrupted", label: "?????", note: why })

/** Data is passed around by value — never share a reference between two slots. */
export const copyData = (d: Data): Data => ({ ...d })

// --- reading ----------------------------------------------------------------

export const hasTag = (d: Data | null | undefined, tag: string): boolean =>
    d !== null && d !== undefined && (d.tags ?? []).includes(tag)

export const tagged = (d: Data, ...tags: string[]): Data =>
    ({ ...d, tags: [...(d.tags ?? []), ...tags] })

export const isKind = (d: Data | null | undefined, ...kinds: DataKind[]): boolean =>
    d !== null && d !== undefined && kinds.includes(d.kind)

/** One line for the tooltip you get from walking onto an item. */
export const describe = (d: Data): string =>
    `${kindLabel[d.kind]}: ${d.label}` + (d.note ? ` — ${d.note}` : "")