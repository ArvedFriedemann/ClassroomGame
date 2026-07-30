import { WebSocketServer, WebSocket } from 'ws';

export function createSyncedStore<TState extends object, TMsg extends { type: string }>(
    server: Server,
    initial: TState,
    reduce: (msg: TMsg, state: TState) => void,
) {
    const wss = new WebSocketServer({ server }); // attaches to the existing server, no new port
    const state = initial;

    const broadcast = () => {
        const data = JSON.stringify({ type: 'full', state });
        for (const c of wss.clients) if (c.readyState === WebSocket.OPEN) c.send(data);
    };

    wss.on('connection', (ws) => {
        ws.send(JSON.stringify({ type: 'full', state }));
        ws.on('message', (raw) => {
            reduce(JSON.parse(raw.toString()) as TMsg, state);
            broadcast();
        });
    });

    return { state };
}