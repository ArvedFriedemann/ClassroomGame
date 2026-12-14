const HTTP = process.env.HTTP ?? "http://localhost:8080";
const TEACHER_PW = process.env.TEACHER_PW;
if (!TEACHER_PW) { console.error("TEACHER_PW nicht gesetzt"); process.exit(1); }
const N = Number(process.argv[2] ?? 30);

// log in as teacher to get a session cookie
const res = await fetch(`${HTTP}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "admin", pw: TEACHER_PW }),
});
if (!res.ok) { console.error("Teacher-Login fehlgeschlagen"); process.exit(1); }
const cookie = (res.headers.get("set-cookie") ?? "").split(";")[0];

let added = 0;
for (let i = 0; i < N; i++) {
    const name = `bot${String(i).padStart(3, "0")}`;
    const r = await fetch(`${HTTP}/api/admin/addUser`, {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie },
        body: JSON.stringify({ name }),
    });
    if (r.ok) added++;
}
console.log(`${added} neu, ${N - added} vorhanden`);