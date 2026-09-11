import { Show, For, createSignal, Switch, Match, type JSX } from "solid-js";
import './IndividualPricingGame.css'

import { createSyncedStore } from './SyncedStore.ts';
import { type Vec2 } from "../../shared/Util/Vec2";
import { hueOf, RenderPositioned } from "./GameRenders/PlayerRenderer.tsx";
import { usePlayerControls } from "./GameControls/PlayerControls.ts";
import {
    PricingGame, shoppingMall,
    playerInput, shopperInput, control,
    resetShopper,
    phoneText, idText, friendsText, shopText, internetText,
    textMsg, type TextId,
} from "../../shared/Games/PricingGame.ts"
import { type ItemId, type ShopId } from "../../shared/Games/Shopping.ts"

import levelRaw from "../../shared/Assets/IndividualPricingLevel.svg?raw"
import Figure from "../../shared/Assets/Figure.svg?raw"

import { loadLevel } from "../../shared/Util/Level.ts";
import { asset, parseSVG } from "./ParseSVG.ts";
import { moves, pointsLeft } from "../../shared/Games/MovingPlayers.ts";
import { useCamera } from "./GameControls/Camera.ts";
import { useInteractionEvent } from "./GameControls/InteractionEvent.ts";

import { type Role } from "../../shared/GameClasses/Roles.ts"
import { Dropdown } from "./tools/Dropdown.tsx";
import { useOverlay, type OverlayContent } from "./tools/Overlay.tsx";
import { QuestionAdmin } from "./GameRenders/QuestionAdmin.tsx";
import { QuestionOverlay } from "./GameRenders/QuestionOverlay.tsx";
import { ImportantWords } from "./GameRenders/ImportantWords.tsx";
import { getPointsFromStates } from "../../shared/Games/ImportantWordsGame.ts";

const MIN: Vec2 = { x: 0, y: 0 };
const market = shoppingMall;

