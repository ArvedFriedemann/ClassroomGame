/**
 * Levels are a thin layer over the world: each one resets it, scatters the
 * items it wants lying around, and watches for its goal to become true. The
 * goal is a predicate on the world, so a level is just data — adding one means
 * appending to a list, not writing a game.
 */

import type { Game, Sender } from "../GameClasses/Game"
import type { MachineSpecs } from "./Machines"
import { type WorldState, resetWorld } from "./World"

export type LevelSpec = {
    id: string
    title: string
    /** What the group is asked to do. Shown at the start and in the menu. */
    briefing: string
    hint?: string
    /** Seconds to beat, for the levels that are about speed. */
    parSeconds?: number
    /** Runs on a freshly reset world: place the items this level needs. */
    setup?: (w: WorldState) => void
    goal: (w: WorldState) => boolean
}

export type LevelsState = {
    current: number
    solved: boolean
    /** Wall-clock times; 0 means "not yet". */
    startedAt: number
    solvedAt: number
}

export type LevelsCtx = { self: LevelsState, world: WorldState }

export type LevelsMsg =
    | { type: "goto", index: number }
    | { type: "next" }
    | { type: "restart" }

export const elapsed = (s: LevelsState, now: number = Date.now()): number =>
    s.startedAt === 0 ? 0 : ((s.solvedAt || now) - s.startedAt) / 1000

export function LevelsGame(levels: LevelSpec[], specs: MachineSpecs): Game<LevelsMsg, LevelsCtx, LevelsState> {
    return {
        initial: () => ({ current: 0, solved: false, startedAt: 0, solvedAt: 0 }),

        create(ctx) {
            const s = ctx.self

            const start = (index: number) => {
                const i = Math.max(0, Math.min(levels.length - 1, index))
                resetWorld(ctx.world, specs)
                levels[i]?.setup?.(ctx.world)
                s.current = i
                s.solved = false
                s.startedAt = Date.now()
                s.solvedAt = 0
            }

            return {
                update(_time: number) {
                    if (s.startedAt === 0) { start(s.current); return }   // first tick sets level 0 up
                    if (s.solved) return
                    if (levels[s.current]?.goal(ctx.world)) {
                        s.solved = true
                        s.solvedAt = Date.now()
                    }
                },
                receive(msg: LevelsMsg) {
                    switch (msg.type) {
                        case "goto": start(msg.index); return
                        case "next": start(s.current + 1); return
                        case "restart": start(s.current); return
                    }
                },
                getState: () => ctx,
            }
        },

        // Nothing here changes from tick to tick, so it rides the slow channel.
        slow: "*",

        // Which level a group is on is the teacher's call.
        permit: (_msg, sender: Sender) => sender.role === "teacher",
    }
}