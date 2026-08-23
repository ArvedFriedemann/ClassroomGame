import type { Role } from "./Roles"

export type GameState<Msg, State> = {
    update(time: number): void
    receive(msg: Msg): void
    getState(): State
}

export type Sender = { user: string, role: Role }
export type Permit<Msg> = (msg: Msg, sender: Sender) => boolean
export type Slow = "*" | string[]
export type Game<Msg, State, Own> = {
    initial: () => Own
    create: (state: State) => GameState<Msg, State>
    slow?: Slow // * for whole state changes rarely
    permit?: Permit<Msg>
}

export type ClosedGame<Msg, State> = Game<Msg, State, State>

export type SimpleState = { msg: unknown; state: unknown }
export type ContextState = SimpleState & { own: unknown }
export type Sig = { [id: string]: SimpleState | ContextState };

export type Games<S extends Sig> = { [K in keyof S]: S[K] extends ContextState ? Game<S[K]["msg"], S[K]["state"], S[K]["own"]> : ClosedGame<S[K]["msg"], S[K]["state"]> };
export type States<S extends Sig> = { [K in keyof S]: S[K] extends ContextState ? S[K]["own"] : S[K]["state"] };
export type Msgs<S extends Sig, P extends keyof S = keyof S> =
    { [K in P]: { type: K; content: S[K]["msg"] } }[P];
export type GameStates<S extends Sig> = { [K in keyof S]: GameState<S[K]["msg"], S[K] extends ContextState ? S[K]["own"] : S[K]["state"]> };
export type Wiring<S extends Sig> = { [K in keyof S as S[K] extends ContextState ? K : never]: (state: States<S>) => S[K]["state"] }
type Wire<S extends Sig, K extends keyof S> = (state: States<S>) => S[K]["state"];
type Wires<S extends Sig> = { [K in keyof S]: Wire<S, K> };

const identityWires = <S extends Sig>(games: Games<S>): Wires<S> => {
    const id = {} as Wires<S>;
    for (const g in games) id[g] = (s: States<S>) => s[g] as S[typeof g]["state"];
    return id;
};

/** Prefix a subgame's paths with its key in the product. */
export const under = (key: string, s: Slow | undefined): string[] =>
    s === undefined ? [] : s === "*" ? [key] : s.map(p => `${key}.${p}`);

/** Wildcard segment for families: "answers.*.text" matches every member. */
export const seg = (path: string) => path.split(".");

export function GameProd<S extends Sig>(games: Games<S>, wiring: Wiring<S>): ClosedGame<Msgs<S>, States<S>> {
    const wires: Wires<S> = Object.assign(identityWires(games), wiring)
    return {
        initial: () => {
            const init = {} as States<S>
            for (const g in games) { init[g] = games[g].initial() }
            return init
        },
        create: (state: States<S>) => {
            const gameStates = {} as GameStates<S>
            for (const g in games) { gameStates[g] = games[g].create(wires[g](state)) }
            return {
                update: (time) => { for (const s in gameStates) { gameStates[s].update(time) } },
                receive: (msg: Msgs<S>) => { gameStates[msg.type].receive(msg.content) },
                getState: () => { return state }
            }
        },
        slow: Object.keys(games).flatMap(g => under(g, games[g].slow)),
        permit: (msg, sender) => {
            const sub = games[msg.type];
            if (!sub) return false;              // unknown key — reject
            return sub.permit?.(msg.content, sender) ?? true;
        }
    }
}

export type FamilyMessage<Msg> =
    | { kind: "join"; key: string }
    | { kind: "leave"; key: string }
    | { kind: "msg"; key: string; content: Msg }
export type Family<A> = { [key: string]: A }

export function GameFamily<Ctx, Msg, State, Own>(game: Game<Msg, State, Own>, ownStates: (ctx: Ctx) => Family<Own>, contextStates: (ctx: Ctx, key: string) => State): Game<FamilyMessage<Msg>, Ctx, Family<Own>> {
    return {
        initial: () => ({}),
        create: (state) => {
            const instances: Family<GameState<Msg, State>> = {}

            // needed, as creating new indices for some games does not necessarily imply that other games set up their initial state for updating...
            const sync = () => {
                const dict = ownStates(state)
                for (const k in dict) if (!(k in instances)) { instances[k] = game.create(contextStates(state, k)) }
                for (const k in instances) if (!(k in dict)) delete instances[k] //careful: individual state might be lost
            }

            return {
                update: (time) => {
                    sync()
                    for (const i in instances) { instances[i].update(time) }
                },
                receive: (msg) => {
                    switch (msg.kind) {
                        case "join":
                            if (!(msg.key in ownStates(state))) ownStates(state)[msg.key] = game.initial()
                            sync()
                            break
                        case "leave":
                            delete ownStates(state)[msg.key]; delete instances[msg.key]
                            break
                        case "msg":
                            sync(); instances[msg.key]?.receive(msg.content)
                            break
                    }
                },
                getState: () => state
            }
        },
        slow: game.slow === undefined ? undefined
            : game.slow === "*" ? "*"
                : game.slow.map(p => `*.${p}`),
        permit: (msg, sender) => {
            if (sender.role === "teacher") return true;
            if (msg.key !== sender.user) return false;        // not your row
            return msg.kind === "msg"
                ? (game.permit?.(msg.content, sender) ?? true)
                : false;                                       // join/leave are server-only
        }
    }
}