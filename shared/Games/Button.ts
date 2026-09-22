import type { Family, Game } from "../GameClasses/Game"

// ---------------------------------------------------------------------------
// One student at the button. Both groups earn the same points on average;
// they differ only in whether the reward is predictable.
// ---------------------------------------------------------------------------

export type Group = "regular" | "irregular"

export type Presser = {
    group: Group
    presses: number
    points: number
    /** Press count at the last point: presses - lastReward = pressing without reward. */
    lastReward: number
}

/** A point every `every` presses (on average for "irregular"), never more than `maxPoints`. */
export type ButtonRules = { every: number; maxPoints: number }

export type ButtonMsg = { type: "press" } | { type: "reset" }

/** `active()` gates the button — the teacher switches it on. */
export type ButtonCtx = { self: Presser; active: () => boolean }

/** The smaller group, so the split stays even whoever logs in. */
export const nextGroup = (pressers: Family<Presser>): Group => {
    let regular = 0, irregular = 0
    for (const k in pressers) pressers[k].group === "regular" ? regular++ : irregular++
    return regular <= irregular ? "regular" : "irregular"
}

const rewarded = (r: ButtonRules, p: Presser): boolean =>
    p.group === "regular" ? p.presses % r.every === 0 : Math.random() < 1 / r.every

export const ButtonGame = (r: ButtonRules): Game<ButtonMsg, ButtonCtx, Presser> => ({
    initial: () => ({ group: "regular", presses: 0, points: 0, lastReward: 0 }),
    create: (ctx) => ({
        update: () => { },
        receive: (msg) => {
            const p = ctx.self
            if (msg.type === "reset") {
                p.presses = 0; p.points = 0; p.lastReward = 0
                return
            }
            if (!ctx.active()) return
            p.presses++
            if (p.points < r.maxPoints && rewarded(r, p)) {
                p.points++
                p.lastReward = p.presses
            }
        },
        getState: () => ctx,
    }),
    // Students may only press; reset comes from the teacher.
    permit: (msg) => msg.type === "press",
})