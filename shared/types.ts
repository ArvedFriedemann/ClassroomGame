export interface GameState {
  count: number;
  messages: {[id: number]: string}
}
export type ClientMsg = { type: 'increment' };
export type ServerMsg = { type: 'full'; state: GameState };