import { Vec2 } from '../Util/Vec2'
import { BooleanEnvironment } from './BooleanEnvironment'

export type PlayerState = { name: string, pos: Vec2, velocity: Vec2 }

export class MovingPlayerState {
    
    public constructor (
        public readonly environment: BooleanEnvironment,
        public readonly players: {[name: string]: PlayerState } = {}
    ){}

    addPlayer(name: string, pos = new Vec2()): boolean {
        if(name in this.players){ return false }
        this.players[name] = {name, pos, velocity: new Vec2() }
        return true
    }

    stopPlayer(name: string){
        if(name in this.players){
            this.players[name].velocity = new Vec2()
        }
    }

    setVelocityOf(name: string, vel: Vec2){
        if(name in this.players){
            this.players[name].velocity = vel
        }
    }

    update(time: number = 1){
        for(const p in this.players){
            const currPos = this.players[p].pos
            const newPos = currPos.add(this.players[p].velocity.scale(time))
            const target = this.environment.canMove(currPos, newPos)
            this.players[p].pos = target
            // if(!target.equals(newPos)){ this.stopPlayer(p) } // might be done by just releasing the walking button
        }
    }

}