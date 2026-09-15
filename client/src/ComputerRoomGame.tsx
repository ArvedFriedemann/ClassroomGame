import { Show, type JSX, createSignal, Switch, Match } from "solid-js";
import './ComputerRoomGame.css'

import { createSyncedStore } from './SyncedStore.ts';
import { type Vec2 } from "../../shared/Util/Vec2";
import { hueOf, RenderPositioned } from "./GameRenders/PlayerRenderer.tsx";
import { usePlayerControls } from "./GameControls/PlayerControls.ts";
import {
    ComputerRoomGame as ComputerRoom, playerInput,
    cpuText, ramText, gpuText, storageText, networkText, soundText, biosText,
    textMsg, type TextId,
} from "../../shared/Games/ComputerRoomGame.ts"

import levelRaw from "../../shared/Assets/ComputerLevel.svg?raw"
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
import { useOverlay, type OverlayContent } from "./tools/Overlay.tsx";
import { ImportantWords } from "./GameRenders/ImportantWords.tsx";
import { getPointsFromStates } from "../../shared/Games/ImportantWordsGame.ts";

const MIN: Vec2 = { x: 0, y: 0 };

function ComputerRoomGame(props: { userName: () => string, role: () => Role | null }): JSX.Element {
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${wsProtocol}//${window.location.hostname}:8080`;

    const { layers, viewport } = loadLevel(levelRaw, parseSVG)
    const figure = loadLevel(Figure, parseSVG)

    const game = ComputerRoom(layers)
    const { state, send, connected } = createSyncedStore(wsUrl, game);

    const LayersExcept = (...hidden: string[]) => () =>
        <>{Object.entries(layers)
            .filter(([name]) => !hidden.includes(name))
            .map(([, el]) => el)}</>;
    const Level = LayersExcept("Walls", "On", "Off")

    const me = () => props.userName();
    usePlayerControls({
        player: me,
        send: content => send(playerInput(me(), content)),
        home: MIN,
        speedKeys: props.role() === "teacher"
            ? { shift: 2, c: 6 }
            : { shift: 2 },
    });

    const { show, Overlay } = useOverlay()
    const shows = (c: OverlayContent) => () => show(c)

    // The CTM reference must be the <svg> itself: Inkscape layers carry their
    // own transform, which would shift every hit test by that offset.
    let svgEl!: SVGSVGElement
    const addInteraction = useInteractionEvent(me, () => state.player[me()]?.pos, () => svgEl)

    const Words = (id: TextId, text: string) =>
        <Show when={state.texts[me()]}>
            <ImportantWords
                text={text}
                state={state.texts[me()][id]}
                send={m => send(textMsg(me(), id, m))} />
        </Show>

    const Score = () => {
        const texts = state.texts[me()]
        if (!texts) return <p>Noch keine Daten.</p>
        const { pointsFromCorrect, removedFromIncorrect, reachablePoints } = getPointsFromStates(texts)
        const points = pointsFromCorrect + removedFromIncorrect
        return (
            <div>
                <h2>Hallo {me()}, deine Auswertung:</h2>
                <h3><span>Übereinstimmende, wichtige Wörter: </span><span>{pointsFromCorrect}</span></h3>
                <h3><span>Abzug durch wahrscheinlich nicht so wichtige Wörter: </span><span>{removedFromIncorrect}</span></h3>
                <h2><span>Gesamtpunktzahl: </span><span>{points} von {reachablePoints} ({Math.round((points/reachablePoints)*10000)/100} %)</span></h2>
            </div>
        )
    }

    addInteraction(layers["CPU"], shows(Words("cpu", cpuText)))
    addInteraction(layers["RAM"], shows(Words("ram", ramText)))
    addInteraction(layers["GPU"], shows(Words("gpu", gpuText)))
    addInteraction(layers["SSDHDD"], shows(Words("storage", storageText)))
    addInteraction(layers["Netzwerkkarte"], shows(Words("network", networkText)))
    addInteraction(layers["Soundkarte"], shows(Words("sound", soundText)))
    addInteraction(layers["BIOSROM"], shows(Words("bios", biosText)))
    addInteraction(layers["ResultsTerminal"], () => show(Score()))

    // On and Off lie on top of each other; "Off" stays mounted so it can be hit.
    const [on, setOn] = createSignal(false)
    addInteraction(layers["Off"], () => setOn(!on()))

    const [zoom, setZoom] = createSignal<number>(200)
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
                <QuestionOverlay state={state.quiz} me={me} role={props.role} send={m => send({ type: "quiz", content: m })} />
                <Overlay />
                <div class="stage" ref={stage}>
                    <svg
                        ref={svgEl}
                        preserveAspectRatio="xMidYMid meet"
                        viewBox={camera()}>
                        <Level />
                        <g visibility={on() ? "hidden" : "visible"}>{layers["Off"]}</g>
                        <Show when={on()}>{layers["On"]}</Show>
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
                                        y={6}
                                        text-anchor="middle"
                                        font-size={5.6 + ""}
                                        fill="#c8cede"
                                        stroke="#000"
                                        stroke-width={1}
                                        paint-order="stroke"
                                        pointer-events="none"
                                    >
                                        {name}
                                    </text>
                                </>
                            }
                        </RenderPositioned>
                    </svg>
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

export default ComputerRoomGame
