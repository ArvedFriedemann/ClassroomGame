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

    const resetPW = async (name: string, pw: string) => {
        const res = await fetch('/api/admin/resetPW', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, pw }),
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
                    <For each={users()}>{name => {
                        let pwRef!: HTMLInputElement;
                        return (
                            <form onSubmit={e => { e.preventDefault(); resetPW(name, pwRef.value); pwRef.value = ""; }}>
                                <span>{name}</span>
                                <input ref={pwRef} placeholder="neues Passwort" />
                                <button type="submit">Setzen</button>
                            </form>
                        );
                    }}</For>
                    <p>{status()}</p>
                </div>
            </Show>
        </>
    );
}