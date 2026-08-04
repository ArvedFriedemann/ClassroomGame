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

const SCALE = 32;
const MIN: Vec2 = { x: 0, y: 0 };
const MAX: Vec2 = { x: 10, y: 10 };

const keyDirections: Record<string, Vec2> = {
    arrowup: { x: 0, y: -1 }, w: { x: 0, y: -1 },
    arrowdown: { x: 0, y: 1 }, s: { x: 0, y: 1 },
    arrowleft: { x: -1, y: 0 }, a: { x: -1, y: 0 },
    arrowright: { x: 1, y: 0 }, d: { x: 1, y: 0 },
};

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
    const toPlayer = (content: MovingPlayerMsg) => send({ type: "player", content });

    // userName is still empty during onMount, so connect waits for it.
    // Re-sending is harmless: the server ignores a connect for a known player.
    createEffect(() => {
        const name = me();
        if (name) toPlayer({ type: "connect", player: name });
    });

    onMount(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            const key = e.key.toLowerCase();
            const direction = keyDirections[key];
            if (direction) {
                e.preventDefault();
                if (!e.repeat) toPlayer({ type: "start", player: me(), direction });
            } else if (key === "r") {
                toPlayer({ type: "teleport", player: me(), position: MIN });
            }
        };
        const onKeyUp = (e: KeyboardEvent) => {
            const direction = keyDirections[e.key.toLowerCase()];
            if (direction) toPlayer({ type: "stop", player: me(), direction });
        };

        window.addEventListener("keydown", onKeyDown);
        window.addEventListener("keyup", onKeyUp);
        onCleanup(() => {
            window.removeEventListener("keydown", onKeyDown);
            window.removeEventListener("keyup", onKeyUp);
        });
    });

    return (
        <>
            <Show when={connected()} fallback={<p>Du wurdest ausgelogged (eventuell in einem anderen Tab eingelogged?). Versuche, das Fenster einmal neu zu laden.</p>}>
                <div style={{ position: "relative", width: "fit-content" }}>
                    <div onclick={() => send({ type: "automaton", content: {} })}>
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
                <p>Pfeiltasten oder WASD: bewegen. R: zurück zum Ursprung. Klick aufs Feld: ein Schritt des Automaten.</p>
            </Show>
        </>
    )
}

export default Game