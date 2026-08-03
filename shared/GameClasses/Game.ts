import { Disjunction, Product } from "../Util/Types";

export abstract class Game<MSGType, StateType> {
    public constructor(public readonly state: StateType){}
    public abstract update(): void
    public abstract receive(msg: MSGType): void
}

type Sig = { [id: string]: { msg: unknown; state: unknown }};

type Games <S extends Sig> = { [K in keyof S]: Game<S[K]["msg"], S[K]["state"]> };
type States<S extends Sig> = { [K in keyof S]: S[K]["state"] };
type Msgs  <S extends Sig, P extends keyof S = keyof S> =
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

