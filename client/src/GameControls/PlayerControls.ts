import { onMount, onCleanup, createEffect } from "solid-js";
import { add, equals, normalise, sub, type Vec2 } from "../../../shared/Util/Vec2";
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

/** Keys that multiply movement speed while held. */
export const defaultSpeedKeys: Record<string, number> = {
    shift: 2,
};

export type PlayerControlsOptions = {
    /** Accessor for the local player's name — may be empty until login completes. */
    player: () => string,
    /** Sends a message to the player subgame. */
    send: (msg: MovingPlayerMsg) => void,
    /** Which keys map to which directions. Several keys may share a direction. */
    keyMap?: Record<string, Vec2>,
    /** Which keys multiply speed while held. Highest held key wins. */
    speedKeys?: Record<string, number>,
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
 * left+right stands still. Holding a speed key multiplies the walking speed;
 * the server caps the factor for non-teachers. Listeners are removed on cleanup.
 */
export function usePlayerControls(opts: PlayerControlsOptions): void {
    const keyMap = opts.keyMap ?? defaultKeyMap;
    const speedKeys = opts.speedKeys ?? defaultSpeedKeys;
    const homeKey = opts.homeKey === undefined ? "r" : opts.homeKey;
    const home = opts.home ?? ZERO;

    // Physical keys currently down. Tracked per key rather than per direction so
    // that releasing W while ArrowUp is still held doesn't stop the player.
    const pressed = new Set<string>();
    // Last direction the server was told about, to avoid resending on every event.
    let direction: Vec2 = ZERO;

    // Speed keys currently down, and the factor the server was last told about.
    const speedPressed = new Set<string>();
    let factor = 1;

    const sendDirection = () => {
        if (equals(direction, ZERO)) {
            opts.send({ type: "stop" })
        } else {
            opts.send({ type: "start", direction: direction })
        }
    }

    const sendSpeed = () => {
        const want = Math.max(1, ...[...speedPressed].map(k => speedKeys[k]));
        if (want === factor) return;
        factor = want;
        opts.send({ type: "sprint", factor });
    }

    onMount(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            const t = e.target as HTMLElement | null
            if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return //making sure we are not running around when writing

            const key = e.key.toLowerCase();
            if (key in keyMap) {
                e.preventDefault();
                if (e.repeat) return;
                pressed.add(key);
                const newDir = add(direction, keyMap[key])
                if (!equals(direction, newDir)) {
                    direction = newDir
                }
                sendDirection()
            } else if (key in speedKeys) {
                if (e.repeat) return;
                speedPressed.add(key);
                sendSpeed();
            } else if (homeKey !== null && key === homeKey) {
                opts.send({ type: "teleport", position: home });
            }
        };

        const onKeyUp = (e: KeyboardEvent) => {
            const key = e.key.toLowerCase()

            if (speedPressed.delete(key)) { sendSpeed() }

            if (pressed.delete(key)) {
                direction = sub(direction, keyMap[key])
                sendDirection()
            }
            if (pressed.size === 0) { //safety mechanism
                direction = ZERO
                sendDirection()
            }
        };

        // Losing focus swallows the keyup, which would leave the player running.
        const releaseAll = () => {
            if (speedPressed.size !== 0) { speedPressed.clear(); sendSpeed(); }
            if (pressed.size === 0) return;
            pressed.clear();
            opts.send({ type: "stop" })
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