import { createStore, reconcile } from 'solid-js/store';

export function createSyncedStore<TState extends object, TMsg>(url: string, initial: TState) {
    const [state, setState] = createStore<TState>(initial);
    const ws = new WebSocket(url);

    ws.addEventListener('message', (e) => {
        const msg = JSON.parse(e.data);
        if (msg.type === 'full') setState(reconcile(msg.state));
    });

    const send = (msg: TMsg) => ws.send(JSON.stringify(msg));
    return { state, send };
}