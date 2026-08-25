import { Show, onMount, onCleanup, createEffect, type JSX, createSignal, Switch, Match } from "solid-js";
import './ComputerRoomGame.css'

import { createSyncedStore } from './SyncedStore.ts';
import { type Vec2 } from "../../shared/Util/Vec2";
import { hueOf, RenderPlayers, RenderPositioned } from "./GameRenders/PlayerRenderer.tsx";
import { GameProd } from "../../shared/GameClasses/Game.ts";
import { usePlayerControls } from "./GameControls/PlayerControls.ts";
import { TestGame, playerInput } from "../../shared/Games/TestGame.ts"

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

// const SCALE = 32;
const SCALE = 1;
const MIN: Vec2 = { x: 0, y: 0 };
const MAX: Vec2 = { x: 10, y: 10 };



function ComputerRoomGame(props: { userName: () => string, role: () => Role | null }): JSX.Element {
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${wsProtocol}//${window.location.hostname}:8080`;


    const { root, layers, viewport } = loadLevel(levelRaw, parseSVG)
    const figure = loadLevel(Figure, parseSVG)

    const game = TestGame(layers)
    const { state, send, connected } = createSyncedStore(wsUrl, game);


    // const figure = parseSVG(Figure)

    const Layer = (name: string) => () => layers[name];
    const LayersExcept = (...hidden: string[]) => () =>
        <>{Object.entries(layers)
            .filter(([name]) => !hidden.includes(name))
            .map(([, el]) => el)}</>;
    const Level = LayersExcept("Walls")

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

    const addInteraction = useInteractionEvent(me, () => state.player[me()]?.pos, Layer("BG"))

    addInteraction(layers["CPU"], shows("Die Central Processing Unit (CPU), die zentrale Recheneinheit, ist das Herzstück eines jeden Computers. Sie bearbeitet einzelne Befehle in einer sehr hohen Geschwindigkeit. Befehle können den Speicher verändern, Signale an Bauteile versenden, Rechenoperationen ausführen und ganz wichtig: Entscheidungen treffen (sog. Fallunterscheidungen). Damit kann der Rechner von selbst entscheiden, was als nächstes gemacht wird (sofern die Entscheidung einprogrammiert wurde)."))
    
    addInteraction(layers["RAM"], shows("Der Rapid Access Memory (RAM), der Arbeitsspeicher, ist ein besonders schneller, kleinerer Speicher, auf den die CPU direkt zugreifen kann. Er beinhaltet alles, was wir schnell als nächstes benötigen, wie die nächsten Befehle oder Teile von offenen Dateien. Der Speicher ist sehr flüchtig: sobald der Strom weg ist, ist im Arbeitsspeicher alles gelöscht. Wo haben wir dann hoffentlich unsere Daten schon abgelegt?"))

    addInteraction(layers["GPU"], shows("Die Graphics Processing Unit (GPU), der Grafikprozessor, ist auf eine Sache spezialisiert: sehr viele gleichartige Rechnungen gleichzeitig auszuführen. Genau das braucht man für ein Bild auf dem Monitor, denn für jeden einzelnen Bildpunkt muss die Farbe berechnet werden. Bei Full HD sind das über zwei Millionen Punkte, und das 60-mal pro Sekunde. Die CPU erledigt wenige Aufgaben nacheinander sehr schnell, die GPU sehr viele Aufgaben parallel. Deshalb setzt man GPUs heute auch für Simulationen und Künstliche Intelligenz ein."))

    addInteraction(layers["SSDHDD"], shows("Die Festplatte ist der dauerhafte Speicher des Computers. Meistens ist dies entweder eine HDD (Hard Disk Drive) mit rotierenden Magnetscheiben und einem beweglichen Schreib-Lese-Kopf oder eine SSD (Solid State Drive), ähnlich einem USB Stick, ganz ohne bewegliche Teile. Hier liegen das Betriebssystem, deine Programme und deine Dateien, und zwar auch dann noch, wenn der Strom weg ist. Dafür ist der Zugriff deutlich langsamer als beim Arbeitsspeicher: eine SSD ist um ein Vielfaches schneller als eine HDD, aber beide sind gegenüber dem RAM immer noch langsam. Deshalb wird alles, was gerade bearbeitet wird, zuerst in den Arbeitsspeicher geladen."))

    addInteraction(layers["Netzwerkkarte"], shows("Die Netzwerkkarte verbindet den Computer mit anderen Rechnern, per Kabel (Ethernet) oder per Funk (WLAN). Sie übersetzt die Daten aus dem Rechner in Signale auf der Leitung und die ankommenden Signale wieder zurück in Daten. Größere Datenmengen zerlegt sie dafür in viele kleine Pakete, die einzeln auf die Reise gehen und beim Empfänger wieder zusammengesetzt werden. Damit ein Paket auch beim richtigen Gerät ankommt, hat jede Netzwerkkarte eine eigene, weltweit eindeutige Adresse: die MAC-Adresse."))

    addInteraction(layers["Soundkarte"], shows("Die Soundkarte ist die Übersetzerin zwischen der digitalen Welt im Rechner und der analogen Welt deiner Ohren. Im Computer ist Klang nichts weiter als eine lange Folge von Zahlen; ein Digital-Analog-Wandler macht daraus eine Spannung, die den Lautsprecher in Schwingung versetzt. Beim Mikrofon läuft es genau andersherum: Der Analog-Digital-Wandler misst die Schwingung der Luft viele tausend Male pro Sekunde und legt jeden Messwert als Zahl im Speicher ab. Was passiert wohl, wenn man zu selten misst?"))

    addInteraction(layers["BIOSROM"], shows("Das BIOS (Basic Input/Output System) liegt in einem ROM (Read-Only Memory), einem Speicher, der seinen Inhalt auch ohne Strom behält und im Betrieb nur im Ausnahmefall verändert wird. Beim Einschalten steht die CPU nämlich vor einem Henne-Ei-Problem: Sie kann nur Befehle ausführen, die im Speicher stehen – aber der Arbeitsspeicher ist gerade leer. Das BIOS enthält deshalb die allerersten Befehle: Es prüft die angeschlossenen Bauteile und lädt anschließend das Betriebssystem von der Festplatte in den Arbeitsspeicher. Dieser Vorgang heißt Booten."))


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

export default ComputerRoomGame