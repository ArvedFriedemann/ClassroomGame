import { createServer } from 'http';
import { readFile } from 'fs/promises';
import { WebSocketServer } from 'ws';
import path from 'path';

import { createSyncedStore } from './SyncedStore.ts';
import type { GameState, ClientMsg } from '../../shared/types';

const PORT = process.env.PORT || 8080;
const CLIENT_DIST = path.join(import.meta.dirname, '../../client/dist');

const MIME_TYPES: Record<string, string> = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.svg': 'image/svg+xml',
    '.json': 'application/json',
};

const httpServer = createServer(async (req, res) => {
    const urlPath = req.url === '/' ? '/index.html' : req.url ?? '/index.html';
    const filePath = path.join(CLIENT_DIST, urlPath);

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



createSyncedStore<GameState, ClientMsg>(httpServer, { count: 0, messages: {} }, (msg, state) => {
    if (msg.type === 'increment') {
        state.messages[state.count] = "msg " + state.count
        const ids = Object.keys(state.messages);
        if (ids.length > 2) {
            delete state.messages[Number(ids[0])];
        }
        state.count++
    }
});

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