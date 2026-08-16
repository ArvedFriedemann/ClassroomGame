import { add, normalise, scale, type Vec2 } from '../Util/Vec2'
import { type BooleanEnvironment } from '../GameClasses/BooleanEnvironment'
import { type Game, type Family } from '../GameClasses/Game'

export type MovingPlayer = { pos: Vec2, velocity: Vec2 }
export type MovingPlayerCtx = { self: MovingPlayer, environment: BooleanEnvironment }

export type MovingPlayerMsg =
    { type: "start", direction: Vec2 }
    | { type: "stop" }
    | { type: "teleport", position: Vec2 }

export function MovingPlayerGame(playerSpeed = 1): Game<MovingPlayerMsg, MovingPlayerCtx, MovingPlayer> {
    return {
        initial() {
            return { pos: { x: 0, y: 0 }, velocity: { x: 0, y: 0 } }
        },
        create(ctx) {
            return {
                update(time: number = 1) {
                    const target = add(ctx.self.pos, scale(ctx.self.velocity, time / 1000))
                    ctx.self.pos = ctx.environment.canMove(ctx.self.pos, target)
                },
                receive(msg) {
                    switch (msg.type) {
                        case 'start':
                            ctx.self.velocity = scale(normalise(msg.direction), playerSpeed)
                            break;
                        case 'stop':
                            ctx.self.velocity = { x: 0, y: 0 }
                            break;
                        case 'teleport':
                            ctx.self.pos = msg.position
                            ctx.self.velocity = { x: 0, y: 0 }
                            break;
                    }
                },
                getState() { return ctx }
            }
        },
    }
}

export type MovingPlayersCtx = { players: Family<MovingPlayer>, environment: BooleanEnvironment }

export const movingPlayerContext = (ctx: MovingPlayersCtx, key: string): MovingPlayerCtx =>
    ({ self: ctx.players[key], environment: ctx.environment })