import { WebSocketServer, WebSocket } from 'ws';
import type { IncomingMessage, Server } from 'http';
import { seg, type ClosedGame } from '../../shared/GameClasses/Game.ts'
import { debouncedSaver, loadJSON } from './Persist.ts';
import type { Role } from '../../shared/GameClasses/Roles.ts';

export async function createSyncedStore<MSGType, StateType>(
    server: Server,
    gameSpec: ClosedGame<MSGType, StateType>,
    backupLocation: string,
    joinMsg: (player: string) => MSGType | null = () => null,
    removeMsg: (player: string) => MSGType | null = () => null,
    roleOf: (player: string) => Role | null,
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


    const state = await loadJSON(backupLocation, gameSpec.initial())
    const saveState = debouncedSaver(backupLocation, () => state);
    saveState()
    const game = gameSpec.create(state)

    const TICK_MS = 50;
    const BACKUP_MS = 60000;
    const SLOW_MS = 1000;

    const slowPaths = (gameSpec.slow === "*" ? ["*"] : gameSpec.slow ?? []).map(seg);

    const matches = (segs: string[], path: string[]): boolean =>
        segs.length === 0 ? true
            : path.length === 0 ? false
                : (segs[0] === "*" || segs[0] === path[0]) && matches(segs.slice(1), path.slice(1));

    /** Build an object containing only the paths that (do not) match. */
    function project(obj: any, paths: string[][], keep: boolean, at: string[] = []): any {
        if (obj === null || typeof obj !== "object") return obj;
        const out: any = Array.isArray(obj) ? [] : {};
        for (const k of Object.keys(obj)) {
            const here = [...at, k];
            const hit = paths.some(p => matches(p, here));
            const deeper = paths.some(p => p.length > here.length && matches(p.slice(0, here.length), here));
            if (hit) { if (keep) out[k] = obj[k]; }
            else if (deeper) { out[k] = project(obj[k], paths, keep, here); }
            else if (!keep) { out[k] = obj[k]; }
        }
        return out;
    }
    const fastState = () => project(state, slowPaths, false);
    const slowState = () => project(state, slowPaths, true);


    const sendRaw = (data: string) => {
        for (const c of wss.clients) {
            if (c.readyState !== WebSocket.OPEN) continue;
            if (c.bufferedAmount > 1_000_000) continue;
            c.send(data);
        }
    };

    const send = (payload: object) => sendRaw(JSON.stringify(payload));

    const broadcastFast = () => send({ type: 'fast', state: fastState() });

    const backupTimer = setInterval(() => {
        saveState()
    }, BACKUP_MS);

    const tickTimer = setInterval(() => {
        game.update(TICK_MS)
        broadcastFast();
    }, TICK_MS);

    let lastSlow = "";
    const slowTimer = setInterval(() => {
        if (slowPaths.length === 0) return;
        const data = JSON.stringify({ type: 'slow', state: slowState() });
        if (data === lastSlow) return;
        lastSlow = data;
        sendRaw(data);
    }, SLOW_MS);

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
            const msg = JSON.parse(raw.toString()) as MSGType;
            const sender = { user: userId, role: roleOf(userId) ?? "student" };
            if (gameSpec.permit && !gameSpec.permit(msg, sender)) return;
            game.receive(msg);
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

    return { disconnectUser, saveState };
}