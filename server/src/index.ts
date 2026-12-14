import { createServer } from 'http';
import { readFile } from 'fs/promises';
import path from 'path';

import { LoginState } from './LoginState';

import { createSyncedStore } from './SyncedStore.ts';

import { readFileSync } from "node:fs";
// import { playerJoined, playerLeft, TestGame } from '../../shared/Games/TestGame.ts';
import { parseSVG } from './ParseSVG.ts';
import { loadLevel } from '../../shared/Util/Level.ts';
import { IncomingMessage } from 'node:http';
import { debouncedSaver, loadJSON } from './Persist.ts';
import { networkInterfaces } from 'node:os';
// import { playerJoined, playerLeft, PricingGame } from '../../shared/Games/PricingGame.ts';
import { playerJoined, playerLeft, DoveGame } from '../../shared/Games/DoveGame.ts';
// import { playerJoined, playerLeft, ComputerRoomGame } from '../../shared/Games/ComputerRoomGame.ts';
import { randomBytes } from 'node:crypto';

const PORT = process.env.PORT || 8080;
const CLIENT_DIST = path.join(import.meta.dirname, '../../client/dist');

const MIME_TYPES: Record<string, string> = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.svg': 'image/svg+xml',
    '.json': 'application/json',
};

const DATAPATH = path.join(import.meta.dirname, "../PersistentState");
const CLASSDIR = path.join(DATAPATH, "7x/");
const USERS_FILE = path.join(CLASSDIR, "users.json");
const GAME_FILE = path.join(CLASSDIR, "game.json");
const saveUsers = debouncedSaver(USERS_FILE, () => loginState.toJSON());
const loginState = new LoginState(saveUsers);
loginState.loadJSON(await loadJSON(USERS_FILE, {}));

const adminPw = process.env.ADMIN_PW ?? randomBytes(6).toString('hex');
if (await loginState.addUser('admin', adminPw, "teacher") && !process.env.ADMIN_PW)
    console.log(`Admin-Account angelegt. Passwort: ${adminPw}`);

const ROSTER_FILE = path.join(CLASSDIR, "classlist");

const roster = await readFile(ROSTER_FILE, 'utf8').catch(() => '');
await Promise.all(
    roster.split('\n').map(n => n.trim()).filter(n => n !== '')
        .map(n => loginState.addUser(n))
);

/*bots for load testing */
// for (let i = 0; i < 100; i++) {
//     const n = `bot${String(i).padStart(3, "0")}`;
//     await loginState.addUser(n, "test");
// }




const userOf = (req: IncomingMessage) =>
    loginState.getUserFromToken(parseCookies(req.headers.cookie).session ?? '')

const teacherOf = (req: IncomingMessage) => {
    const u = userOf(req)
    return u !== null && loginState.roleOf(u) === "teacher" ? u : null
}

function parseCookies(header?: string): Record<string, string> {
    const out: Record<string, string> = {};
    (header ?? '').split(';').forEach(pair => {
        const [k, ...v] = pair.trim().split('=');
        if (k) out[k] = decodeURIComponent(v.join('='));
    });
    return out;
}

function readJsonBody(req: any): Promise<any> {
    return new Promise((resolve, reject) => {
        let body = '';
        req.on('data', (c: Buffer) => body += c);
        req.on('end', () => { try { resolve(JSON.parse(body)); } catch (e) { reject(e); } });
    });
}

