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
    authenticate: (req: IncomingMessage) => { user: string, token: string } | null = () => null,
) {
    const wss = new WebSocketServer({
        server,
        verifyClient: ({ req }, callback) => {
            const auth = authenticate(req);
            if (auth === null) { callback(false, 401, 'Unauthorized'); return; }
            (req as any).userId = auth.user;
            (req as any).token = auth.token;
            callback(true);
        },
    });
    // Keyed by session token, not by user name: one browser = one session, so a
    // second browser logging in as someone else must not evict this one.
    const connections = new Map<string, WebSocket>();   // sessionToken -> live connection
    const tokensOf = new Map<string, Set<string>>();    // userId -> its live tokens


    const state = { ...gameSpec.initial(), ...await loadJSON(backupLocation, {}) }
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
        const token = (req as any).token as string;
        (ws as any).userId = userId;

        // only evict a socket holding the *same* session
        const existing = connections.get(token);
        if (existing && existing.readyState === WebSocket.OPEN) {
            existing.close(4001, 'logged in elsewhere');
        }
        connections.set(token, ws);
        if (!tokensOf.has(userId)) tokensOf.set(userId, new Set());
        tokensOf.get(userId)!.add(token);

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
            if (connections.get(token) === ws) {
                connections.delete(token);
                const ts = tokensOf.get(userId);
                ts?.delete(token);
                if (ts && ts.size === 0) tokensOf.delete(userId);
            }
        });
    });

    /** Closes every live socket belonging to this user, across all sessions. */
    const disconnectUser = (userId: string, code = 4000, reason = 'logged out') => {
        for (const token of tokensOf.get(userId) ?? []) {
            const existing = connections.get(token);
            if (existing && existing.readyState === WebSocket.OPEN) {
                existing.close(code, reason);
            }
            connections.delete(token);
        }
        tokensOf.delete(userId);
    };

    return { disconnectUser, saveState };
}