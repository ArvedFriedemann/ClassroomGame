import { createMutable, createStore, modifyMutable, reconcile } from 'solid-js/store';
import { createSignal } from 'solid-js'
import type { Game, GameSpec } from '../../shared/GameClasses/Game';

export function createSyncedStore<MSGType, StateType>(url: string, gameSpec: GameSpec<MSGType, StateType>) {
    // const game = createMutable<Game<MSGType, StateType>>(game);
    const state = createMutable(gameSpec.initial() as any) as StateType;
    const game = gameSpec.create(state)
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