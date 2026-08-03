import { ArrayState2D, safeSetState, type State2D } from "../GameClasses/ArrayState2D"
import { Game } from "../GameClasses/Game"
import { Vec2 } from "../Util/Vec2"


export type GameOfLifeMessage = {}

export class GameOfLife extends Game<GameOfLifeMessage, State2D<Boolean>> {
    public state: ArrayState2D<Boolean>
    public constructor(dim = new Vec2(10, 10)) {
        super()
        let initState: State2D<Boolean> = {}
        for (let x = 0; x < dim.x; x++) {
            for (let y = 0; y < dim.y; y++) {
                safeSetState(initState, x, y, Math.random() > 0.5)
            }
        }
        this.state = new ArrayState2D(false, initState, () => false, 1, (curr, neighbour) => {
            let count = 0
            for (let x = -1; x <= 1; x++) {
                for (let y = -1; y <= 1; y++) {
                    if ((x !== 0 || y !== 0) && neighbour(new Vec2(x, y))) { count++ }
                }
            }
            if (curr) { return count === 2 || count === 3 }
            else { return count === 3 }
        })
    }
    public update(): void {
        this.state.update()
    }
    public receive(msg: GameOfLifeMessage): void {
        
    }
    public getState(): State2D<Boolean> {
        return this.state.state
    }
    public setState(state: State2D<Boolean>) {
        this.state.state = state
    }

}