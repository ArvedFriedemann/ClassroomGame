//import { createSignal } from 'solid-js'
import { Index, Show } from "solid-js";
import solidLogo from './assets/solid.svg'
import viteLogo from './assets/vite.svg'
import heroImg from './assets/hero.png'
import './Game.css'

import { createSyncedStore } from './SyncedStore.ts';
import type { GameState, ClientMsg } from '../../shared/types';




function Game() {
    // const [count, setCount] = createSignal(0)
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${wsProtocol}//${window.location.hostname}:8080`;
    const { state, send, connected } = createSyncedStore<GameState, ClientMsg>(wsUrl, { count: 0, messages: {} });

    return (
        <>
            <Show when={connected()} fallback={<p>Du wurdest ausgelogged (eventuell in einem anderen Tab eingelogged?). Versuche, das Fenster einmal neu zu laden.</p>}>
                <section id="center">
                    <div class="hero">
                        <img src={heroImg} class="base" width="170" height="179" alt="" />
                        <img src={solidLogo} class="framework" alt="Solid logo" />
                        <img src={viteLogo} class="vite" alt="Vite logo" />
                    </div>
                    <div>
                        <h1>Get started</h1>
                        <p>
                            Edit <code>src/App.tsx</code> and save to test <code>HMR</code>
                        </p>
                    </div>
                    <button
                        type="button"
                        class="counter"
                        onClick={() => send({ type: "increment" })}
                    >
                        Count is {state.count}
                    </button>
                    <Index each={Object.entries(state.messages)}>
                        {(entry) => <div>{entry()[1]}</div>}
                    </Index>
                </section>
            </Show>
        </>
    )
}

export default Game
