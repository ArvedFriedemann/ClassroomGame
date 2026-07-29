export interface GameState {
  count: number;
}
export type ClientMsg = { type: 'increment' };
export type ServerMsg = { type: 'full'; state: GameState };