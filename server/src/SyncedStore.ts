import { WebSocketServer, WebSocket } from 'ws';
import type { IncomingMessage, Server } from 'http';
import { ClosedGame } from '../../shared/GameClasses/Game.ts'

export function createSyncedStore<MSGType, StateType>(
    server: Server,
    gameSpec: ClosedGame<MSGType, StateType>,
    joinMsg: (player: string) => MSGType | null = () => null,
    removeMsg: (player: string) => MSGType | null = () => null,
    authenticate: (req: IncomingMessage) => string | null = () => null,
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
        game.update(TICK_MS)
        broadcast();
    }, TICK_MS);

    const join = (userId: string) => {
        const msg = joinMsg(userId)
        if (msg) { game.receive(msg) }
    }

    const remove = (userId: string) => {
        const msg = removeMsg(userId)
        if (msg) { game.receive(msg) }
    }

    wss.on('connection', (ws, req) => {
        const userId = (req as any).userId as string;
        (ws as any).userId = userId;

        // if this user already has a live connection, close it
        const existing = connections.get(userId);
        if (existing && existing.readyState === WebSocket.OPEN) {
            existing.close(4001, 'logged in elsewhere');
        }
        connections.set(userId, ws);

        join(userId)

        ws.send(JSON.stringify({ type: 'full', state: game.getState() }));
        ws.on('message', (raw) => {
            game.receive(JSON.parse(raw.toString()) as MSGType);
        });
        ws.on('close', () => {
            // remove(userId) //TODO: connection close should not terminate user, so that they can relog into their old state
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