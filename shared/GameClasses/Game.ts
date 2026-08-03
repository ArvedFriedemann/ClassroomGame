export type Json =
    | null | boolean | number | string
    | Json[]
    | { [key: string]: Json }
    | { [key: number]: Json }


export abstract class Game<MSGType extends Json, StateType extends Json> {
    public constructor(public readonly state: StateType){}
    public abstract update(): void
    public abstract receive(msg: MSGType): void
}