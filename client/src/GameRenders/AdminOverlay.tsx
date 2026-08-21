import { createSignal, Show, For, type JSX, Switch, Match } from "solid-js";

import "./AdminOverlay.css"

export function AdminOverlay(props: { children: JSX.Element }): JSX.Element {
    const [open, setOpen] = createSignal(false);
    const [users, setUsers] = createSignal<string[]>([]);
    const [status, setStatus] = createSignal("");

    const load = async () => {
        const res = await fetch('/api/admin/users', { credentials: 'include' });
        if (res.ok) setUsers((await res.json()).users);
    };

    const toggle = () => { const next = !open(); setOpen(next); if (next) load(); };

    const clearPW = async (name: string): Promise<boolean> => {
        const res = await fetch('/api/admin/clearPW', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name }),
        });
        return res.ok;
    };

    const addStudent = async (name: string) => {
        const res = await fetch('/api/admin/addUser', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name }),
        });
        if (res.ok) { await load(); return "ok" as const; }
        if (res.status === 409) return "exists" as const;
        return "error" as const;
    };

    function StudentRow(props: { name: string, onReset: (name: string) => Promise<boolean> }) {
        const [phase, setPhase] = createSignal<"idle" | "confirm" | "busy" | "done" | "failed">("idle");

        const confirm = async () => {
            setPhase("busy");
            const ok = await props.onReset(props.name);
            setPhase(ok ? "done" : "failed");
            setTimeout(() => setPhase("idle"), 2000);
        };

        return (
            <div class="admin-row">
                <span>{props.name}</span>
                <div class="admin-actions">
                    <Switch>
                        <Match when={phase() === "idle"}>
                            <button onclick={() => setPhase("confirm")}>Zurücksetzen</button>
                        </Match>
                        <Match when={phase() === "confirm"}>
                            <button class="danger" onclick={confirm}>Wirklich</button>
                            <button onclick={() => setPhase("idle")}>Abbrechen</button>
                        </Match>
                        <Match when={phase() === "busy"}>
                            <button disabled>…</button>
                        </Match>
                        <Match when={phase() === "done"}>
                            <button disabled>✓ zurückgesetzt</button>
                        </Match>
                        <Match when={phase() === "failed"}>
                            <button disabled>✗ fehlgeschlagen</button>
                        </Match>
                    </Switch>
                </div>
            </div>
        );
    }

    function AddStudent(props: { onAdd: (name: string) => Promise<"ok" | "exists" | "error"> }) {
        let nameRef!: HTMLInputElement;
        const [msg, setMsg] = createSignal("");

        const submit = async () => {
            const name = nameRef.value.trim();
            if (name === "") return;
            setMsg("…");
            const result = await props.onAdd(name);
            if (result === "ok") { nameRef.value = ""; setMsg(`${name} hinzugefügt`); }
            else if (result === "exists") setMsg(`${name} gibt es schon`);
            else setMsg("Hat nicht geklappt");
            nameRef.focus();
        };

        return (
            <form class="admin-row" onSubmit={e => { e.preventDefault(); submit(); }}>
                <input ref={nameRef} placeholder="Name" />
                <button type="submit">Hinzufügen</button>
                <span>{msg()}</span>
            </form>
        );
    }

    return (
        <>
            {props.children}
            <button class="admin-toggle" onclick={toggle}>{open() ? "×" : "⚙"}</button>
            <Show when={open()}>
                <div class="admin-panel flex-container">
                    <h3>Passwörter</h3>
                    <For each={users()}>{name => <StudentRow name={name} onReset={clearPW} />}</For>
                    <AddStudent onAdd={addStudent} />
                    <p>{status()}</p>
                </div>
            </Show>
        </>
    );
}