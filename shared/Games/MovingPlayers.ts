import { add, normalise, scale, type Vec2 } from '../Util/Vec2'
import { type BooleanEnvironment } from '../GameClasses/BooleanEnvironment'
import { type Game, type Family, type Sender } from '../GameClasses/Game'
import type { Role } from '../GameClasses/Roles'

export type MovingPlayer = { pos: Vec2, direction: Vec2, lastDirection: Vec2, velocity: number, speedFactor: number, ghost: boolean }
export type MovingPlayerCtx = { self: MovingPlayer, environment: BooleanEnvironment }

export type MovingPlayerMsg =
    { type: "start", direction: Vec2 }
    | { type: "stop" }
    | { type: "teleport", position: Vec2 }
    | { type: "toggleGhost" }
    | { type: "sprint", factor: number }

export function MovingPlayerGame(playerSpeed = 1, maxSprint = 2, home = {x:0, y:0}): Game<MovingPlayerMsg, MovingPlayerCtx, MovingPlayer> {
    return {
        initial() {
            return { pos: home, direction: { x: 1, y: 0 }, lastDirection: { x: 1, y: 0 }, velocity: 0, speedFactor: 1, ghost: false }
        },
        create(ctx) {
            return {
                update(time: number = 1) {
                    const speed = ctx.self.velocity * (ctx.self.speedFactor ?? 1)
                    const target = add(ctx.self.pos, scale(ctx.self.direction, speed * time / 1000))
                    if (!ctx.self.ghost) {
                        ctx.self.pos = ctx.environment.canMove(ctx.self.pos, target)
                    } else {
                        ctx.self.pos = target
                    }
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
                        case 'toggleGhost':
                            ctx.self.ghost = !ctx.self.ghost
                            break;
                        case 'sprint':
                            ctx.self.speedFactor = Math.max(1, msg.factor)
                            break;
                    }
                },
                getState() { return ctx }
            }
        },
        permit: (msg: MovingPlayerMsg, sender: Sender) => {
            if (msg.type === "toggleGhost") { return sender.role === "teacher" }
            if (msg.type === "teleport") { return sender.role === "teacher" }
            if (msg.type === "sprint") { return msg.factor <= maxSprint || sender.role === "teacher" }
            return true
        }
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