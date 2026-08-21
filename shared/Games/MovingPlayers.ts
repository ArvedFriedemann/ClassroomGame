import { add, normalise, scale, type Vec2 } from '../Util/Vec2'
import { type BooleanEnvironment } from '../GameClasses/BooleanEnvironment'
import { type Game, type Family } from '../GameClasses/Game'

export type MovingPlayer = { pos: Vec2, direction: Vec2, lastDirection: Vec2, velocity: number }
export type MovingPlayerCtx = { self: MovingPlayer, environment: BooleanEnvironment }

export type MovingPlayerMsg =
    { type: "start", direction: Vec2 }
    | { type: "stop" }
    | { type: "teleport", position: Vec2 }

export function MovingPlayerGame(playerSpeed = 1): Game<MovingPlayerMsg, MovingPlayerCtx, MovingPlayer> {
    return {
        initial() {
            return { pos: { x: 0, y: 0 }, direction: { x: 1, y: 0 }, lastDirection: { x: 1, y: 0 }, velocity: 0 }
        },
        create(ctx) {
            return {
                update(time: number = 1) {
                    const target = add(ctx.self.pos, scale(ctx.self.direction, ctx.self.velocity * time / 1000))
                    ctx.self.pos = ctx.environment.canMove(ctx.self.pos, target)
                },
                receive(msg) {
                    switch (msg.type) {
                        case 'start':
                            ctx.self.lastDirection = ctx.self.direction
                            ctx.self.direction = normalise(msg.direction)
                            ctx.self.velocity = playerSpeed
                            break;
                        case 'stop':
                            ctx.self.velocity = 0
                            break;
                        case 'teleport':
                            ctx.self.pos = msg.position
                            ctx.self.velocity = 0
                            break;
                    }
                },
                getState() { return ctx }
            }
        },
    }
}

export function pointsLeft(mp: MovingPlayer): boolean {
    return mp.direction.x < 0 || (mp.direction.x == 0 && mp.lastDirection.x < 0)
}

export function moves(mp: MovingPlayer): boolean {
    return mp.velocity !== 0
}

export type MovingPlayersCtx = { players: Family<MovingPlayer>, environment: BooleanEnvironment }

export const movingPlayerContext = (ctx: MovingPlayersCtx, key: string): MovingPlayerCtx =>
    ({ self: ctx.players[key], environment: ctx.environment })