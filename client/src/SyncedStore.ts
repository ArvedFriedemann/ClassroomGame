import { createMutable, createStore, modifyMutable, reconcile } from 'solid-js/store';
import { createSignal } from 'solid-js'
import type { Game } from '../../shared/GameClasses/Game';

export function createSyncedStore<MSGType, StateType>(url: string, init: StateType, gameConstr: (state: StateType) => Game<MSGType, StateType>) {
    // const game = createMutable<Game<MSGType, StateType>>(game);
    const state = createMutable(init as any) as StateType;
    const game = gameConstr(state)
    const [connected, setConnected] = createSignal(true);
    const ws = new WebSocket(url);

    ws.addEventListener('message', (e) => {
        const msg = JSON.parse(e.data);
        if (msg.type === 'full') modifyMutable(state, reconcile(msg.state as StateType));
    });

    ws.addEventListener('close', () => setConnected(false));

    const send = (msg: MSGType) => ws.send(JSON.stringify(msg));
    return { game: game , send, connected };
}