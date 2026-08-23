/**
 * The Computerraum itself: which layer of Computerlevel.svg is which machine,
 * what each machine does with what you feed it, and the sequence of levels.
 *
 * This is the file to edit when tuning the lesson. Everything else is machinery.
 *
 * All coordinates here are local to one copy of the level, as drawn in
 * Inkscape. The grid of copies is Rooms.ts's business, not this file's.
 */

import type { Vec2 } from "../Util/Vec2"
import {
    type Data,
    file, graphics, image, input, program, corrupted, tagged, isKind, hasTag,
} from "../Games/Data"
import type { MachineSpecs, SlotSpec, Slots } from "../Games/Machines"
import { type WorldState, placeItem, slotData, anyData } from "../Games/World"
import type { LevelSpec } from "../Games/Levels"

// --- geometry ---------------------------------------------------------------
// Level coordinates, taken from the SVG. Adjust once you see where things land.

export const SPAWN: Vec2 = { x: 150, y: 430 }

/**
 * The translate that every layer in Computerlevel.svg carries. Only needed
 * because the wall polygons come out of the parser in raw path coordinates;
 * set it to { x: 0, y: 0 } as soon as parsePolygons applies layer transforms.
 */
export const WALL_OFFSET: Vec2 = { x: -22.233725, y: 132.23223 }

/** How the copies are arranged when the class is split up. */
export const GRID = { columns: 4, gap: 80 }

/** Free floor next to the machines, where loose items are laid out. */
const SHELF: Vec2[] = [
    { x: 140, y: 240 }, { x: 140, y: 275 }, { x: 140, y: 310 },
    { x: 285, y: 282 }, { x: 320, y: 282 }, { x: 290, y: 420 },
]

// --- programs ---------------------------------------------------------------
// A program is data like any other; `id` decides what the CPU does with it.

export const MALPROGRAMM = program("Malprogramm", "malen")
export const SCHREIBPROGRAMM = program("Schreibprogramm", "schreiben", true)
export const RECHENPROGRAMM = program("Rechenprogramm", "rechnen")

export const URLAUBSFOTO = file("Urlaubsfoto.dat", "roh, noch nicht bearbeitet")
export const HAUSAUFGABE = file("Hausaufgabe.txt", "halb fertig")
export const MESSWERTE = file("Messwerte.csv", "Zahlen aus dem Physikversuch")

// --- machine behaviour ------------------------------------------------------

const slot = (id: string, label: string, element: string, accepts: SlotSpec["accepts"], required = true): SlotSpec =>
    ({ id, label, element, accepts, required })

/** Everything the CPU produces when it is fed something that is not a program. */
const cpuGarbage = (why: string): Slots => ({
    "out-new": corrupted(why),
    "out-changed": corrupted(why),
    "out-graphics": corrupted(why),
})

const cpuRun = (inp: Slots): Slots => {
    const p = inp["program"], f = inp["file"], u = inp["input"]

    if (!isKind(p, "program")) {
        return cpuGarbage(`„${p?.label ?? "nichts"}“ ist kein Programm — der Prozessor hat Unsinn ausgeführt.`)
    }
    if (f !== null && !isKind(f, "file")) {
        return cpuGarbage(`„${f!.label}“ ist keine Datei, die dieses Programm bearbeiten kann.`)
    }
    if (u !== null && !isKind(u, "input")) {
        return cpuGarbage(`„${u!.label}“ ist keine Benutzereingabe.`)
    }

    const name = f!.label
    const withInput = u !== null
    const marks = ["cpu", p!.program!, ...(withInput ? ["mit-eingabe"] : [])]

    switch (p!.program) {
        case "malen":
            return {
                "out-changed": tagged(file(name, "vom Malprogramm bearbeitet"), ...marks),
                "out-graphics": tagged(graphics(`Zeichenbefehle für ${name}`), ...marks),
            }
        case "schreiben":
            return {
                "out-changed": tagged(
                    file(name, withInput ? `ergänzt um „${u!.label}“` : "unverändert"),
                    ...marks,
                ),
            }
        case "rechnen":
            return {
                "out-new": tagged(file("Ergebnis.txt", `ausgerechnet aus ${name}`), ...marks),
                "out-changed": tagged(file(name, "mit Ergebnisspalte"), ...marks),
                "out-graphics": tagged(graphics(`Diagramm zu ${name}`), ...marks),
            }
        default:
            return cpuGarbage("Dieses Programm kennt der Prozessor nicht.")
    }
}

