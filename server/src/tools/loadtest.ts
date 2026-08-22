// server/tools/loadtest.ts   — run: HTTP=http://<server-ip>:8080 npm run loadtest -- 30
import { WebSocket } from "ws";
import { playerInput } from "../../../shared/Games/TestGame";

const N    = Number(process.argv[2] ?? 30);
const HTTP = process.env.HTTP ?? "http://localhost:8080";
const WS   = HTTP.replace(/^http/, "ws");
const PW   = "test";

const DIRS = [{x:1,y:0},{x:0,y:1},{x:-1,y:0},{x:0,y:-1}];
const stats = { open: 0, closed: 0, msgs: 0, bytes: 0 };

async function bot(name: string) {
    const res = await fetch(`${HTTP}/api/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, pw: PW }),
    });
    if (!res.ok) { console.error(`${name}: login ${res.status}`); return }

    const cookie = (res.headers.get("set-cookie") ?? "").split(";")[0];
    const ws = new WebSocket(WS, { headers: { cookie } });

    ws.on("open", () => {
        stats.open++;
        let i = Math.floor(Math.random() * 4);
        // change direction every ~2s, like a student mashing keys
        const walk = setInterval(() => {
            i = (i + 1 + Math.floor(Math.random() * 3)) % 4;
            ws.send(JSON.stringify(playerInput(name, { type: "start", direction: DIRS[i] })));
        }, 1000);
        ws.on("close", () => { clearInterval(walk); stats.open--; stats.closed++ });
    });

    ws.on("message", (d: Buffer) => { stats.msgs++; stats.bytes += d.length });
    ws.on("error", e => console.error(`${name}:`, e.message));
}

// stagger: 100 simultaneous handshakes is not what a class looks like
for (let i = 0; i < N; i++) {
    setTimeout(() => bot(`bot${String(i).padStart(3, "0")}`), i * 50);
}

let lastMsgs = 0, lastBytes = 0;
setInterval(() => {
    const mps = stats.msgs - lastMsgs, bps = stats.bytes - lastBytes;
    lastMsgs = stats.msgs; lastBytes = stats.bytes;
    console.log(`open ${stats.open}  closed ${stats.closed}  ${mps} msg/s  ${(bps/1024).toFixed(0)} KB/s in`);
}, 1000);