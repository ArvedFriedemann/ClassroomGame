import { createMutable, createStore, modifyMutable, reconcile } from 'solid-js/store';
import { createSignal } from 'solid-js'
import type { ClosedGame, GameState } from '../../shared/GameClasses/Game';

export function createSyncedStore<Msg, State>(url: string, gameSpec: ClosedGame<Msg, State>): { state: State; send: (msg: Msg) => void; connected: () => boolean }  {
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
    ws.addEventListener('error', () => setConnected(false));

    // Anything sent before the handshake finishes is held until 'open'.
    // Listeners fire in registration order, so the queue stays ordered.
    const send = (msg: Msg) => {
        const data = JSON.stringify(msg);
        if (ws.readyState === WebSocket.OPEN) ws.send(data);
        else ws.addEventListener('open', () => ws.send(data), { once: true });
    };

    return { state , send, connected };
}