export abstract class Game<MSGType, StateType> {
    public constructor(public readonly state: StateType){}
    public abstract update(): void
    public abstract receive(msg: MSGType): void
}

export type Sig = { [id: string]: { msg: unknown; state: unknown }};

export type Games <S extends Sig> = { [K in keyof S]: Game<S[K]["msg"], S[K]["state"]> };
export type States<S extends Sig> = { [K in keyof S]: S[K]["state"] };
export type Msgs  <S extends Sig, P extends keyof S = keyof S> =
    { [K in P]: { type: K; content: S[K]["msg"] } }[P];

export class GameProd<S extends Sig> extends Game<Msgs<S>, States<S>> {
    public constructor(public readonly games: Games<S>, states: States<S>) { super(states) }

    public update(): void {
        for (const k in this.games) this.games[k].update();
    }

    public receive<K extends keyof S>(msg: Msgs<S, K>): void {
        this.games[msg.type].receive(msg.content);
    }
}

export type GameSpec<MSGType, StateType> = {
    initial: () => StateType
    create: (state: StateType) => Game<MSGType, StateType>
}

export type GameSpecs<S extends Sig> = { [K in keyof S]: GameSpec<S[K]["msg"], S[K]["state"]> };

export function GameSpecProd<S extends Sig>(specs: GameSpecs<S>): GameSpec<Msgs<S>, States<S>> {
    return {
        initial: () => {
            const st = {} as States<S>;
            for (const k in specs) st[k] = specs[k].initial();
            return st;
        },
        create: (state) => {
            const games = {} as Games<S>;
            for (const k in specs) games[k] = specs[k].create(state[k]);
            return new GameProd<S>(games, state);
        },
    };
}