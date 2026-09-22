import {
    GameProd,
    GameFamily,
    type Msgs,
    type Family,
    type FamilyMessage,
} from "../GameClasses/Game"
import { ControlGame, set, type ControlCtx, type ControlMsg } from "../GameClasses/Control"
import {
    MovingPlayerGame,
    movingPlayerContext,
    type MovingPlayer,
    type MovingPlayerMsg,
    type MovingPlayersCtx,
} from "./MovingPlayers"
import { polygonEnvironment } from "../Util/Polygons"
import { parsePolygons } from "../Util/SVGPolygons"
import type { XmlElement } from "../Util/XmlElements"
import { ButtonGame, nextGroup, type ButtonMsg, type Presser } from "./Button"
import { Questions, type QuestionsCtx, type QuestionsMsg, type QuestionsState } from "./Questions"

/** Predefined screens the teacher can put over every student's game. */
export type Screen = "none" | "stop" | "buttonGameTask" | "summariseInfotafelTask"

export type Board = {
    /** The button only counts while this is true. */
    active: boolean
    /** The "Door" layer blocks while this is false. */
    door: boolean
    /** Students only see themselves. */
    hidden: boolean
    screen: Screen
}

const board: Board = { active: false, door: false, hidden: false, screen: "none" }

export const rules = { every: 5, maxPoints: 27 }
const button = ButtonGame(rules)

export type PressersCtx = { pressers: Family<Presser>; control: Board }

type Gametype = {
    control: { msg: ControlMsg<Board>; state: ControlCtx<Board>; own: Board }
    player: {
        msg: FamilyMessage<MovingPlayerMsg>
        state: MovingPlayersCtx
        own: Family<MovingPlayer>
    }
    quiz: { msg: QuestionsMsg; state: QuestionsCtx; own: QuestionsState }
    button: { msg: FamilyMessage<ButtonMsg>; state: PressersCtx; own: Family<Presser> }
}

export const DoveGame = (layers: Family<XmlElement>) => {
    const floor = parsePolygons(layers["Walls"])
    const doorOpen = polygonEnvironment(floor)
    const doorShut = polygonEnvironment(floor, parsePolygons(layers["Door"]))

    return GameProd<Gametype>(
        {
            control: ControlGame(board),
            player: GameFamily(
                MovingPlayerGame(32, undefined, { x: 60, y: 140 }),
                (ctx: MovingPlayersCtx) => ctx.players,
                movingPlayerContext,
            ),            
            quiz: Questions,
            button: GameFamily(
                button,
                (ctx: PressersCtx) => ctx.pressers,
                (ctx, key) => ({
                    self: ctx.pressers[key],
                    active: () => ctx.control.active,
                }),
            ),
        },
        {
            control: (state) => ({ self: state.control }),
            player: (state) => ({
                players: state.player,
                environment: {
                    canMove: (from, to) =>
                        (state.control.door ? doorOpen : doorShut).canMove(from, to),
                },
            }),
            quiz: (state) => ({ self: state.quiz }),
            button: (state) => ({
                // Every player gets a group on arrival, into the smaller one.
                get pressers() {
                    for (const k in state.player)
                        if (!(k in state.button))
                            state.button[k] = { ...button.initial(), group: nextGroup(state.button) }
                    return state.button
                },
                control: state.control,
            }),
        },
    )
}

// ---------------------------------------------------------------------------
// Messages. join/leave stay server-side.
// ---------------------------------------------------------------------------

export type DoveGameMsg = Msgs<Gametype>

export const playerJoined = (key: string): DoveGameMsg =>
    ({ type: "player", content: { kind: "join", key } })

export const playerLeft = (key: string): DoveGameMsg =>
    ({ type: "player", content: { kind: "leave", key } })

export const playerInput = (key: string, content: MovingPlayerMsg): DoveGameMsg =>
    ({ type: "player", content: { kind: "msg", key, content } })

export const press = (key: string): DoveGameMsg =>
    ({ type: "button", content: { kind: "msg", key, content: { type: "press" } } })

export const resetPresser = (key: string): DoveGameMsg =>
    ({ type: "button", content: { kind: "msg", key, content: { type: "reset" } } })

export const control = <K extends keyof Board & string>(
    key: K,
    value: Board[K],
): DoveGameMsg => ({ type: "control", content: set<Board, K>(key, value) })