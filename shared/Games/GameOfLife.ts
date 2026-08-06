import { type ArrayState2D, ArrayStateFromConfig, safeSetState, type State2D } from "../GameClasses/ArrayState2D"
import { type ClosedGame } from "../GameClasses/Game"
import { type Vec2 } from "../Util/Vec2"


export type GameOfLifeMessage = {}

function randomInitState(dim: Vec2): State2D<boolean> {
    let initState: State2D<boolean> = {}
    for (let x = 0; x < dim.x; x++) {
        for (let y = 0; y < dim.y; y++) {
            safeSetState(initState, x, y, Math.random() > 0.5)
        }
    }
    return initState
}

export function GameOfLifeArrayState2D(dim = { x: 10, y: 10 }): (state: State2D<boolean>) => ArrayState2D<boolean> {
    return ArrayStateFromConfig({
        defaultCell: false,
        boundMin: { x: 0, y: 0 },
        boundMax: dim,
        timeBetweenUpdates: 1000,
        solid: () => false,
        neighbourhoodRadius: 1,
        transition: (curr, neighbour) => {
            let count = 0
            for (let x = -1; x <= 1; x++) {
                for (let y = -1; y <= 1; y++) {
                    if ((x !== 0 || y !== 0) && neighbour({ x, y })) { count++ }
                }
            }
            if (curr) { return count === 2 || count === 3 }
            else { return count === 3 }
        }
    })
}

export function GameOfLife(dim = { x: 10, y: 10 }): ClosedGame<GameOfLifeMessage, State2D<boolean>> {
    return {
        initial() { return randomInitState(dim) },
        create(state: State2D<boolean>){ 
            const arrayState = GameOfLifeArrayState2D(dim)(state)
            return {
                ...arrayState,
                receive(){},
                getState(){return state}
            }
        }
    } satisfies ClosedGame<GameOfLifeMessage, State2D<boolean>>
}