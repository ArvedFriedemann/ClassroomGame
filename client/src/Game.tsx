import { Show, onMount, onCleanup, createEffect, type JSX, createSignal, Switch, Match } from "solid-js";
import './Game.css'

import { createSyncedStore } from './SyncedStore.ts';
import { type Vec2 } from "../../shared/Util/Vec2";
import { hueOf, RenderPlayers, RenderPositioned } from "./GameRenders/PlayerRenderer.tsx";
import { GameProd } from "../../shared/GameClasses/Game.ts";
import { usePlayerControls } from "./GameControls/PlayerControls.ts";
import { TestGame, playerInput } from "../../shared/Games/TestGame.ts"

import levelRaw from "../../shared/Assets/Level.svg?raw"
import Figure from "../../shared/Assets/Figure.svg?raw"

import { loadLevel } from "../../shared/Util/Level.ts";
import { asset, parseSVG } from "./ParseSVG.ts";
import { moves, pointsLeft } from "../../shared/Games/MovingPlayers.ts";
import { useCamera } from "./GameControls/Camera.ts";
import { useInteractionEvent } from "./GameControls/InteractionEvent.ts";

import { type Role } from "../../shared/GameClasses/Roles.ts"
import { Dropdown } from "./tools/Dropdown.tsx";
import { QuestionAdmin } from "./GameRenders/QuestionAdmin.tsx";
import { QuestionOverlay } from "./GameRenders/QuestionOverlay.tsx";

// const SCALE = 32;
const SCALE = 1;
const MIN: Vec2 = { x: 0, y: 0 };
const MAX: Vec2 = { x: 10, y: 10 };



function Game(props: { userName: () => string, role: () => Role | null }): JSX.Element {
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${wsProtocol}//${window.location.hostname}:8080`;


    const { root, layers, viewport } = loadLevel(levelRaw, parseSVG)
    const figure = loadLevel(Figure, parseSVG)

    const game = TestGame(layers)
    const { state, send, connected } = createSyncedStore(wsUrl, game);


    // const figure = parseSVG(Figure)

    const Level = () => layers["BG"]

    const me = () => props.userName();
    usePlayerControls({
        player: me,
        send: content => send(playerInput(me(), content)),
        home: MIN,
        speedKeys: props.role() === "teacher"
            ? { shift: 2, c: 6 }
            : { shift: 2 },
    });

    const addInteraction = useInteractionEvent(me, () => state.player[me()]?.pos, Level)

    addInteraction(layers["BG"], (e) => { console.log("Got interaction from " + e.detail.player) })

    const [zoom, setZoom] = createSignal<number>(80)
    const { camera, stage } = useCamera(zoom, () => state.player[me()]?.pos ?? { x: 0, y: 0 }, () => viewport)

    return (
        <>
            <Show when={connected() === undefined} fallback={
                <Switch>
                    <Match when={connected() === "banned"}>
                        Du wurdest verbannt. Kannst du aufschreiben, warum?
                        <input />
                    </Match>
                    <Match when={connected() === "logged in elsewhere"}>
                        Du wurdest irgendwo anders eingelogged.
                    </Match>
                    <Match when={true}>
                        {connected()}
                    </Match>
                </Switch>
            }>
                <Show when={props.role() === "teacher"}>
                    <Dropdown label={"Bewegung"}>
                        <button onClick={() => send(playerInput(me(), { type: "toggleGhost" }))}>
                            Ghost
                            <Show when={state.player[me()]?.ghost} fallback={"✗"}>✓</Show>
                        </button>
                    </Dropdown>
                    <Dropdown label={"Fragen"}>
                        <QuestionAdmin state={state.quiz} send={m => send({ type: "quiz", content: m })} />
                    </Dropdown>
                </Show>
                <QuestionOverlay state={state.quiz} me={me} send={m => send({ type: "quiz", content: m })} />
                <div class="stage" ref={stage}>
                    <svg
                        preserveAspectRatio="xMidYMid meet"
                        viewBox={camera()}>
                        {/* <g on:interact={(e) => {console.log("Got interaction from " + e.detail.player)}} > */}
                        <Level />
                        {/* </g> */}
                        <RenderPositioned objects={() => state.player} sort={(a, b) => state.player[a].pos.y - state.player[b].pos.y}>
                            {(_member, name) =>
                                <>
                                    <g classList={{ flip: pointsLeft(_member()) }}>
                                        <g classList={{ bob: moves(_member()) }}
                                            pointer-events="none"
                                            style={{ "--player-color": `hsl(${hueOf(name)} 70% 55%)` }}>
                                            {asset(figure.layers["figure"])()}
                                        </g>
                                    </g>
                                    <text
                                        y={zoom() * 0.06}
                                        text-anchor="middle"
                                        font-size={zoom() * 0.056 + ""}
                                        fill="#c8cede"
                                        stroke="#000"
                                        stroke-width={zoom() * 0.01}
                                        paint-order="stroke"
                                        pointer-events="none"
                                    >
                                        {name}
                                    </text>
                                </>
                            }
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
                <div>
                    Pfeiltasten oder WASD: bewegen. Shift: Sprinten. Leertaste: Interagieren.
                    <button onClick={() => setZoom(zoom() - 10)}>+</button>
                    <button onClick={() => setZoom(zoom() + 10)}>-</button>
                </div>
            </Show>
        </>
    )
}

export default Game