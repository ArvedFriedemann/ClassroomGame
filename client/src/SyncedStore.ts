import { createMutable, createStore, modifyMutable, reconcile } from 'solid-js/store';
import { createSignal } from 'solid-js'
import type { ClosedGame, GameState } from '../../shared/GameClasses/Game';

export function createSyncedStore<Msg, State>(url: string, gameSpec: ClosedGame<Msg, State>): { state: GameState<Msg, State>; send: (msg: Msg) => void; connected: () => boolean }  {
    // const game = createMutable<Game<Msg, State>>(game);
    const state = createMutable(gameSpec.initial() as any) as State;
    const gameState = gameSpec.create(state)
    const [connected, setConnected] = createSignal(true);
    const ws = new WebSocket(url);

    ws.addEventListener('message', (e) => {
        const msg = JSON.parse(e.data);
        if (msg.type === 'full') modifyMutable(state, reconcile(msg.state as State));
    });

    ws.addEventListener('close', () => setConnected(false));

    const send = (msg: Msg) => ws.send(JSON.stringify(msg));
    return { state: gameState , send, connected };
}