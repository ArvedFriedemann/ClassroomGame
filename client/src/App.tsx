import { createSignal, onMount, Show, For, batch } from "solid-js";
import Game from "./Game";
import './App.css'
import { AdminOverlay } from "./GameRenders/AdminOverlay";
import type { Role } from "../../shared/GameClasses/Roles";
import ComputerRoomGame from "./ComputerRoomGame";
import IndividualPricingGame from "./IndividualPricingGame";
import DoveGame from "./DoveGame";

function App() {
    const [loggedIn, setLoggedIn] = createSignal<boolean | null>(null); // null = still checking
    const [loggedInError, setLoggedInError] = createSignal<"banned" | "invalid" | null>(null);
    const [userNames, setUserNames] = createSignal<string[]>([])
    const [currUserName, setCurrUserName] = createSignal<string>("Unbekannt")
    const [role, setRole] = createSignal<Role | null>(null)
    const [mustSet, setMustSet] = createSignal(false)

    const refresh = async () => {
        const jsn = await (await fetch('/api/me', { credentials: 'include' })).json()
        batch(() => {
            setCurrUserName(jsn.userName ?? "Unbekannt")
            setRole(jsn.role)
            setUserNames(jsn.userNames)
            setLoggedIn(jsn.userName !== null)   // last: this one mounts the game
            setMustSet(jsn.mustSetPassword === true)
            if (jsn.isBanned === true) { setLoggedInError("banned") }
        })
    }
    onMount(refresh)

    const login = async (name: string, pw: string) => {
        const res = await fetch('/api/login', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, pw }),
        });
        if (res.ok) {
            setLoggedInError(null)
            await refresh()
            return
        } else {
            const body = await res.json().catch(() => ({ reason: 'invalid' }))
            setLoggedInError(body.reason === 'banned' ? 'banned' : 'invalid')
            setLoggedIn(false)
        }
    };

    const logout = async () => {
        await fetch('/api/logout', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' }
        });
        await refresh()   // repopulates userNames for the login screen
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
                            <button type="button" onclick={() => setShowRest(!showRest())}>
                                {usrName}
                            </button>
                            <Show when={showRest()}>
                                <input ref={pwRef} type="password" placeholder="password" />
                                <button type="submit">Log in</button>
                                <Show when={loggedInError() === "banned"}>
                                    Du bist noch verbannt. Kannst du aufschreiben, warum?
                                    <input />
                                </Show>
                                <Show when={loggedInError() === "invalid"}>
                                    Falsches Passwort
                                </Show>
                            </Show>
                        </form>
                    )
                }}
                </For>
                <form onSubmit={(e) => { e.preventDefault(); props.onLogin(usrRef.value, custPWRef.value); }}>
                    <button type="button" onclick={() => setShowCust(!showCust())}>Indiv. Login</button>
                    <Show when={showCust()}>
                        <input ref={usrRef} placeholder="name" />
                        <input ref={custPWRef} type="password" placeholder="password" />
                        <button type="submit">Log in</button>
                    </Show>
                </form>
            </div>
        );
    }

    function SetPasswordScreen() {
        let pwRef!: HTMLInputElement, confirmRef!: HTMLInputElement
        const [err, setErr] = createSignal("")
        const submit = async () => {
            if (pwRef.value === "") { setErr("Bitte ein Passwort eingeben."); return }
            if (pwRef.value !== confirmRef.value) { setErr("Die Passwörter stimmen nicht überein."); return }
            const res = await fetch('/api/setPW', {
                method: 'POST', credentials: 'include',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ pw: pwRef.value }),
            })
            if (res.ok) { await refresh() } else { setErr("Hat nicht geklappt.") }
        }
        return (
            <form class="flex-container" onSubmit={e => { e.preventDefault(); submit() }}>
                <p>Wähle ein Passwort. Merke es dir — sonst muss es zurückgesetzt werden.</p>
                <input ref={pwRef} type="password" placeholder="neues Passwort" />
                <input ref={confirmRef} type="password" placeholder="wiederholen" />
                <button type="submit">Speichern</button>
                <p>{err()}</p>
            </form>
        )
    }

    return (
        <Show when={loggedIn()} fallback={<LoginScreen onLogin={login} />}>
            <div>Hallo {currUserName()}! <button type="button" onclick={logout}>Logout</button></div>
            <Show when={!mustSet()} fallback={<SetPasswordScreen />}>
                {/* <Show when={role() === "teacher"} fallback={<Game userName={currUserName} role={role} />}>
                    <AdminOverlay><Game userName={currUserName} role={role} /></AdminOverlay>
                </Show> */}
                {/* <Show when={role() === "teacher"} fallback={<ComputerRoomGame userName={currUserName} role={role} />}>
                    <AdminOverlay><ComputerRoomGame userName={currUserName} role={role} /></AdminOverlay>
                </Show> */}
                {/* <Show when={role() === "teacher"} fallback={<IndividualPricingGame userName={currUserName} role={role} />}>
                    <AdminOverlay><IndividualPricingGame userName={currUserName} role={role} /></AdminOverlay>
                </Show> */}
                <Show when={role() === "teacher"} fallback={<DoveGame userName={currUserName} role={role} />}>
                    <AdminOverlay><DoveGame userName={currUserName} role={role} /></AdminOverlay>
                </Show>
            </Show>
        </Show>
    );
}

export default App;