import { WebSocketServer, WebSocket } from 'ws';
import type { IncomingMessage, Server } from 'http';
import { ClosedGame } from '../../shared/GameClasses/Game.ts'

export function createSyncedStore<MSGType, StateType>(
    server: Server,
    gameSpec: ClosedGame<MSGType, StateType>,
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
    const connections = new Map<string, WebSocket>(); // userId -> live connection

    const state = gameSpec.initial()
    const game = gameSpec.create(state)

    const TICK_MS = 50;
    let dirty = false;

    const broadcast = () => {
        const data = JSON.stringify({ type: 'full', state });
        for (const c of wss.clients) {
            if (c.readyState !== WebSocket.OPEN) continue;
            // don't let a slow/stalled client's backlog grow unbounded
            if (c.bufferedAmount > 1_000_000) continue; // ~1MB, tune as needed
            c.send(data);
        }
    };

    const tickTimer = setInterval(() => {
        if (!dirty) return;
        dirty = false;
        broadcast();
    }, TICK_MS);


    const updateTimer = setInterval(() => {
        game.update()
        dirty = true
    }, 1000);

    wss.on('connection', (ws, req) => {
        const userId = (req as any).userId as string;
        (ws as any).userId = userId;

        // if this user already has a live connection, close it
        const existing = connections.get(userId);
        if (existing && existing.readyState === WebSocket.OPEN) {
            existing.close(4001, 'logged in elsewhere');
        }
        connections.set(userId, ws);

        ws.send(JSON.stringify({ type: 'full', state: game.getState() }));
        ws.on('message', (raw) => {
            game.receive(JSON.parse(raw.toString()) as MSGType);
            dirty = true;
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

    return { disconnectUser };
}