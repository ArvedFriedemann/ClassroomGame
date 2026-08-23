/**
 * Chat as speech bubbles. Each player has at most one live bubble; sending a
 * new line replaces it. Expiry is by wall-clock timestamp rather than a
 * countdown, so the state only changes when somebody speaks or a bubble runs
 * out — a ticking counter would put the whole family on the wire every frame.
 *
 * The client compares `at` against its own Date.now(); a few hundred
 * milliseconds of clock skew is invisible at this timescale.
 */

import type { Game, Family, Sender } from "../GameClasses/Game"

export const BUBBLE_MS = 8000
export const MAX_LEN = 140
export const LOG_LENGTH = 60

export type Bubble = { text: string, at: number }
export type ChatLine = { player: string, text: string, at: number }

export type ChatState = {
    bubbles: Family<Bubble>
    /** Recent lines, newest last — for a transcript panel and for marking. */
    log: ChatLine[]
}

export type ChatMsg = { type: "say", player: string, text: string }

export const bubbleAlive = (b: Bubble, now: number = Date.now()): boolean =>
    now - b.at < BUBBLE_MS

export function ChatGame(): Game<ChatMsg, ChatState, ChatState> {
    return {
        initial: () => ({ bubbles: {}, log: [] }),

        create(state) {
            return {
                update(_time: number) {
                    const now = Date.now()
                    for (const p in state.bubbles) {
                        if (!bubbleAlive(state.bubbles[p], now)) delete state.bubbles[p]
                    }
                },
                receive(msg: ChatMsg) {
                    const text = msg.text.trim().slice(0, MAX_LEN)
                    if (text === "") return
                    const at = Date.now()
                    state.bubbles[msg.player] = { text, at }
                    state.log.push({ player: msg.player, text, at })
                    if (state.log.length > LOG_LENGTH) state.log.splice(0, state.log.length - LOG_LENGTH)
                },
                getState: () => state,
            }
        },

        permit: (msg, sender: Sender) =>
            sender.role === "teacher" || msg.player === sender.user,
    }
}