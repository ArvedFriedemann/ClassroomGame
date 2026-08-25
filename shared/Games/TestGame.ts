import { GameProd, type Msgs, GameFamily, type Family, type FamilyMessage  } from "../GameClasses/Game";
import {
    MovingPlayerGame,
    movingPlayerContext,
    type MovingPlayer,
    type MovingPlayerMsg,
    type MovingPlayersCtx,
} from "./MovingPlayers";
import { polygonEnvironment } from "../Util/Polygons";
import { parsePolygons } from "../Util/SVGPolygons";
import type { XmlElement } from "../Util/XmlElements";
import { Questions, type QuestionsCtx, type QuestionsMsg, type QuestionsState } from "./Questions";

type Gametype = {
    player: {
        msg: FamilyMessage<MovingPlayerMsg>,
        state: MovingPlayersCtx,
        own: Family<MovingPlayer>,
    },
    quiz: {
        msg: QuestionsMsg,
        state: QuestionsCtx,
        own: QuestionsState,
    },
}

export const TestGame = (layers: { [s: string]: XmlElement }) => {
    const environment = polygonEnvironment(parsePolygons(layers["Walls"]))

    return GameProd<Gametype>(
        {
            player: GameFamily(
                MovingPlayerGame(32, undefined, {x: 200, y: 50}),
                (ctx: MovingPlayersCtx) => ctx.players,
                movingPlayerContext,
            ),
            quiz: Questions,
        },
        {
            player: (state) => ({ players: state.player, environment }),
            quiz: (state) => ({ self: state.quiz }),
        },
    )
}

// ---------------------------------------------------------------------------
// Message constructors. join/leave are emitted by the socket layer only; the
// client can reach `playerInput` and nothing else.
// ---------------------------------------------------------------------------

export type TestGameMsg = Msgs<Gametype>

export const playerJoined = (key: string): TestGameMsg =>
    ({ type: "player", content: { kind: "join", key } })

export const playerLeft = (key: string): TestGameMsg =>
    ({ type: "player", content: { kind: "leave", key } })

export const playerInput = (key: string, content: MovingPlayerMsg): TestGameMsg =>
    ({ type: "player", content: { kind: "msg", key, content } })


export const quizMsg = (content: QuestionsMsg): TestGameMsg =>
    ({ type: "quiz", content })