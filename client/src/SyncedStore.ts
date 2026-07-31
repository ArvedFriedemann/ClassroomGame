import { createStore, reconcile } from 'solid-js/store';
import { createSignal } from 'solid-js'

export function createSyncedStore<TState extends object, TMsg>(url: string, initial: TState) {
    const [state, setState] = createStore<TState>(initial);
    const [connected, setConnected] = createSignal(true);
    const ws = new WebSocket(url);

    ws.addEventListener('message', (e) => {
        const msg = JSON.parse(e.data);
        if (msg.type === 'full') setState(reconcile(msg.state));
    });

    ws.addEventListener('close', () => setConnected(false));

    const send = (msg: TMsg) => ws.send(JSON.stringify(msg));
    return { state, send, connected };
}