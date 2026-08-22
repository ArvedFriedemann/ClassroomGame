import { createMutable, createStore, modifyMutable, reconcile, unwrap } from 'solid-js/store';
import { createSignal } from 'solid-js'
import { type ClosedGame, type GameState } from '../../shared/GameClasses/Game';

export function createSyncedStore<Msg, State>(url: string, gameSpec: ClosedGame<Msg, State>): { state: State; send: (msg: Msg) => void; connected: () => string | undefined } {
    // const game = createMutable<Game<Msg, State>>(game);
    const state = createMutable(gameSpec.initial() as any) as State;
    const gameState = gameSpec.create(state)
    const [connected, setConnected] = createSignal<string | undefined>(undefined);
    const ws = new WebSocket(url);

    function deepMerge(base: any, patch: any): any {
        if (patch === null || typeof patch !== "object") return patch;
        const out: any = Array.isArray(base) ? [...(base ?? [])] : { ...(base ?? {}) };
        for (const k of Object.keys(patch)) out[k] = deepMerge(out[k], patch[k]);
        return out;
    }


    ws.addEventListener('message', (e) => {
        const msg = JSON.parse(e.data);
        if (msg.type === 'full') {
            modifyMutable(state, reconcile(msg.state as State));
        } else if (msg.type === 'fast' || msg.type === 'slow') {
            modifyMutable(state, reconcile(deepMerge(unwrap(state), msg.state) as State));
        }
    });

    ws.addEventListener('close', (e) => setConnected(e.reason));
    ws.addEventListener('error', (e) => setConnected("error"));

    // Anything sent before the handshake finishes is held until 'open'.
    // Listeners fire in registration order, so the queue stays ordered.
    const send = (msg: Msg) => {
        const data = JSON.stringify(msg);
        if (ws.readyState === WebSocket.OPEN) ws.send(data);
        else ws.addEventListener('open', () => ws.send(data), { once: true });
    };

    return { state, send, connected };
}