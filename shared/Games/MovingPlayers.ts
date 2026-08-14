import { add, normalise, scale, type Vec2 } from '../Util/Vec2'
import { type BooleanEnvironment } from '../GameClasses/BooleanEnvironment'
import { type Game } from '../GameClasses/Game'

export type PlayerState = { name: string, pos: Vec2, velocity: Vec2 }
export type MultiplayerState = { [name: string]: PlayerState }
export type MovingPlayerState = { environment: BooleanEnvironment, players: MultiplayerState }
export type MovingPlayerMsg =
    { type: "start", player: string, direction: Vec2 }
    | { type: "stop", player: string, direction: Vec2 }
    | { type: "connect", player: string }
    | { type: "teleport", player: string, position: Vec2 }

export function MovingPlayerGame(playerSpeed = 1): Game<MovingPlayerMsg, MovingPlayerState, MultiplayerState> {
    return {
        initial() {
            return {}
        },
        create(state) {
            return {
                update(time: number = 1) {
                    for (const p in state.players) {
                        const currPos = state.players[p].pos
                        const newPos = add(currPos, scale(state.players[p].velocity, time/1000))
                        const target = state.environment.canMove(currPos, newPos)
                        state.players[p].pos = target
                        // if(!target.equals(newPos)){ this.stopPlayer(p) } // might be done by just releasing the walking button
                    }
                },
                receive(msg) {
                    switch (msg.type) {
                        case 'start':
                            if (msg.player in state.players) {
                                state.players[msg.player].velocity = scale(normalise(msg.direction), playerSpeed)
                            }
                            break;
                        case 'stop':
                            if (msg.player in state.players) {
                                state.players[msg.player].velocity = { x: 0, y: 0 }
                            }
                            break;
                        case 'connect':
                             if (msg.player in state.players) { break }
                             state.players[msg.player] = { name: msg.player, pos: { x: 0, y: 0 }, velocity: { x: 0, y: 0 } }
                            break;
                        case 'teleport':
                            if (msg.player in state.players) {
                                state.players[msg.player].pos = { x: 0, y: 0 }
                                state.players[msg.player].velocity = { x: 0, y: 0 }
                            }
                            break;
                    }
                },
                getState() { return state }
            }
        },
    }
}