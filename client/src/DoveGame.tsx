import { Show, For, createSignal, Switch, Match, type JSX } from "solid-js";
import './IndividualPricingGame.css'
import './DoveGame.css'

import { createSyncedStore } from './SyncedStore.ts';
import { type Vec2 } from "../../shared/Util/Vec2";
import { hueOf, RenderPositioned } from "./GameRenders/PlayerRenderer.tsx";
import { usePlayerControls } from "./GameControls/PlayerControls.ts";
import {
    DoveGame, rules,
    playerInput, press, resetPresser, control,
    type Screen,
} from "../../shared/Games/DoveGame.ts"
import { type Group } from "../../shared/Games/Button.ts"
import { QuestionAdmin } from "./GameRenders/QuestionAdmin.tsx";
import { QuestionOverlay } from "./GameRenders/QuestionOverlay.tsx";

import levelRaw from "../../shared/Assets/ButtonDoveGameLevel.svg?raw"
import Figure from "../../shared/Assets/Figure.svg?raw"

import { loadLevel } from "../../shared/Util/Level.ts";
import { asset, parseSVG } from "./ParseSVG.ts";
import { moves, pointsLeft } from "../../shared/Games/MovingPlayers.ts";
import { useCamera } from "./GameControls/Camera.ts";
import { useInteractionEvent } from "./GameControls/InteractionEvent.ts";

import { type Role } from "../../shared/GameClasses/Roles.ts"
import { Dropdown } from "./tools/Dropdown.tsx";
import { useOverlay } from "./tools/Overlay.tsx";

const MIN: Vec2 = { x: 0, y: 0 };

// --- Infotafeln ---------------------------------------------------------------

const Tafel = (title: string, ...lines: string[]) =>
    <div>
        <h2>{title}</h2>
        <For each={lines}>{line => <p>{line}</p>}</For>
    </div>

const tafeln: { [layer: string]: JSX.Element } = {
    DoveRegular: Tafel("Ein Experiment mit Tauben",
        "Vor etwa 70 Jahren hat der Forscher B. F. Skinner ein Experiment mit Tauben gemacht.",
        "Jede Taube war in einem Kasten mit einem Knopf.",
        "Wenn die Taube auf den Knopf gepickt hat, konnte sie Futter bekommen.",
        `Die erste Gruppe bekam regelmäßig Futter, zum Beispiel bei jedem ${rules.every}. Picken.`),
    DoveIrregular: Tafel("Die zweite Gruppe",
        "Die zweite Gruppe bekam das Futter zufällig.",
        "Manchmal nach 2 Mal Picken, manchmal erst nach 20 Mal.",
        "Irgendwann hat Skinner das Futter bei allen Tauben abgestellt.",
        "Welche Gruppe hat danach länger weitergepickt?",
        "Das lösen wir später gemeinsam auf."),
    SlotMachine: Tafel("Spielautomaten",
        "Ein Spielautomat funktioniert ähnlich wie der Knopf der Tauben.",
        "Man drückt einen Knopf und weiß nie, wann man gewinnt.",
        "Manchmal gewinnt man schnell, manchmal lange nicht.",
        "Viele Menschen spielen immer weiter, obwohl sie dabei Geld verlieren.",
        "Warum hören sie nicht einfach auf?"),
    SocialMedia: Tafel("Und Social Media?",
        "Auch auf Social Media gibt es Belohnungen: ein lustiges Video, ein Like, ein Kommentar.",
        "Man weiß nie, wann das nächste gute Video kommt.",
        "Man weiß nie, wie viele Likes das eigene Foto bekommt.",
        "Der Feed hat kein Ende. Man kann immer weiter scrollen.",
        "Social-Media-Firmen verdienen ihr Geld mit Werbung und mit unseren Daten.",
        "Je länger wir auf der Plattform sind und je mehr wir posten, desto mehr Daten sammeln sie über uns."),
}

// --- Screens the teacher can put over everyone's game --------------------------

const screens: { [S in Exclude<Screen, "none">]: JSX.Element } = {
    stop: Tafel("Fokus nach vorne bitte",
        "Hände weg von der Tastatur und nach vorne schauen bitte!"),
    buttonGameTask: Tafel("Arbeitsauftrag",
        "Geht zu dem Computer und spielt das Spiel mit dem Knopf, so lange, bis ihr keine Lust mehr habt.",
        "Wenn ihr damit fertig seid, geht in den nächsten Raum und fasst die Infotafeln in euren Notizen in der Mappe zusammen."),
    summariseInfotafelTask: Tafel("Arbeitsauftrag",
        "Beantwortet in euren Notizen in der Mappe die Frage: Wie funktioniert Glücksspiel und wieso ist das für Social Media relevant?",
        "Falls ihr keine und nur eine kurze Antwort habt, fasst die Infotafeln in euren Notizen in der Mappe zusammen.",
        "Überschrift: Glücksspiel und Social Media."),
}

