import { createServer } from 'http';
import { readFile } from 'fs/promises';
import { WebSocketServer } from 'ws';
import path from 'path';

import { LoginState } from './LoginState';
import { encrypt } from './PWEncrypt';

import { createSyncedStore } from './SyncedStore.ts';
import type { GameState, ClientMsg } from '../../shared/types';
import { GameOfLife, GameOfLifeArrayState2D } from '../../shared/Games/GameOfLife.ts'
import { MovingPlayerGame, MovingPlayerMsg, MovingPlayerState, MultiplayerState } from '../../shared/Games/MovingPlayers.ts'
import { ArrayState2D, State2D } from '../../shared/GameClasses/ArrayState2D.ts';
import { GameProd } from '../../shared/GameClasses/Game.ts';
import { polygonEnvironment } from '../../shared/Util/Polygons.ts'
import { parsePolygons } from '../../shared/Util/SVGPolygons.ts'

import { DOMParser } from "linkedom";
// import levelRaw from "../../shared/Assets/Level.svg?raw"
import { readFileSync } from "node:fs";
const levelRaw = readFileSync(new URL("../../shared/Assets/Level.svg?raw", import.meta.url), "utf8");

const PORT = process.env.PORT || 8080;
const CLIENT_DIST = path.join(import.meta.dirname, '../../client/dist');

const MIME_TYPES: Record<string, string> = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.svg': 'image/svg+xml',
    '.json': 'application/json',
};


const loginState = new LoginState();
// demo user so you can test end-to-end
encrypt('').then(pw => loginState.addUser('demo1', pw));
encrypt('').then(pw => loginState.addUser('demo2', pw));
encrypt('XKC3').then(pw => loginState.addUser('admin', pw));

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

    if (req.method === 'POST' && req.url === '/api/login') {
        const { name, pw } = await readJsonBody(req);
        const token = await loginState.login(name, pw);
        if (!token) { res.writeHead(401).end('invalid credentials'); return; }
        res.writeHead(200, {
            'Set-Cookie': `session=${token}; HttpOnly; Path=/; SameSite=Strict`,
            'Content-Type': 'application/json',
        });
        res.end(JSON.stringify({ ok: true }));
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
        const user = loginState.getUserFromToken(parseCookies(req.headers.cookie).session ?? '');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ userName: user, userNames: user === null ? loginState.UserNames().filter(name => name !== "admin") : [] }));
        return;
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
//     (req) => loginState.getUserFromToken(parseCookies(req.headers.cookie).session ?? '')
// );


const doc = new DOMParser().parseFromString(levelRaw, "image/svg+xml");
const root = doc.documentElement;

const [vx, vy, vw, vh] = root.getAttribute("viewBox")!.split(/[\s,]+/).map(Number);

const layerObj: { [layer: string]: Element } = {}
for (const g of Array.from(root.getElementsByTagName("g"))) {
  if (g.getAttribute("inkscape:groupmode") !== "layer") continue;
  const label = g.getAttribute("inkscape:label");
  if (label) layerObj[label] = g;
}

const Level = () => layerObj["BG"]//<img src={level} style={{ position: 'absolute', inset: 0 }} />


type Gametype = {
    //automaton: { msg: {}, state: State2D<boolean> }
    player: { msg: MovingPlayerMsg, state: MovingPlayerState, own: MultiplayerState }
}

const synchedStore = createSyncedStore(httpServer, GameProd<Gametype>(
    { player: MovingPlayerGame(32) },//{ automaton: GameOfLife(), player: MovingPlayerGame() },
    { player(state) { return { environment: polygonEnvironment(parsePolygons(layerObj["Walls"])) , players: state.player } } }) ,
    (req) => loginState.getUserFromToken(parseCookies(req.headers.cookie).session ?? '')
)


// const wss = new WebSocketServer({ server: httpServer });

// wss.on('connection', (ws) => {
//   console.log('client connected');

//   ws.on('message', (data) => {
//     const message = data.toString();
//     for (const client of wss.clients) {
//       if (client !== ws && client.readyState === ws.OPEN) {
//         client.send(message);
//       }
//     }
//   });

//   ws.on('close', () => console.log('client disconnected'));
// });

httpServer.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