const httpServer = createServer(async (req, res) => {
    const urlPath = req.url === '/' ? '/index.html' : req.url ?? '/index.html';
    const filePath = path.join(CLIENT_DIST, urlPath);
    if (!filePath.startsWith(CLIENT_DIST + path.sep)) { res.writeHead(403).end(); return; }

    if (req.method === 'POST' && req.url === '/api/login') {
        const { name, pw } = await readJsonBody(req);
        if (loginState.isBanned(name)) {
            res.writeHead(401, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, reason: "banned" }));
            return
        }
        const token = await loginState.login(name, pw);
        if (!token) {
            res.writeHead(401, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, reason: "invalid credentials" }));
            return
        }
        synchedStore.disconnectUser(name, 4002, 'session replaced');
        res.writeHead(200, {
            'Set-Cookie': `session=${token}; HttpOnly; Path=/; SameSite=Strict`,
            'Content-Type': 'application/json',
        });
        res.end(JSON.stringify({ ok: true, reason: "logged in" }));
        return;
    }

    if (req.method === 'POST' && req.url === '/api/logout') {
        const user = loginState.getUserFromToken(parseCookies(req.headers.cookie).session ?? '');
        if (user !== null) {
            loginState.logout(user)
            synchedStore.disconnectUser(user)
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        return;
    }

    if (req.method === 'GET' && req.url === '/api/me') {
        const user = userOf(req)
        res.end(JSON.stringify({
            userName: user,
            role: user === null ? null : loginState.roleOf(user),
            userNames: user === null ? loginState.UserNames("student") : [],
            mustSetPassword: user !== null && loginState.needsPassword(user),
            isBanned: user !== null && loginState.isBanned(user)
        }))
        return;
    }

    if (req.method === 'GET' && req.url === '/api/admin/users') {
        if (teacherOf(req) === null) { res.writeHead(403).end('forbidden'); return }
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ users: loginState.UserNamesAndBannedState("student") }))
        return
    }

    if (req.method === 'POST' && req.url === '/api/admin/clearPW') {
        if (teacherOf(req) === null) { res.writeHead(403).end('forbidden'); return }
        const { name } = await readJsonBody(req)
        const ok = loginState.clearPassword(name)
        if (ok) synchedStore.disconnectUser(name)
        res.writeHead(ok ? 200 : 404, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ ok }))
        return
    }

    if (req.method === 'POST' && req.url === '/api/admin/addUser') {
        if (teacherOf(req) === null) { res.writeHead(403).end('forbidden'); return }
        const { name } = await readJsonBody(req)
        const trimmed = typeof name === 'string' ? name.trim() : ''
        if (trimmed === '') { res.writeHead(400).end(JSON.stringify({ ok: false, reason: 'empty' })); return }
        const ok = await loginState.addUser(trimmed)   // no pw → starts empty, student sets it
        res.writeHead(ok ? 200 : 409, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ ok, reason: ok ? undefined : 'exists' }))
        return
    }

    if (req.method === 'POST' && req.url === '/api/admin/banUser') {
        if (teacherOf(req) === null) { res.writeHead(403).end('forbidden'); return }
        const { name } = await readJsonBody(req)
        const trimmed = typeof name === 'string' ? name.trim() : ''
        if (trimmed === '') { res.writeHead(400).end(JSON.stringify({ ok: false, reason: 'empty' })); return }
        const ok = await loginState.ban(trimmed)
        if (ok) { synchedStore.disconnectUser(trimmed, undefined, "banned") }
        res.writeHead(ok ? 200 : 409, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ ok, reason: ok ? undefined : 'user does not exist' }))
        return
    }

    if (req.method === 'POST' && req.url === '/api/admin/unbanUser') {
        if (teacherOf(req) === null) { res.writeHead(403).end('forbidden'); return }
        const { name } = await readJsonBody(req)
        const trimmed = typeof name === 'string' ? name.trim() : ''
        if (trimmed === '') { res.writeHead(400).end(JSON.stringify({ ok: false, reason: 'empty' })); return }
        const ok = await loginState.unban(trimmed)
        res.writeHead(ok ? 200 : 409, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ ok, reason: ok ? undefined : 'user does not exist' }))
        return
    }


    if (req.method === 'POST' && req.url === '/api/setPW') {
        const user = userOf(req)
        if (user === null) { res.writeHead(401).end('not logged in'); return }
        const { pw } = await readJsonBody(req)
        const ok = await loginState.setPassword(user, pw)
        res.writeHead(ok ? 200 : 400, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ ok }))
        return
    }

    try {
        const data = await readFile(filePath);
        const ext = path.extname(filePath);
        res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream' });
        res.end(data);
    } catch {
        res.writeHead(404);
        res.end('Not found');
    }
});