function DoveRoomGame(props: { userName: () => string, role: () => Role | null }): JSX.Element {
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${wsProtocol}//${window.location.hostname}:8080`;

    const { layers, viewport } = loadLevel(levelRaw, parseSVG)
    const figure = loadLevel(Figure, parseSVG)

    const game = DoveGame(layers)
    const { state, send, connected } = createSyncedStore(wsUrl, game);

    const me = () => props.userName();
    const my = () => state.button[me()];
    const teacher = () => props.role() === "teacher";

    const LayersExcept = (...hidden: string[]) => () =>
        <>{Object.entries(layers)
            .filter(([name]) => !hidden.includes(name))
            .map(([, el]) => el)}</>;
    const Level = LayersExcept("Walls", "Door")

    usePlayerControls({
        player: me,
        send: content => send(playerInput(me(), content)),
        home: MIN,
        speedKeys: teacher() ? { shift: 2, c: 6 } : { shift: 2 },
    });

    const { show, Overlay } = useOverlay()

    let svgEl!: SVGSVGElement
    const addInteraction = useInteractionEvent(me, () => state.player[me()]?.pos, () => svgEl)

    // The button game as an overlay. Keyed on the points: the block is
    // recreated on every reward, which replays its CSS animations.
    const PressPanel = () =>
        <div class="press-panel">
            <Show when={state.control.active}>
                <p>Drücke den Knopf, um Punkte zu sammeln!</p>
                <Show when={String(my()?.points ?? 0)} keyed>{points =>
                    <>
                        <Show when={points !== "0"}>
                            <div class="flash" />
                            <span class="plus-one">+1</span>
                        </Show>
                        <div class="points pop">{points}<small>Punkte</small></div>
                    </>
                }</Show>
                <button class="big-button"
                    disabled={!state.control.active}
                    onClick={() => send(press(me()))}>
                    DRÜCK
                </button>
                <p>Beende das Knopfspiel einfach, wenn du keine Lust mehr hast.</p>
            </Show>
            <Show when={!state.control.active}><p>Der Knopf ist noch aus.</p></Show>
        </div>

    addInteraction(layers["Button"], () => show(PressPanel()))
    for (const layer in tafeln) addInteraction(layers[layer], () => show(tafeln[layer]))

    // --- teacher tools --------------------------------------------------------

    const toggle = (key: "active" | "door" | "hidden") =>
        <button onClick={() => send(control(key, !state.control[key]))}>
            {{ active: "Knopf", door: "Tür", hidden: "Spieler verstecken" }[key]}
            {state.control[key] ? " ✓" : " ✗"}
        </button>

    const average = (xs: number[]) =>
        xs.length === 0 ? 0 : Math.round(xs.reduce((a, b) => a + b, 0) / xs.length)

    const Stats = (group: Group) => {
        const ps = () => Object.values(state.button).filter(p => p.group === group)
        return <p>
            {group === "regular" ? "Regelmäßig" : "Unregelmäßig"}: {ps().length} S*,
            Ø {average(ps().map(p => p.presses))} Drücke,
            Ø {average(ps().map(p => p.presses - p.lastReward))} Drücke nach dem letzten Punkt
        </p>
    }

    // Hidden players: everyone but the teacher only sees themselves.
    const visiblePlayers = () =>
        state.control.hidden //&& !teacher()
            ? (state.player[me()] ? { [me()]: state.player[me()] } : {})
            : state.player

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
                <Show when={teacher()}>
                    <div class={"flex-container-light"}>
                        <Dropdown label={"Bewegung"}>
                            <button onClick={() => send(playerInput(me(), { type: "toggleGhost" }))}>
                                Ghost
                                <Show when={state.player[me()]?.ghost} fallback={"✗"}>✓</Show>
                            </button>
                        </Dropdown>
                        <Dropdown label={"Spiel"}>
                            {toggle("active")}
                            {toggle("door")}
                            {toggle("hidden")}
                            <button onClick={() => Object.keys(state.button).forEach(k => send(resetPresser(k)))}>
                                Neue Runde
                            </button>
                        </Dropdown>
                        <Dropdown label={"Bildschirm"}>
                            <For each={["none", "stop", "buttonGameTask", "summariseInfotafelTask"] as Screen[]}>{screen =>
                                <button onClick={() => send(control("screen", screen))}>
                                    {{ none: "Keiner", stop: "Stopp", buttonGameTask: "Buttonspiel Aufgabe", summariseInfotafelTask: "Infotafeln zusammenfassen Aufgabe" }[screen]}
                                    {state.control.screen === screen ? " ✓" : ""}
                                </button>
                            }</For>
                        </Dropdown>
                        <Dropdown label={"Auswertung"}>
                            {Stats("regular")}
                            {Stats("irregular")}
                        </Dropdown>
                        <Dropdown label={"Fragen"}>
                            <QuestionAdmin state={state.quiz} send={m => send({ type: "quiz", content: m })} />
                        </Dropdown>
                    </div>
                </Show>
                <QuestionOverlay state={state.quiz} me={me} role={props.role} send={m => send({ type: "quiz", content: m })} />

                <Show when={my()}>
                    <div class="wallet">
                        <span>Knopfdrücke: {my().presses}</span>
                        <span class="money">Punkte: {my().points}</span>
                    </div>
                </Show>

                <Show when={state.control.screen !== "none"}>
                    <div class={state.control.screen === "stop" ? "dossier" : "screen-banner"}>
                        {screens[state.control.screen as Exclude<Screen, "none">]}
                    </div>
                </Show>

                <Overlay />

                <div class="stage" ref={stage}>
                    <svg
                        ref={svgEl}
                        preserveAspectRatio="xMidYMid meet"
                        viewBox={camera()}>
                        <Level />
                        <Show when={!state.control.door}>{layers["Door"]}</Show>
                        <RenderPositioned objects={visiblePlayers} sort={(a, b) => state.player[a].pos.y - state.player[b].pos.y}>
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
                    Pfeiltasten oder WASD: bewegen. Shift: Sprinten. Leertaste: Knopf drücken oder Tafel lesen.
                    <button onClick={() => setZoom(zoom() - 10)}>+</button>
                    <button onClick={() => setZoom(zoom() + 10)}>-</button>
                </div>
            </Show>
        </>
    )
}

export default DoveRoomGame