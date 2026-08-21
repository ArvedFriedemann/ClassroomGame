import { Show, onMount, onCleanup, createEffect, type JSX, createSignal } from "solid-js";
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
import { parseSVG } from "./ParseSVG.ts";
import { moves, pointsLeft } from "../../shared/Games/MovingPlayers.ts";
import { useCamera } from "./GameControls/Camera.ts";

// const SCALE = 32;
const SCALE = 1;
const MIN: Vec2 = { x: 0, y: 0 };
const MAX: Vec2 = { x: 10, y: 10 };


declare module "solid-js" {
    namespace JSX {
        interface CustomEvents {
            interact: CustomEvent<{
                player: string;
            }>
        }
    }
}

declare global {
    interface ElementEventMap {
        interact: CustomEvent<{ player: string }>
    }
}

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

    const interactionEvent = (player: string) => new CustomEvent("interact", { detail: { player }, bubbles: true })
    const interactionEnters = (player: string) => new CustomEvent("interactEnter", { detail: { player }, bubbles: true })
    const interactionLeaves = (player: string) => new CustomEvent("interactLeave", { detail: { player }, bubbles: true })

    const toDOMCoordinates = (pos: Vec2) => {
        const m = layers["BG"].getScreenCTM()
        if (!m) return { x: 0, y: 0 } //TODO: might have weird behaviour
        return new DOMPoint(pos.x, pos.y).matrixTransform(m)
    }

    onMount(() => {
        const onKey = (ev: KeyboardEvent) => {
            if (ev.key.toLowerCase() === " ") {
                if (!(me() in state.player)) { return }
                const { x, y } = toDOMCoordinates(state.player[me()].pos)
                const elems = document.elementsFromPoint(x, y)
                for (const e of elems) {
                    e.dispatchEvent(interactionEvent(me()))
                }
            }
        }
        window.addEventListener("keydown", onKey)
        onCleanup(() => window.removeEventListener("keydown", onKey))
    })

    const addInteraction = (el: Element, act: (e: CustomEvent<{ player: string }>) => void, highlightClass = "highlight") => {
        el.addEventListener("interact", act)
        el.addEventListener("interactEnter", () => { el.classList.add(highlightClass) })
        el.addEventListener("interactLeave", () => { el.classList.remove(highlightClass) })
    }

    addInteraction(layers["BG"], (e) => { console.log("Got interaction from " + e.detail.player)})

    let lastElement: Element | null = null
    createEffect(() => {
        if (!(me() in state.player)) { return }
        const { x, y } = toDOMCoordinates(state.player[me()].pos)
        const newElement = document.elementFromPoint(x, y)
        const changed = lastElement !== newElement
        if (changed && lastElement) { lastElement.dispatchEvent(interactionLeaves(me())) }
        if (changed && newElement) { newElement.dispatchEvent(interactionEnters(me())) }
        lastElement = newElement
    })

    const { camera, stage } = useCamera(() => 80, () => state.player[me()]?.pos ?? { x: 0, y: 0 }, () => viewport)

    const asset = (source: Element) => () => source.cloneNode(true) as SVGElement

    return (
        <>
            <Show when={connected()} fallback={<p>Du wurdest ausgelogged (eventuell in einem anderen Tab eingelogged?). Versuche, das Fenster einmal neu zu laden.</p>}>
                <div class="stage" ref={stage}>
                    <svg
                        preserveAspectRatio="xMidYMid meet"
                        viewBox={camera()}>
                        {/* <g on:interact={(e) => {console.log("Got interaction from " + e.detail.player)}} > */}
                        <Level />
                        {/* </g> */}
                        <RenderPositioned objects={() => state.player} sort={(a, b) => state.player[a].pos.y - state.player[b].pos.y}>
                            {(_member, name) =>
                                <g classList={{ flip: pointsLeft(_member()) }}>
                                    <g classList={{ bob: moves(_member()) }}
                                        pointer-events="none"
                                        style={{ "--player-color": `hsl(${hueOf(name)} 70% 55%)` }}>
                                        {asset(figure.layers["figure"])()}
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