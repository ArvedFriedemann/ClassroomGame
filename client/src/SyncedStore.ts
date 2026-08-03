import { createMutable, createStore, reconcile } from 'solid-js/store';
import { createSignal } from 'solid-js'
import type { Game } from '../../shared/GameClasses/Game';

export function createSyncedStore<MSGType, StateType>(url: string, game: Game<MSGType, StateType>) {
    const gameMut = createMutable<Game<MSGType, StateType>>(game);
    const [connected, setConnected] = createSignal(true);
    const ws = new WebSocket(url);

    ws.addEventListener('message', (e) => {
        const msg = JSON.parse(e.data);
        if (msg.type === 'full') gameMut.setState(msg.state as StateType);
    });

    ws.addEventListener('close', () => setConnected(false));

    const send = (msg: MSGType) => ws.send(JSON.stringify(msg));
    return { game: gameMut , send, connected };
}