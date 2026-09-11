import type { ClosedGame, Family, GameState, Sig, States } from "../GameClasses/Game"

export type ImportantWordMSG = { type: "toggle", idx: number }
export type ImportantWordState = { [idx: number]: { toggled: boolean, important: boolean } }

export type Word = { text: string, important: boolean }

function spread(text: string): string {
    return text.replaceAll(/\[([^\[\]]+)\]/g, (_, inner: string) =>
        inner.trim().split(/\s+/).map(w => `[${w}]`).join(" "))
}

const MARKED = /\[[^\[\]\s]+\]/
export function parseWords(text: string): Word[] {
    return spread(text).split(/\s+/).filter(t => t !== "").map(t =>
        MARKED.test(t)
            ? { text: t.replaceAll(/[\[\]]/g, ""), important: true }
            : { text: t, important: false }
    )
}
export function stateFromText(text: string): ImportantWordState {
    const state: ImportantWordState = {}
    parseWords(text).forEach((w, idx) => state[idx] = { toggled: false, important: w.important })
    return state
}

export function ImportantWordsGame(text: string): ClosedGame<ImportantWordMSG, ImportantWordState> {
    return {
        initial: function (): ImportantWordState {
            return stateFromText(text)
        },
        create: function (state: ImportantWordState): GameState<ImportantWordMSG, ImportantWordState> {
            return {
                update: function (time: number): void { },
                receive: function (msg: ImportantWordMSG): void {
                    switch (msg.type) {
                        case "toggle": {
                            const old = state[msg.idx]
                            if (old) {
                                old.toggled = !old.toggled
                            } else {
                                state[msg.idx] = { toggled: true, important: false }
                            }
                            break
                        }
                    }
                },
                getState: function (): ImportantWordState {
                    throw new Error("Function not implemented.")
                }
            }
        }
    }
}

export function numberOfImportantWords(state: ImportantWordState): number{
    let res = 0
    for(const idx in state ){
        if(state[idx].important) res++
    }
    return res
}

export function numberOfMarkedWords(state: ImportantWordState): number{
    let res = 0
    for(const idx in state ){
        if(state[idx].toggled) res++
    }
    return res
}

export function getPoints(state: ImportantWordState, pointsPerCorrectToggle = 1, pointsPerIncorrectToggle = -0.5): { pointsFromCorrect: number, removedFromIncorrect: number, reachablePoints: number } {
    let pointsFromCorrect = 0
    let removedFromIncorrect = 0
    let reachablePoints = 0
    for (const w in state) {
        if(state[w].important) reachablePoints+= pointsPerCorrectToggle
        if(state[w].toggled && state[w].important) pointsFromCorrect+= pointsPerCorrectToggle
        if(state[w].toggled && !state[w].important) removedFromIncorrect+= pointsPerIncorrectToggle
    }
    return { pointsFromCorrect, removedFromIncorrect, reachablePoints }
}

export function getPointsFromStates(states: { [id: string]: ImportantWordState }) {
    let pointsFromCorrect = 0, removedFromIncorrect = 0, reachablePoints = 0
    for (const k in states) {
        const p = getPoints(states[k])
        pointsFromCorrect += p.pointsFromCorrect
        removedFromIncorrect += p.removedFromIncorrect
        reachablePoints += p.reachablePoints
    }
    return { pointsFromCorrect, removedFromIncorrect, reachablePoints }
}