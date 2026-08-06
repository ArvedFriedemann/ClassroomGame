import { Show, onMount, onCleanup, createEffect, type JSX } from "solid-js";
import './Game.css'

import { createSyncedStore } from './SyncedStore.ts';
import { type Vec2 } from "../../shared/Util/Vec2";
import { type State2D } from "../../shared/GameClasses/ArrayState2D.ts";
import { GameOfLife, GameOfLifeArrayState2D } from '../../shared/Games/GameOfLife.ts'
import { MovingPlayerGame, type MovingPlayerMsg, type MovingPlayerState, type MultiplayerState } from '../../shared/Games/MovingPlayers.ts'
import { RenderArrayState } from "./GameRenders/ArrayStateRenderer.tsx";
import { RenderPlayers } from "./GameRenders/PlayerRenderer.tsx";
import { GameProd } from "../../shared/GameClasses/Game.ts";
import { usePlayerControls } from "./GameControls/PlayerControls.ts";

const SCALE = 32;
const MIN: Vec2 = { x: 0, y: 0 };
const MAX: Vec2 = { x: 10, y: 10 };

function Game(props: { userName: () => string }): JSX.Element {
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${wsProtocol}//${window.location.hostname}:8080`;

    type Gametype = {
        automaton: { msg: {}, state: State2D<boolean> }
        player: { msg: MovingPlayerMsg, state: MovingPlayerState, own: MultiplayerState }
    }
    const { state, send, connected } = createSyncedStore(wsUrl, GameProd<Gametype>(
        { automaton: GameOfLife(), player: MovingPlayerGame() },
        { player(state) { return { environment: GameOfLifeArrayState2D()(state.automaton), players: state.player } } }));

    const me = () => props.userName();
    usePlayerControls({
        player: me,
        send: content => send({ type: "player", content }),
        home: MIN,
    });

    return (
        <>
            <Show when={connected()} fallback={<p>Du wurdest ausgelogged (eventuell in einem anderen Tab eingelogged?). Versuche, das Fenster einmal neu zu laden.</p>}>
                <div style={{ position: "relative", width: "fit-content" }}>
                    <div>
                        <RenderArrayState
                            state={() => GameOfLifeArrayState2D()(state.automaton)}
                            scale={SCALE}
                            min={() => MIN}
                            max={() => MAX}
                            renderElem={b => b ? <>1</> : <>0</>}
                        />
                    </div>
                    <RenderPlayers
                        players={() => state.player}
                        scale={SCALE}
                        min={() => MIN}
                        self={me}
                    />
                </div>
                <p>Pfeiltasten oder WASD: bewegen. R: zurück zum Ursprung. </p>
            </Show>
        </>
    )
}

export default Game