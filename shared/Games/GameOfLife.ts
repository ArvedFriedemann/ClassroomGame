import { ArrayState2D, safeSetState, type State2D } from "../GameClasses/ArrayState2D"
import { Vec2 } from "../Util/Vec2"

export function GameOfLife(dim = new Vec2(10, 10)): ArrayState2D<Boolean> {
    let state: State2D<Boolean> = {}
    for (let x = 0; x < dim.x; x++) {
        for (let y = 0; y < dim.y; y++) {
            safeSetState(state, x, y, Math.random() > 0.5)
        }
    }
    return new ArrayState2D(false, state, () => false, 1, (curr, neighbour) => {
        let count = 0
        for (let x = -1; x <= 1; x++) {
            for (let y = -1; y <= 1; y++) {
                if((x !== 0 || y !== 0) && neighbour(new Vec2(x,y))){ count++ }
            }
        }
        if(curr){return count === 2 || count === 3 }
        else {return count === 3}
    })
}