export const machines: MachineSpecs = {
    power: {
        label: "Netzschalter",
        element: "PowerOn",
        isSwitch: true,
        states: { on: "PowerOn", off: "PowerOff" },
        info: "Ohne Strom passiert gar nichts. Und beim Ausschalten ist alles weg, "
            + "was nicht im Speicher liegt.",
    },

    cpu: {
        label: "CPU",
        element: "CPU",
        duration: 1500,
        info: "Der Prozessor. Er führt ein Programm aus. Dazu braucht er das Programm selbst, "
            + "die Daten, an denen gearbeitet werden soll, und manchmal eine Eingabe von dir. "
            + "Heraus kommen eine neue Datei, die geänderte Datei und Zeichenbefehle "
            + "für die Grafikkarte — je nachdem, was das Programm tut. "
            + "Der Prozessor prüft nicht, was du hineinsteckst — er führt es aus.",
        inputs: [
            slot("program", "Programm", "CPUProgramminput", ["program"]),
            slot("file", "Datei", "CPUInput1", ["file"]),
            slot("input", "Benutzereingabe", "CPUInput2", ["input"], false),
        ],
        outputs: [
            slot("out-new", "neue Datei", "CPUOutput1", ["file"]),
            slot("out-changed", "geänderte Datei", "CPUOutput2", ["file"]),
            slot("out-graphics", "Zeichenbefehle", "CPUOutput3", ["graphics"]),
        ],
        // A program that asks the user something waits until it has an answer.
        canRun: (inp) => !(inp["program"]?.needsInput) || inp["input"] !== null,
        run: cpuRun,
    },

    gpu: {
        label: "GPU",
        element: "GPU",
        duration: 800,
        info: "Die Grafikkarte. Sie kann nur eins, das aber sehr schnell: aus Zeichenbefehlen "
            + "ein Bild machen. Alles andere versteht sie nicht.",
        inputs: [slot("in", "Zeichenbefehle", "GPUInput", ["graphics"])],
        outputs: [slot("out", "Bild", "GPUOutput", ["image"])],
        run: (inp) => {
            const g = inp["in"]
            if (!isKind(g, "graphics")) {
                return { out: corrupted(`Die Grafikkarte konnte mit „${g?.label ?? "nichts"}“ nichts anfangen.`) }
            }
            return { out: tagged(image(g!.label.replace(/^Zeichenbefehle für /, "Bild von ")), ...(g!.tags ?? []), "gpu") }
        },
    },

    speicher: {
        label: "Speicher",
        element: "Speicher",
        permanent: true,
        copyOnTake: true,
        replaceOnInsert: true,
        info: "Der Speicher vergisst nichts, auch nicht beim Ausschalten. Du kannst etwas "
            + "herausholen — es bleibt trotzdem drin, du bekommst eine Kopie. Und du kannst "
            + "einen Platz neu belegen — dann ist das Alte weg. Löschen kannst du nichts.",
        inputs: Array.from({ length: 9 }, (_, i) =>
            slot(String(i + 1), `Platz ${i + 1}`, `Speicherslot${i + 1}`,
                ["file", "image", "program", "graphics", "input", "corrupted"])),
    },

    bildschirm: {
        label: "Bildschirm",
        element: "BildschirmAus",
        displays: true,
        states: { on: "BildschirmAn", off: "BildschirmAus" },
        info: "Der Bildschirm ist kein Computer. Er zeigt nur an, was ihm gegeben wird — "
            + "ein fertiges Bild. Rechnen kann er nicht.",
        inputs: [slot("in", "Bild", "BildschirmInput", ["image"])],
    },

    tastatur: {
        label: "Tastatur",
        element: "TastaturOutput",
        duration: 400,
        info: "Die Tastatur erzeugt Eingaben: das, was du dem Programm sagst.",
        outputs: [slot("out", "Eingabe", "TastaturOutput", ["input"])],
        run: () => ({ out: input("Getippter Text") }),
    },

    maus: {
        label: "Maus",
        element: "MausOutput",
        duration: 400,
        info: "Die Maus erzeugt auch Eingaben — sie zeigt dem Programm, wohin du geklickt hast.",
        outputs: [slot("out", "Eingabe", "MausOutput", ["input"])],
        run: () => ({ out: input("Mausklick") }),
    },
}

