/**
 * The Computerraum game, assembled from the subgames. Same shape as
 * TestGame.ts: build it once from the parsed level, on the client and on the
 * server, and let createSyncedStore keep the two in step.
 *
 * The level is drawn several times in a grid, one copy per group. Player
 * positions are global (which copy you are in is where you stand); everything
 * inside a room — items on the floor, machine slots — is in the level's own
 * local coordinates, so `ComputerRoom.ts` never has to know about the grid.
 */

import { GameProd, GameFamily, type Msgs, type Family, type FamilyMessage } from "../GameClasses/Game"
import {
    MovingPlayerGame, movingPlayerContext,
    type MovingPlayer, type MovingPlayerMsg, type MovingPlayersCtx,
} from "./MovingPlayers"
import { polygonEnvironment } from "../Util/Polygons"
import { parsePolygons } from "../Util/SVGPolygons"
import type { XmlElement } from "../Util/XmlElements"
import { gridEnvironment, gridLayout, offsetEnvironment, type RoomLayout } from "../Util/RoomLayout"
import type { Vec2 } from "../Util/Vec2"

import { RoomsGame, type RoomMsg, type RoomsCtx, type RoomsMsg, type RoomsState } from "./Rooms"
import type { WorldMsg } from "./World"
import type { LevelsMsg } from "./Levels"
import { ChatGame, type ChatMsg, type ChatState } from "./Chat"
import { Questions, type QuestionsCtx, type QuestionsMsg, type QuestionsState } from "./Questions"
import { machines, levels, SPAWN, GRID, WALL_OFFSET } from "../Levels/ComputerRoom"

export const PLAYER_SPEED = 60

export type Level = {
    layers: { [s: string]: XmlElement },
    viewport: { vx: number, vy: number, vw: number, vh: number },
}

/**
 * The grid for a set of rooms. Client and server must agree, so both call this
 * rather than laying copies out themselves.
 */
export const computerLayout = (order: string[], viewport: Level["viewport"]): RoomLayout =>
    gridLayout(order, { x: viewport.vw, y: viewport.vh }, { ...GRID, spawn: SPAWN })

type ComputerGameType = {
    player: {
        msg: FamilyMessage<MovingPlayerMsg>,
        state: MovingPlayersCtx,
        own: Family<MovingPlayer>,
    },
    rooms: {
        msg: RoomsMsg,
        state: RoomsCtx,
        own: RoomsState,
    },
    chat: {
        msg: ChatMsg,
        state: ChatState,
    },
    quiz: {
        msg: QuestionsMsg,
        state: QuestionsCtx,
        own: QuestionsState,
    },
}

export const ComputerGame = (level: Level) => {
    const walls = offsetEnvironment(
        polygonEnvironment(parsePolygons(level.layers["Walls"])),
        WALL_OFFSET,
    )
    const layoutOf = (order: string[]) => computerLayout(order, level.viewport)

    return GameProd<ComputerGameType>(
        {
            player: GameFamily(
                MovingPlayerGame(PLAYER_SPEED),
                (ctx: MovingPlayersCtx) => ctx.players,
                movingPlayerContext,
            ),
            rooms: RoomsGame(machines, levels, layoutOf),
            chat: ChatGame(),
            quiz: Questions,
        },
        {
            // One copy's walls, lifted to every copy in the grid.
            player: (state) => ({
                players: state.player,
                environment: gridEnvironment(walls, () => layoutOf(state.rooms.order)),
            }),
            rooms: (state) => ({ self: state.rooms, players: () => state.player }),
            quiz: (state) => ({ self: state.quiz }),
        },
    )
}

export type ComputerGameMsg = Msgs<ComputerGameType>

// --- message constructors ---------------------------------------------------
// join/leave stay with the socket layer; the client can only reach the rest.

export const playerJoined = (key: string): ComputerGameMsg =>
    ({ type: "player", content: { kind: "join", key } })

export const playerLeft = (key: string): ComputerGameMsg =>
    ({ type: "player", content: { kind: "leave", key } })

export const playerInput = (key: string, content: MovingPlayerMsg): ComputerGameMsg =>
    ({ type: "player", content: { kind: "msg", key, content } })

export const toRoom = (room: string, content: RoomMsg): ComputerGameMsg =>
    ({ type: "rooms", content: { type: "room", room, content } })

const toWorld = (room: string, content: WorldMsg): ComputerGameMsg =>
    toRoom(room, { type: "world", content })

const toLevels = (room: string, content: LevelsMsg): ComputerGameMsg =>
    toRoom(room, { type: "levels", content })

export const setPower = (room: string, on: boolean): ComputerGameMsg =>
    toWorld(room, { type: "power", on })

export const pickUp = (room: string, player: string, item: string): ComputerGameMsg =>
    toWorld(room, { type: "pickUp", player, item })

/** `pos` is local to the room — convert with layout.localOf before sending. */
export const drop = (room: string, player: string, pos: Vec2): ComputerGameMsg =>
    toWorld(room, { type: "drop", player, pos })

export const insert = (room: string, player: string, machine: string, slot: string): ComputerGameMsg =>
    toWorld(room, { type: "insert", player, machine, slot })

export const take = (room: string, player: string, machine: string, slot: string): ComputerGameMsg =>
    toWorld(room, { type: "take", player, machine, slot })

export const gotoLevel = (room: string, index: number): ComputerGameMsg =>
    toLevels(room, { type: "goto", index })

export const nextLevel = (room: string): ComputerGameMsg =>
    toLevels(room, { type: "next" })

export const restartLevel = (room: string): ComputerGameMsg =>
    toLevels(room, { type: "restart" })

export const arrange = (order: string[], assignment: Family<string>): ComputerGameMsg =>
    ({ type: "rooms", content: { type: "arrange", order, assignment } })

export const moveToRoom = (player: string, room: string): ComputerGameMsg =>
    ({ type: "rooms", content: { type: "move", player, room } })

export const say = (player: string, text: string): ComputerGameMsg =>
    ({ type: "chat", content: { type: "say", player, text } })

export const quizMsg = (content: QuestionsMsg): ComputerGameMsg =>
    ({ type: "quiz", content })