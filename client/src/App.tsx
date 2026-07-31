import { createSignal, onMount, Show } from "solid-js";
import Game from "./Game";
import './App.css'

function App() {
    const [loggedIn, setLoggedIn] = createSignal<boolean | null>(null); // null = still checking

    onMount(async () => {
        const res = await fetch('/api/me', { credentials: 'include' });
        setLoggedIn((await res.json()).loggedIn);
    });

    const login = async (name: string, pw: string) => {
        const res = await fetch('/api/login', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, pw }),
        });
        setLoggedIn(res.ok);
    };

    return (
        <Show when={loggedIn() !== null} fallback={<p>Loading…</p>}>
            <Show when={loggedIn()} fallback={<LoginScreen onLogin={login} />}>
                <Game />
            </Show>
        </Show>
    );
}

function LoginScreen(props: { onLogin: (name: string, pw: string) => void }) {
    let nameRef!: HTMLInputElement, pwRef!: HTMLInputElement;
    return (
        <form onSubmit={(e) => { e.preventDefault(); props.onLogin(nameRef.value, pwRef.value); }}>
            <h1 style={{ margin: "0 0 0.5rem", "font-size": "1.5rem", "text-align": "center" }}>
                Log in
            </h1>
            <input ref={nameRef} placeholder="name" />
            <input ref={pwRef} type="password" placeholder="password" />
            <button type="submit">Log in</button>
        </form>
    );
}

export default App;