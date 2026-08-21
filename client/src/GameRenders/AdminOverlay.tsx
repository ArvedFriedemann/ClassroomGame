import { createSignal, Show, For, type JSX } from "solid-js";

export function AdminOverlay(props: { children: JSX.Element }): JSX.Element {
    const [open, setOpen] = createSignal(false);
    const [users, setUsers] = createSignal<string[]>([]);
    const [status, setStatus] = createSignal("");

    const load = async () => {
        const res = await fetch('/api/admin/users', { credentials: 'include' });
        if (res.ok) setUsers((await res.json()).users);
    };

    const toggle = () => { const next = !open(); setOpen(next); if (next) load(); };

    const clearPW = async (name: string) => {
        const res = await fetch('/api/admin/clearPW', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name }),
        });
        setStatus(res.ok ? `${name}: neues Passwort gesetzt` : `${name}: fehlgeschlagen`);
    };

    return (
        <>
            {props.children}
            <button class="admin-toggle" onclick={toggle}>{open() ? "×" : "⚙"}</button>
            <Show when={open()}>
                <div class="admin-panel">
                    <h3>Passwörter</h3>
                    <For each={users()}>{name => (
                        <div>
                            <span>{name}</span>
                            <button onclick={() => { if (confirm(`Passwort von ${name} löschen?`)) clearPW(name) }}>
                                Zurücksetzen
                            </button>
                        </div>
                    )}</For>
                    <p>{status()}</p>
                </div>
            </Show>
        </>
    );
}