import type { Game } from "./Game"
import type { Role } from "./Roles";

/**
 * A flat record of values that only one role may change. Phases, doors,
 * toggles, difficulty, whatever a level needs from the teacher's panel.
 *
 *   type Board = { phase: "lobby" | "shopping"; markt: boolean }
 *   control: ControlGame<Board>({ phase: "lobby", markt: false })
 *
 * Keys are fixed by the initial record — unknown keys are rejected, so the
 * board doubles as the whitelist.
 */
export type ControlCtx<T> = { self: T }
export type ControlMsg<T> =
    { [K in keyof T & string]: { type: "set"; key: K; value: T[K] } }[keyof T & string]

export const ControlGame = <T extends object>(
    initial: T,
    role: Role = "teacher",
): Game<ControlMsg<T>, ControlCtx<T>, T> => ({
    initial: () => ({ ...initial }),
    create: (ctx) => ({
        update: () => { },
        receive: (m) => {
            if (m.key in ctx.self) (ctx.self as Record<string, unknown>)[m.key] = m.value
        },
        getState: () => ctx,
    }),
    slow: "*",
    permit: (_m, s) => s.role === role,
})

export const set = <T, K extends keyof T & string>(key: K, value: T[K]): ControlMsg<T> =>
    ({ type: "set", key, value }) as ControlMsg<T>