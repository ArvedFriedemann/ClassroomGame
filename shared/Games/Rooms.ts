/**
 * Groups, without a second server. The whole class stays in one game instance;
 * what changes is how many copies of the level that instance runs. Each copy is
 * a group's room, drawn in the same grid, with its own world and its own level
 * progress. Splitting the class is a teleport, not a reconnection.
 *
 * Which room you act in is simply where you stand. Students are fenced into
 * their copy by the level's own walls; a teacher (who may switch on ghost mode)
 * can walk from one group to the next and interact with whatever is in front of
 * them. No separate "which room am I watching" state to keep in step.
 *
 * Everyone starts in PLENUM, which always exists and is always the first copy.
 *
 * This is a hand-written family rather than GameFamily because the key here is
 * a room, not a user: GameFamily's permit asks whether the key *is* the sender,
 * which is right for players and wrong for rooms.
 */

import { GameProd, type Family, type Game, type GameState, type Msgs, type Sender } from "../GameClasses/Game"
import { WorldGame, type WorldMsg, type WorldState } from "./World"
import { LevelsGame, type LevelSpec, type LevelsCtx, type LevelsMsg, type LevelsState } from "./Levels"
import type { MachineSpecs } from "./Machines"
import { inRect, type RoomLayout } from "../Util/RoomLayout"
import type { Vec2 } from "../Util/Vec2"

type RoomSig = {
    world: { msg: WorldMsg, state: WorldState },
    levels: { msg: LevelsMsg, state: LevelsCtx, own: LevelsState },
}

export type RoomState = { world: WorldState, levels: LevelsState }
export type RoomMsg = Msgs<RoomSig>

export const PLENUM = "plenum"

export type RoomsState = {
    /** Which room each player belongs in. Teachers are deliberately absent. */
    assignment: Family<string>
    /** Room ids in grid order. PLENUM is always first. */
    order: string[]
    rooms: Family<RoomState>
}

/** A player, as far as the rooms are concerned: somewhere, possibly moving. */
export type Placed = { pos: Vec2, velocity: number }

export type RoomsCtx = {
    self: RoomsState
    players: () => Family<Placed>
}

export type RoomsMsg =
    /** Replace the whole grouping in one go — split up, or merge back. */
    | { type: "arrange", order: string[], assignment: Family<string> }
    /** Move one student, e.g. because a group came out short. */
    | { type: "move", player: string, room: string }
    /** Anything addressed at one room. */
    | { type: "room", room: string, content: RoomMsg }

export const roomOfIn = (s: RoomsState, player: string): string =>
    s.assignment[player] ?? PLENUM

/** Everyone sharing a room with `player`, including them. */
export const roommates = (s: RoomsState, layout: RoomLayout, player: string, all: Family<Placed>): string[] => {
    const mine = layout.roomAt(all[player]?.pos ?? { x: 0, y: 0 })
    return Object.keys(all).filter(p => layout.roomAt(all[p].pos) === mine)
}

/** Deal players into `count` groups — behind the teacher's "split" button. */
export const dealGroups = (players: string[], count: number): { order: string[], assignment: Family<string> } => {
    const n = Math.max(1, count)
    const order = Array.from({ length: n }, (_, i) => `g${i + 1}`)
    const assignment: Family<string> = {}
    const shuffled = [...players]
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
    }
    shuffled.forEach((p, i) => { assignment[p] = order[i % n] })
    return { order, assignment }
}

/** Back to one big room. */
export const allTogether = (players: string[]): { order: string[], assignment: Family<string> } => {
    const assignment: Family<string> = {}
    players.forEach(p => { assignment[p] = PLENUM })
    return { order: [PLENUM], assignment }
}

export function RoomsGame(
    machines: MachineSpecs,
    levels: LevelSpec[],
    /** The grid for a given set of rooms — the client builds the same one. */
    layoutOf: (order: string[]) => RoomLayout,
): Game<RoomsMsg, RoomsCtx, RoomsState> {

    const Room = GameProd<RoomSig>(
        {
            world: WorldGame(machines),
            levels: LevelsGame(levels, machines),
        },
        {
            levels: (state) => ({ self: state.levels, world: state.world }),
        },
    )

    // `permit` gets no state, so the live context is captured on create. One
    // RoomsGame is created once per process; on the client permit is unused.
    let live: RoomsCtx | null = null

    return {
        initial: () => ({
            assignment: {},
            order: [PLENUM],
            rooms: { [PLENUM]: Room.initial() },
        }),

        create(ctx: RoomsCtx) {
            live = ctx
            const state = ctx.self
            const instances: Family<GameState<RoomMsg, RoomState>> = {}

            const sync = () => {
                if (!state.order.includes(PLENUM)) state.order = [PLENUM, ...state.order]
                for (const id of state.order) {
                    if (!(id in state.rooms)) state.rooms[id] = Room.initial()
                    if (!(id in instances)) instances[id] = Room.create(state.rooms[id])
                }
                for (const id in instances) {
                    if (!state.order.includes(id)) { delete instances[id]; delete state.rooms[id] }
                }
            }

            /**
             * Anyone with an assignment who is not standing in their own copy
             * gets put there: after a regrouping, and after joining late. Not
             * having an assignment is what lets a teacher roam.
             */
            const placeEveryone = () => {
                const layout = layoutOf(state.order)
                const players = ctx.players()
                for (const p in state.assignment) {
                    const player = players[p]
                    if (!player) continue
                    const room = state.assignment[p]
                    if (inRect(player.pos, layout.rectOf(room))) continue
                    player.pos = layout.spawnOf(room)
                    player.velocity = 0
                }
            }

            return {
                update(time: number) {
                    sync()
                    placeEveryone()
                    for (const id in instances) instances[id].update(time)
                },
                receive(msg: RoomsMsg) {
                    switch (msg.type) {
                        case "arrange":
                            state.order = [PLENUM, ...msg.order.filter(r => r !== PLENUM)]
                            state.assignment = { ...msg.assignment }
                            sync()
                            placeEveryone()
                            return
                        case "move":
                            state.assignment[msg.player] = msg.room
                            sync()
                            placeEveryone()
                            return
                        case "room":
                            sync()
                            instances[msg.room]?.receive(msg.content)
                            return
                    }
                },
                getState: () => ctx,
            }
        },

        // Who is where changes a few times per lesson; the level likewise.
        slow: ["assignment", "order", "rooms.*.levels"],

        permit: (msg, sender: Sender) => {
            if (sender.role === "teacher") return true
            if (msg.type !== "room") return false                  // regrouping is teacher-only
            if (live) {
                // You may only act on the copy you are standing in.
                const pos = live.players()[sender.user]?.pos
                const layout = layoutOf(live.self.order)
                if (pos && layout.roomAt(pos) !== msg.room) return false
            }
            return Room.permit?.(msg.content, sender) ?? true
        },
    }
}