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

    layers["BG"].addEventListener("interact", (e) => { console.log("Got interaction from " + e.detail.player) })
    layers["BG"].addEventListener("interactEnter", () => { layers["BG"].classList.add("highlight") })
    layers["BG"].addEventListener("interactLeave", () => { layers["BG"].classList.remove("highlight") })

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

    const [box, setBox] = createSignal({ w: 16, h: 9 })

    const stage = (el: HTMLElement) => {
        const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }))
        ro.observe(el)
        onCleanup(() => ro.disconnect())
    }

    const VIEW_H = 80    // game units visible vertically — this is your zoom

    const clampAxis = (want: number, lo: number, span: number, size: number) =>
        size >= span
            ? lo + (span - size) / 2                       // view exceeds level: centre it
            : Math.min(Math.max(want, lo), lo + span - size)

    const camera = () => {
        const p = state.player[me()]?.pos
            ?? { x: viewport.vx + viewport.vw / 2, y: viewport.vy + viewport.vh / 2 }
        const { w: cw, h: ch } = box()

        let h = VIEW_H
        let w = h * (cw / ch)

        // don't let the view be wider than the level unless it has to be
        if (w > viewport.vw) { w = viewport.vw; h = w * (ch / cw) }

        const x = clampAxis(p.x - w / 2, viewport.vx, viewport.vw, w)
        const y = clampAxis(p.y - h / 2, viewport.vy, viewport.vh, h)
        return `${x} ${y} ${w} ${h}`
    }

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