// const synchedStore = createSyncedStore<GameState, ClientMsg>(httpServer, { count: 0, messages: {} }, (msg, state) => {
//     if (msg.type === 'increment') {
//         state.messages[state.count] = "msg " + state.count
//         const ids = Object.keys(state.messages);
//         if (ids.length > 2) {
//             delete state.messages[Number(ids[0])];
//         }
//         state.count++
//     }
// },
//     (req) => {
    //     const token = parseCookies(req.headers.cookie).session ?? '';
    //     const user = loginState.getUserFromToken(token);
    //     return user === null ? null : { user, token };
    // }
// );

// const level = loadLevel(readFileSync(new URL("../../shared/Assets/Level.svg?raw", import.meta.url), "utf8"), parseSVG);
// const synchedStore = await createSyncedStore(httpServer, TestGame(level.layers),
//     GAME_FILE,
//     playerJoined,
//     playerLeft,
//     (u) => loginState.roleOf(u),
//     (req) => {
    //     const token = parseCookies(req.headers.cookie).session ?? '';
    //     const user = loginState.getUserFromToken(token);
    //     return user === null ? null : { user, token };
    // }
// )

// const level = loadLevel(readFileSync(new URL("../../shared/Assets/ComputerLevel.svg?raw", import.meta.url), "utf8"), parseSVG);
// const synchedStore = await createSyncedStore(httpServer, ComputerRoomGame(level.layers),
//     GAME_FILE,
//     playerJoined,
//     playerLeft,
//     (u) => loginState.roleOf(u),
//     (req) => {
//         const token = parseCookies(req.headers.cookie).session ?? '';
//         const user = loginState.getUserFromToken(token);
//         return user === null ? null : { user, token };
//     }
// )

// const level = loadLevel(readFileSync(new URL("../../shared/Assets/IndividualPricingLevel.svg?raw", import.meta.url), "utf8"), parseSVG);
// const synchedStore = await createSyncedStore(httpServer, PricingGame(level.layers),
//     GAME_FILE,
//     playerJoined,
//     playerLeft,
//     (u) => loginState.roleOf(u),
//     (req) => {
//         const token = parseCookies(req.headers.cookie).session ?? '';
//         const user = loginState.getUserFromToken(token);
//         return user === null ? null : { user, token };
//     }
// )

const level = loadLevel(readFileSync(new URL("../../shared/Assets/ButtonDoveGameLevel.svg?raw", import.meta.url), "utf8"), parseSVG);
const synchedStore = await createSyncedStore(httpServer, DoveGame(level.layers),
    GAME_FILE,
    playerJoined,
    playerLeft,
    (u) => loginState.roleOf(u),
    (req) => {
        const token = parseCookies(req.headers.cookie).session ?? '';
        const user = loginState.getUserFromToken(token);
        return user === null ? null : { user, token };
    }
)


/* backups of state on closing the server */
let closing = false;
const shutdown = () => {
    if (closing) return;
    closing = true;
    console.log("Emergency state backup")
    saveUsers()
    saveUsers.flushSync()
    synchedStore.saveState()
    synchedStore.saveState.flushSync()
    process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);



const HOST = process.env.HOST ?? '0.0.0.0';
httpServer.listen(Number(PORT), HOST, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    for (const [, addrs] of Object.entries(networkInterfaces())) {
        for (const a of addrs ?? []) {
            if (a.family === "IPv4" && !a.internal) console.log(`  http://${a.address}:${PORT}`);
        }
    }
});
