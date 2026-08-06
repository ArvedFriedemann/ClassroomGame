import { onMount, onCleanup, createEffect } from "solid-js";
import { add, normalise, type Vec2 } from "../../../shared/Util/Vec2";
import { type MovingPlayerMsg } from "../../../shared/Games/MovingPlayers.ts";

const ZERO: Vec2 = { x: 0, y: 0 };
const isZero = (v: Vec2) => v.x === 0 && v.y === 0;
const same = (a: Vec2, b: Vec2) => a.x === b.x && a.y === b.y;

export const defaultKeyMap: Record<string, Vec2> = {
    arrowup: { x: 0, y: -1 }, w: { x: 0, y: -1 },
    arrowdown: { x: 0, y: 1 }, s: { x: 0, y: 1 },
    arrowleft: { x: -1, y: 0 }, a: { x: -1, y: 0 },
    arrowright: { x: 1, y: 0 }, d: { x: 1, y: 0 },
};

export type PlayerControlsOptions = {
    /** Accessor for the local player's name — may be empty until login completes. */
    player: () => string,
    /** Sends a message to the player subgame. */
    send: (msg: MovingPlayerMsg) => void,
    /** Which keys map to which directions. Several keys may share a direction. */
    keyMap?: Record<string, Vec2>,
    /** Key that teleports the player back to `home`. Pass null to disable. */
    homeKey?: string | null,
    home?: Vec2,
};

/**
 * Wires keyboard input to a MovingPlayerGame. Call once during component setup:
 *
 *   usePlayerControls({ player: me, send: toPlayer, home: MIN });
 *
 * Held keys are composed, so pressing up+right walks diagonally and holding
 * left+right stands still. Listeners are removed on cleanup.
 */
export function usePlayerControls(opts: PlayerControlsOptions): void {
    const keyMap = opts.keyMap ?? defaultKeyMap;
    const homeKey = opts.homeKey === undefined ? "r" : opts.homeKey;
    const home = opts.home ?? ZERO;

    // Physical keys currently down. Tracked per key rather than per direction so
    // that releasing W while ArrowUp is still held doesn't stop the player.
    const pressed = new Set<string>();
    // Last direction the server was told about, to avoid resending on every event.
    let sent: Vec2 = ZERO;

    const heldDirection = (): Vec2 =>
        [...pressed].map(k => keyMap[k]).reduce(add, ZERO);

    const sync = () => {
        const direction = heldDirection();
        if (same(direction, sent)) return;
        sent = direction;
        opts.send(isZero(direction)
            ? { type: "stop", player: opts.player(), direction: ZERO }
            : { type: "start", player: opts.player(), direction: normalise(direction) });
    };

    // userName is still empty during onMount, so connect waits for it.
    // Re-sending is harmless: the server ignores a connect for a known player.
    createEffect(() => {
        const name = opts.player();
        if (name) opts.send({ type: "connect", player: name });
    });

    onMount(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            const key = e.key.toLowerCase();
            if (key in keyMap) {
                e.preventDefault();
                if (e.repeat) return;
                pressed.add(key);
                sync();
            } else if (homeKey !== null && key === homeKey) {
                opts.send({ type: "teleport", player: opts.player(), position: home });
                // teleport clears velocity server-side; resend whatever is still held
                sent = ZERO;
                sync();
            }
        };

        const onKeyUp = (e: KeyboardEvent) => {
            if (pressed.delete(e.key.toLowerCase())) sync();
        };

        // Losing focus swallows the keyup, which would leave the player running.
        const releaseAll = () => {
            if (pressed.size === 0) return;
            pressed.clear();
            sync();
        };

        window.addEventListener("keydown", onKeyDown);
        window.addEventListener("keyup", onKeyUp);
        window.addEventListener("blur", releaseAll);

        onCleanup(() => {
            window.removeEventListener("keydown", onKeyDown);
            window.removeEventListener("keyup", onKeyUp);
            window.removeEventListener("blur", releaseAll);
            releaseAll();
        });
    });
}