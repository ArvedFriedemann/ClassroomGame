import { WebSocketServer, WebSocket } from 'ws';
import type { IncomingMessage } from 'http';

export function createSyncedStore<TState extends object, TMsg extends { type: string }>(
    server: Server,
    initial: TState,
    reduce: (msg: TMsg, state: TState) => void,
    authenticate: (req: IncomingMessage) => string | null,
) {
    const wss = new WebSocketServer({
        server,
        verifyClient: ({ req }, callback) => {
            const userId = authenticate(req);
            if (userId === null) { callback(false, 401, 'Unauthorized'); return; }
            (req as any).userId = userId;
            callback(true);
        },
    });
    const state = initial;
    const connections = new Map<string, WebSocket>(); // userId -> live connection

    const broadcast = () => {
        const data = JSON.stringify({ type: 'full', state });
        for (const c of wss.clients) if (c.readyState === WebSocket.OPEN) c.send(data);
    };

    wss.on('connection', (ws, req) => {
        const userId = (req as any).userId as string;
        (ws as any).userId = userId;

        // if this user already has a live connection, close it
        const existing = connections.get(userId);
        if (existing && existing.readyState === WebSocket.OPEN) {
            existing.close(4001, 'logged in elsewhere');
        }
        connections.set(userId, ws);

        ws.send(JSON.stringify({ type: 'full', state }));
        ws.on('message', (raw) => {
            reduce(JSON.parse(raw.toString()) as TMsg, state);
            broadcast();
        });
        ws.on('close', () => {
            if (connections.get(userId) === ws) connections.delete(userId);
        });
    });

    const disconnectUser = (userId: string, code = 4000, reason = 'logged out') => {
        const existing = connections.get(userId);
        if (existing && existing.readyState === WebSocket.OPEN) {
            existing.close(code, reason);
        }
        connections.delete(userId);
    };

    return { state, disconnectUser };
}