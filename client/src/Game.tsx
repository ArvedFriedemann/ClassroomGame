import { Show, onMount, onCleanup, createEffect, type JSX } from "solid-js";
import './Game.css'

import { createSyncedStore } from './SyncedStore.ts';
import { type Vec2 } from "../../shared/Util/Vec2";
import { RenderPlayers, RenderPositioned } from "./GameRenders/PlayerRenderer.tsx";
import { GameProd } from "../../shared/GameClasses/Game.ts";
import { usePlayerControls } from "./GameControls/PlayerControls.ts";
import { TestGame, playerInput } from "../../shared/Games/TestGame.ts"

import levelRaw from "../../shared/Assets/Level.svg?raw"
import Figure from "../../shared/Assets/Figure.svg?raw"

import { loadLevel } from "../../shared/Util/Level.ts";
import { parseSVG } from "./ParseSVG.ts";
import { moves, pointsLeft } from "../../shared/Games/MovingPlayers.ts";

// const SCALE = 32;
const SCALE = 1;
const MIN: Vec2 = { x: 0, y: 0 };
const MAX: Vec2 = { x: 10, y: 10 };

function Game(props: { userName: () => string }): JSX.Element {
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${wsProtocol}//${window.location.hostname}:8080`;

    const { root, layers, viewport } = loadLevel(levelRaw, parseSVG)
    const figure = loadLevel(Figure, parseSVG)
    // const figure = parseSVG(Figure)

    const game = TestGame(layers)
    const { state, send, connected } = createSyncedStore(wsUrl, game); // GameOfLifeArrayState2D()(state.automaton)

    const Level = () => layers["BG"]

    const me = () => props.userName();
    usePlayerControls({
        player: me,
        send: content => send(playerInput(me(), content)),
        home: MIN,
    });

    return (
        <>
            <Show when={connected()} fallback={<p>Du wurdest ausgelogged (eventuell in einem anderen Tab eingelogged?). Versuche, das Fenster einmal neu zu laden.</p>}>
                <div style={{ position: "relative", width: "fit-content" }}>
                    <svg
                        width={viewport.vw}
                        height={viewport.vh}
                        viewBox={viewport.viewBox}>
                        <Level />
                        <RenderPositioned objects={() => state.player}>
                            {(_member, name) =>
                                <g classList={{ flip: pointsLeft(_member()) }}>
                                    <g classList={{ bob: moves(_member()) }}>
                                        {figure.layers["figure"]}
                                    </g>
                                </g>}
                        </RenderPositioned>
                    </svg>
                    {/* <div>
                        <RenderArrayState
                            state={() => GameOfLifeArrayState2D()(state.automaton)}
                            scale={SCALE}
                            min={() => MIN}
                            max={() => MAX}
                            renderElem={b => b ? <>1</> : <>0</>}
                        />
                    </div> */}
                </div>
                <p>Pfeiltasten oder WASD: bewegen. R: zurück zum Ursprung. </p>
            </Show>
        </>
    )
}

export default Game