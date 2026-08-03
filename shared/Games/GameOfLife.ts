import { ArrayState2D, safeSetState, type State2D } from "../GameClasses/ArrayState2D"
import { Game } from "../GameClasses/Game"
import { Vec2 } from "../Util/Vec2"


export type GameOfLifeMessage = {}

function randomInitState(dim = new Vec2(10, 10)): State2D<boolean> {
    let initState: State2D<boolean> = {}
    for (let x = 0; x < dim.x; x++) {
        for (let y = 0; y < dim.y; y++) {
            safeSetState(initState, x, y, Math.random() > 0.5)
        }
    }
    return initState
}

export class GameOfLife extends Game<GameOfLifeMessage, State2D<boolean>> {
    public readonly arrState: ArrayState2D<boolean>
    public constructor(dim = new Vec2(10, 10), initState: State2D<boolean> = randomInitState(dim)) {
        super(initState)
        this.arrState = new ArrayState2D(false, initState, () => false, 1, (curr, neighbour) => {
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
        this.arrState.update()
    }
    public receive(msg: GameOfLifeMessage): void {

    }

}