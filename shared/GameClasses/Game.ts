export abstract class Game<MSGType, StateType> {
    public constructor(public readonly state: StateType){}
    public abstract update(): void
    public abstract receive(msg: MSGType): void
}