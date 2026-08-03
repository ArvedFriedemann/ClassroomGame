export abstract class Game<MSGType,StateType> {
    public abstract update(): void
    public abstract receive(msg: MSGType): void
    public abstract getState(): StateType
    public abstract setState(state: StateType): void
}