function PricingRoomGame(props: { userName: () => string, role: () => Role | null }): JSX.Element {
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${wsProtocol}//${window.location.hostname}:8080`;

    const { layers, viewport } = loadLevel(levelRaw, parseSVG)
    const figure = loadLevel(Figure, parseSVG)

    const game = PricingGame(layers)
    const { state, send, connected } = createSyncedStore(wsUrl, game);

    const me = () => props.userName();
    const my = () => state.shopper[me()];
    const phase = () => state.control.phase;

    const LayersExcept = (...hidden: string[]) => () =>
        <>{Object.entries(layers)
            .filter(([name]) => !hidden.includes(name))
            .map(([, el]) => el)}</>;
    const Level = LayersExcept("Walls", "Door")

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

    addInteraction(layers["Phone"], shows(Words("phone", phoneText)))
    addInteraction(layers["ID"], shows(Words("id", idText)))
    addInteraction(layers["Friends"], shows(Words("friends", friendsText)))
    addInteraction(layers["Shop"], shows(Words("shop", shopText)))
    addInteraction(layers["Internet"], shows(Words("internet", internetText)))
    addInteraction(layers["PointsTerminal"], () => show(Score()))


    // --- one counter per shop -----------------------------------------------

    const Counter = (shop: ShopId) => (
        <div class="counter">
            <h3>{market.shops[shop].name}</h3>
            <Show when={phase() === "shopping"} fallback={<p>Geschlossen.</p>}>
                <For each={Object.keys(market.items)}>{(item) => {
                    const quote = () => my()?.quotes[shop]?.[item]
                    const owned = () => (my()?.inventory[item] ?? 0) > 0
                    return (
                        <div class="row">
                            <span>{market.items[item].name}</span>
                            <Show when={!owned()} fallback={<span>✓ gekauft</span>}>
                                <Show when={quote() !== undefined} fallback={
                                    <button onClick={() => send(shopperInput(me(), { type: "ask", shop, item }))}>
                                        Nach dem Preis fragen
                                    </button>
                                }>
                                    <button
                                        disabled={quote()! > (my()?.money ?? 0)}
                                        onClick={() => send(shopperInput(me(), { type: "buy", shop, item }))}>
                                        Für {quote()} € kaufen
                                    </button>
                                </Show>
                            </Show>
                        </div>
                    )
                }}</For>
            </Show>
        </div>
    )

    for (const shop in market.shops)
        addInteraction(layers[shop], () => {
            send(shopperInput(me(), { type: "enter", shop }))
            const tags = state.shopper[me()].quotes
            for (const t in tags) {
                delete (tags[t])
            }
            show(Counter(shop))
        })

    // --- the reveal ---------------------------------------------------------

    const markupOf = (item: ItemId): number => {
        const n = my()?.interest[item] ?? 0
        return Math.round((market.markupPerAsk * n) * 100)
    }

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
                <Show when={props.role() === "teacher"} >
                    <div class={"flex-container-light"}>
                        <Dropdown label={"Bewegung"}>
                            <button onClick={() => send(playerInput(me(), { type: "toggleGhost" }))}>
                                Ghost
                                <Show when={state.player[me()]?.ghost} fallback={"✗"}>✓</Show>
                            </button>
                        </Dropdown>
                        <Dropdown label={"Spiel"}>
                            <button onClick={() => send(control("phase", "lobby"))}>
                                Vorbereitung {phase() === "lobby" ? "✓" : ""}
                            </button>
                            <button onClick={() => send(control("phase", "shopping"))}>
                                Einkaufen starten {phase() === "shopping" ? "✓" : ""}
                            </button>
                            <button onClick={() => send(control("phase", "reveal"))}>
                                Auflösung {phase() === "reveal" ? "✓" : ""}
                            </button>
                            <button onClick={() => {
                                Object.keys(state.shopper).forEach(k => send(resetShopper(k)))
                                send(control("phase", "lobby"))
                            }}>
                                Neue Runde
                            </button>
                            <button onClick={() => send(control("door", !state.control.door))}>
                                Tür
                                <Show when={state.control.door} fallback={" ✗"}> ✓</Show>
                            </button>
                        </Dropdown>
                        <Dropdown label={"Fragen"}>
                            <QuestionAdmin state={state.quiz} send={m => send({ type: "quiz", content: m })} />
                        </Dropdown>
                    </div>
                </Show>
                <QuestionOverlay state={state.quiz} me={me} role={props.role} send={m => send({ type: "quiz", content: m })} />

                <Show when={phase() === "shopping" && my()}>
                    <div class="wallet">
                        <span class="money">{my().money} €</span>
                        <For each={Object.keys(my().list)}>{(item) =>
                            <span classList={{ got: (my().inventory[item] ?? 0) > 0 }}>
                                {(my().inventory[item] ?? 0) > 0 ? "✓" : "○"} {market.items[item].name}
                            </span>
                        }</For>
                    </div>
                </Show>

                <Show when={phase() === "reveal" && my()}>
                    <div class="dossier">
                        <h3>Was die Geschäfte über dich gespeichert haben</h3>
                        <For each={Object.keys(market.items)}>{(item) =>
                            <div class="row">
                                <span>{market.items[item].name}</span>
                                <span>{my().interest[item] ?? 0}× Interesse gezeigt</span>
                                <span class="markup">+{markupOf(item)} % Aufschlag</span>
                            </div>
                        }</For>
                        <p>Ausgegeben: {market.startMoney - my().money} €</p>
                        <p class="hint">
                            Jede Preisanfrage wurde gespeichert und an alle Geschäfte weitergegeben.
                            Gekauft hattest du zu dem Zeitpunkt noch gar nichts.
                        </p>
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
                    Pfeiltasten oder WASD: bewegen. Shift: Sprinten. Leertaste: Verkäufer ansprechen.
                    <button onClick={() => setZoom(zoom() - 10)}>+</button>
                    <button onClick={() => setZoom(zoom() + 10)}>-</button>
                </div>
            </Show>
        </>
    )
}

export default PricingRoomGame