// --- levels -----------------------------------------------------------------

const lay = (w: WorldState, items: Data[]) =>
    items.forEach((d, i) => placeItem(w, d, SHELF[i % SHELF.length]))

const displayed = (w: WorldState): Data | null => slotData(w, "bildschirm", "in")
const inMemory = (w: WorldState, p: (d: Data) => boolean): boolean =>
    Object.values(w.machines["speicher"]?.slots ?? {}).some(d => d !== null && p(d))

export const levels: LevelSpec[] = [
    {
        id: "strom",
        title: "1 — Strom an",
        briefing: "Findet den Netzschalter und schaltet den Computer ein. Holt euch danach "
            + "je eine Eingabe von Tastatur oder Maus und schaut sie euch an.",
        hint: "Leertaste drücken, wenn ihr auf etwas steht.",
        goal: (w) => w.power && anyData(w, d => d.kind === "input"),
    },
    {
        id: "erste-datei",
        title: "2 — Ein Programm ausführen",
        briefing: "Steckt das Malprogramm in den Programmsteckplatz der CPU und das Urlaubsfoto "
            + "in den Datensteckplatz. Holt euch heraus, was dabei entsteht.",
        setup: (w) => lay(w, [MALPROGRAMM, URLAUBSFOTO]),
        goal: (w) => anyData(w, d => hasTag(d, "malen") && d.kind === "file"),
        // the Malprogramm writes into "geänderte Datei", not "neue Datei"
    },
    {
        id: "bild",
        title: "3 — Ein Bild auf den Bildschirm",
        briefing: "Die CPU gibt Zeichenbefehle aus. Bringt sie zur Grafikkarte und das fertige "
            + "Bild zum Bildschirm.",
        setup: (w) => lay(w, [MALPROGRAMM, URLAUBSFOTO]),
        goal: (w) => isKind(displayed(w), "image"),
    },
    {
        id: "kaputt",
        title: "4 — Absichtlich kaputt",
        briefing: "Was passiert, wenn eine Datei im Programmsteckplatz landet? Oder ein Bild in "
            + "der Grafikkarte? Probiert es aus und schaut euch das Ergebnis an.",
        hint: "Danach: wie bekommt ihr trotzdem noch ein richtiges Bild auf den Bildschirm?",
        setup: (w) => lay(w, [MALPROGRAMM, URLAUBSFOTO, HAUSAUFGABE]),
        goal: (w) => anyData(w, d => d.kind === "corrupted") && isKind(displayed(w), "image"),
    },
    {
        id: "eingabe",
        title: "5 — Der Computer fragt zurück",
        briefing: "Das Schreibprogramm braucht eine Eingabe von euch, sonst läuft es nicht. "
            + "Holt eine von der Tastatur.",
        setup: (w) => lay(w, [SCHREIBPROGRAMM, HAUSAUFGABE]),
        goal: (w) => anyData(w, d => hasTag(d, "mit-eingabe")),
    },
    {
        id: "speicher",
        title: "6 — Was den Neustart überlebt",
        briefing: "Legt ein fertiges Bild in den Speicher. Schaltet dann den Strom aus und wieder "
            + "an — und bringt das Bild noch einmal auf den Bildschirm, ohne es neu zu erzeugen.",
        hint: "Aus dem Speicher nehmen heißt kopieren: das Original bleibt liegen.",
        setup: (w) => lay(w, [MALPROGRAMM, URLAUBSFOTO]),
        goal: (w) => w.cycles >= 2 && inMemory(w, d => d.kind === "image") && isKind(displayed(w), "image"),
    },
    {
        id: "schnell",
        title: "7 — Auf Zeit",
        briefing: "Dasselbe noch einmal, aber schnell: Diagramm aus den Messwerten, über die "
            + "Grafikkarte, auf den Bildschirm. Teilt euch auf.",
        parSeconds: 90,
        setup: (w) => lay(w, [RECHENPROGRAMM, MESSWERTE, MALPROGRAMM, URLAUBSFOTO]),
        goal: (w) => isKind(displayed(w), "image") && anyData(w, d => hasTag(d, "rechnen")),
    },
]