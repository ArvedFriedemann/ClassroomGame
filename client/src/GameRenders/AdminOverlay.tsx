import { createSignal, Show, For, type JSX, Switch, Match } from "solid-js";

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
        );
    }

    return (
        <>
            {props.children}
            <button class="admin-toggle" onclick={toggle}>{open() ? "×" : "⚙"}</button>
            <Show when={open()}>
                <div class="admin-panel">
                    <h3>Passwörter</h3>
                    <For each={users()}>{name => <StudentRow name={name} onReset={clearPW} />}</For>
                    <p>{status()}</p>
                </div>
            </Show>
        </>
    );
}