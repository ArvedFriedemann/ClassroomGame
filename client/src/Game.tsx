import { Show, onMount, onCleanup, createEffect, type JSX } from "solid-js";
import './Game.css'

import { createSyncedStore } from './SyncedStore.ts';
import { type Vec2 } from "../../shared/Util/Vec2";
import { type State2D } from "../../shared/GameClasses/ArrayState2D.ts";
import { GameOfLife, GameOfLifeArrayState2D } from '../../shared/Games/GameOfLife.ts'
import { MovingPlayerGame, type MovingPlayerMsg, type MovingPlayerState, type MultiplayerState } from '../../shared/Games/MovingPlayers.ts'
import { RenderArrayState } from "./GameRenders/ArrayStateRenderer.tsx";
import { polygonEnvironment } from '../../shared/Util/Polygons.ts'
import { parsePolygons } from '../../shared/Util/SVGPolygons.ts'
import { RenderPlayers } from "./GameRenders/PlayerRenderer.tsx";
import { GameProd } from "../../shared/GameClasses/Game.ts";
import { usePlayerControls } from "./GameControls/PlayerControls.ts";

import levelRaw from "../../shared/Assets/Level.svg?raw"

// const SCALE = 32;
const SCALE = 1;
const MIN: Vec2 = { x: 0, y: 0 };
const MAX: Vec2 = { x: 10, y: 10 };

function Game(props: { userName: () => string }): JSX.Element {
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${wsProtocol}//${window.location.hostname}:8080`;


    const domP = new DOMParser()
    const level = domP.parseFromString(levelRaw, "image/svg+xml")
    const root = level.querySelector("svg")!;
    const viewBox = root.getAttribute("viewBox")!;
    const [vx, vy, vw, vh] = viewBox.split(/[\s,]+/).map(Number);
    const INKSCAPE = level.documentElement.lookupNamespaceURI("inkscape")!;
    const layers = [...level.querySelectorAll("g")]
        .filter(el => el.getAttributeNS(INKSCAPE, "groupmode") === "layer");
    const layerObj: { [layer: string]: Element } = {}
    for (const el of layers) {
        const name = el.getAttribute("inkscape:label")
        if (name === null) { continue }
        layerObj[name] = el
    }

    const Level = () => layerObj["BG"]//<img src={level} style={{ position: 'absolute', inset: 0 }} />


    type Gametype = {
        //automaton: { msg: {}, state: State2D<boolean> }
        player: { msg: MovingPlayerMsg, state: MovingPlayerState, own: MultiplayerState }
    }
    const { state, send, connected } = createSyncedStore(wsUrl, GameProd<Gametype>(
        { player: MovingPlayerGame(32) },//{ automaton: GameOfLife(), player: MovingPlayerGame() },
        { player(state) { return { environment: polygonEnvironment(parsePolygons(layerObj["Walls"])) , players: state.player } } })); // GameOfLifeArrayState2D()(state.automaton)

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
                    <svg
                        width={vw}
                        height={vh}
                        viewBox={viewBox}>
                        scale={SCALE}
                        <Level />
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
                    <RenderPlayers
                        players={() => state.player}
                        scaleIcon={32}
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