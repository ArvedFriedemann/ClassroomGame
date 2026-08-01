import { createSignal, onMount, Show } from "solid-js";
import { For } from "solid-js";
import Game from "./Game";
import './App.css'

function App() {
    const [loggedIn, setLoggedIn] = createSignal<boolean | null>(null); // null = still checking
    const [userNames, setUserNames] = createSignal<string[]>([])
    const [currUserName, setCurrUserName] = createSignal<string>("Unbekannt")

    onMount(async () => {
        const res = await fetch('/api/me', { credentials: 'include' });
        const jsn = await res.json()
        setLoggedIn(jsn.userName !== null)
        setCurrUserName(jsn.userName)
        setUserNames(jsn.userNames)
    });

    const login = async (name: string, pw: string) => {
        const res = await fetch('/api/login', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, pw }),
        });
        setLoggedIn(res.ok);
        if (res.ok) { setCurrUserName(name) }
    };

    const logout = async () => {
        // const res = 
        await fetch('/api/logout', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' }
        });
        setLoggedIn(false)
        setCurrUserName("Unbekannt")
    }

    function LoginScreen(props: { onLogin: (name: string, pw: string) => void }) {
        let usrRef!: HTMLInputElement, custPWRef!: HTMLInputElement
        const [showCust, setShowCust] = createSignal<boolean>(false)
        return (
            <div class="flex-container">
                <For each={userNames()}>{usrName => {
                    let pwRef!: HTMLInputElement;
                    const [showRest, setShowRest] = createSignal<boolean>(false)
                    return (
                        <form onSubmit={(e) => { e.preventDefault(); props.onLogin(usrName, pwRef.value); }}>
                            <button style={{ margin: "0 0 0.5rem", "font-size": "1.5rem", "text-align": "center" }} onclick={() => setShowRest(!showRest())}>
                                {usrName}
                            </button>
                            <Show when={showRest()}>
                                <input ref={pwRef} type="password" placeholder="password" />
                                <button type="submit">Log in</button>
                            </Show>
                        </form>
                    )
                }}
                </For>
                <form onSubmit={(e) => { e.preventDefault(); props.onLogin(usrRef.value, custPWRef.value); }}>
                    <button style={{ margin: "0 0 0.5rem", "font-size": "1.5rem", "text-align": "center" }} onclick={() => setShowCust(!showCust())}>Indiv. Login</button>
                    <Show when={showCust()}>
                        <input ref={usrRef} placeholder="name" />
                        <input ref={custPWRef} type="password" placeholder="password" />
                        <button type="submit">Log in</button>
                    </Show>
                </form>
            </div>
        );
    }

    return (
        <Show when={loggedIn() !== null} fallback={<p>Loading…</p>}>
            <Show when={loggedIn()} fallback={<LoginScreen onLogin={login} />}>
                <div>Hallo {currUserName()}! <button onclick={logout}>Logout</button> </div>
                <Game userName={currUserName} />
            </Show>
        </Show>
    );
}


export default App;