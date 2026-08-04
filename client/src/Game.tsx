//import { createSignal } from 'solid-js'
// import { Index, Show, type JSX } from "solid-js";
import { Show, type JSX } from "solid-js";
import './Game.css'

import { createSyncedStore } from './SyncedStore.ts';
// import type { GameState, ClientMsg } from '../../shared/types';
import type { ClientMsg } from '../../shared/types';
import { ArrayState2D, type State2D } from "../../shared/GameClasses/ArrayState2D.ts";
import { GameOfLife, GameOfLifeArrayState2D, GameOfLifeSpec } from '../../shared/Games/GameOfLife.ts'
import { Vec2 } from "../../shared/Util/Vec2.ts";
import { RenderArrayState } from "./GameRenders/ArrayStateRenderer.tsx";
import { GameSpecProd } from "../../shared/GameClasses/Game.ts";




function Game(props: { userName: () => string }): JSX.Element {
    // const [count, setCount] = createSignal(0)
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${wsProtocol}//${window.location.hostname}:8080`;
    // const { state, send, connected } = createSyncedStore<GameState, ClientMsg>(wsUrl, { count: 0, messages: {} });
    type Gametype = {
        automaton: { msg: {}, state: State2D<boolean> }
    }
    const { game, send, connected } = createSyncedStore(wsUrl, GameSpecProd<Gametype>({ automaton: GameOfLifeSpec }));

    return (
        <>
            <Show when={connected()} fallback={<p>Du wurdest ausgelogged (eventuell in einem anderen Tab eingelogged?). Versuche, das Fenster einmal neu zu laden.</p>}>
                    <div onclick={() => send({type: "automaton", content: {}})}>
                        <RenderArrayState state={ () => GameOfLifeArrayState2D(game.state.automaton) } scale={32} min={() => game.state.automaton.boundMin} max={() => game.state.automaton.boundMax} renderElem={b => {
                            if (b) { return <>1</> } else { return <>0</> }
                        }}
                        />
                    </div>
            </Show>
        </>
    )
}

export default Game

/*
<section id="center">
                    <div>
                        <h1>Hallo {props.userName()}</h1>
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
*/