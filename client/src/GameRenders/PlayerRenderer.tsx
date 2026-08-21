import { For, type JSX } from "solid-js";
import { type Vec2 } from "../../../shared/Util/Vec2";
import { type Family } from "../../../shared/GameClasses/Game";

export type Positioned = { pos: Vec2 }

/**
 * Per-object appearance. Receives an *accessor*, not a value, so a `reconcile`
 * that replaces the object wholesale does not leave the row holding a dead
 * reference. Whatever it returns is rendered in game coordinates, already
 * translated to the object's position.
 */
export type ObjectRenderer<A> = (member: () => A, key: string) => JSX.Element

/**
 * Places every member of a family at its position. Knows nothing about how they
 * look — that is `children` — and nothing about screen coordinates, because the
 * enclosing <svg viewBox> handles that (see note at the bottom of this file).
 *
 * Keyed on names, not entries: moving an object changes only that group's
 * transform, it does not re-create the list.
 */
export function RenderPositioned<A extends Positioned>(props: {
    objects: () => Family<A>,
    /** SVG has no z-index; stacking is document order. Sort to control it. */
    sort?: (a: string, b: string) => number,
    /** Degrees, e.g. to face the direction of travel. */
    rotation?: (member: () => A, key: string) => number,
    children: ObjectRenderer<A>,
}): JSX.Element {
    const keys = () => {
        const k = Object.keys(props.objects());
        return props.sort ? [...k].sort(props.sort) : k;
    };

    return (
        <For each={keys()}>
            {(key) => {
                const member = () => props.objects()[key];
                const transform = () => {
                    const { x, y } = member().pos;
                    const r = props.rotation?.(member, key) ?? 0;
                    return `translate(${x} ${y})` + (r === 0 ? "" : ` rotate(${r})`);
                };
                return <g transform={transform()}>{props.children(member, key)}</g>;
            }}
        </For>
    );
}

/** Puts `key` last in document order — the SVG equivalent of a higher z-index. */
export const lastIf = (pred: (key: string) => boolean) =>
    (a: string, b: string) => Number(pred(a)) - Number(pred(b));

/**
 * The common case: an asset from the level's <defs>, anchored and resized.
 *
 * `origin` is in the sprite's own units (e.g. { x: 32, y: 64 } for the feet of a
 * 64x64 drawing), `scale` converts sprite units to game units. Both are sprite
 * properties, which is why they live here and not on RenderPositioned — a label
 * rendered next to a sprite should not inherit the sprite's scale.
 */
export function Sprite(props: {
    href: string,
    origin?: Vec2,
    scale?: number,
}): JSX.Element {
    const s = () => props.scale ?? 1;
    const o = () => props.origin ?? { x: 0, y: 0 };
    // right-to-left: shift by -origin in sprite units, then convert to game units
    return <use href={props.href} transform={`scale(${s()}) translate(${-o().x} ${-o().y})`} />;
}

// ---------------------------------------------------------------------------
// Player markers — one possible ObjectRenderer, kept as it was.
// ---------------------------------------------------------------------------

// Stable, deterministic colour per player name — same student, same colour
// on every client, without the server having to hand out palettes.
export function hueOf(name: string): number {
    let h = 2166136261;
    for (let i = 0; i < name.length; i++) {
        h ^= name.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    h ^= h >>> 15;              // this is what mixes the last character in
    return (h >>> 0) % 360;
}

export function PlayerMarker(props: {
    name: string,
    self?: boolean,
    /** Diameter in game units. */
    size?: number,
}): JSX.Element {
    const r = () => (props.size ?? 1) / 2;
    const hue = hueOf(props.name);

    return (
        <>
            <circle
                r={r() * 0.68}
                fill={`hsl(${hue} 70% 55%)`}
                stroke={props.self ? "#f5f7fa" : `hsl(${hue} 70% 30%)`}
                stroke-width={r() * 0.14}
            />
            <text
                y={r() * 0.26}
                text-anchor="middle"
                font-size={r() * 0.72+""}
                font-weight="700"
                fill="#12141a"
            >
                {props.name.slice(0, 1).toUpperCase()}
            </text>
            <text
                y={r() * 1.5}
                text-anchor="middle"
                font-size={r() * 0.56 +""}
                fill="#c8cede"
                stroke="#000"
                stroke-width={r() * 0.1}
                paint-order="stroke"
            >
                {props.name}
            </text>
        </>
    );
}

/** The old RenderPlayers, now just one instantiation among many. */
export function RenderPlayers(props: {
    players: () => Family<Positioned>,
    self?: () => string,
    size?: number,
}): JSX.Element {
    return (
        <RenderPositioned objects={props.players} sort={lastIf(k => props.self?.() === k)}>
            {(_member, name) => (
                <PlayerMarker name={name} self={props.self?.() === name} size={props.size} />
            )}
        </RenderPositioned>
    );
}

// ---------------------------------------------------------------------------
// Mount inside a single <svg> whose viewBox is in game coordinates:
//
//   <svg viewBox={`${min.x} ${min.y} ${w} ${h}`}>
//     <defs innerHTML={level.defs} />
//     <For each={level.order}>{(name) =>
//       <g id={name}>{level.layers[name]}{overlays[name]?.()}</g>
//     }</For>
//   </svg>
//
// `pointer-events="none"` belongs on the overlay <g>, once, rather than on
// every marker.
// ---------------------------------------------------------------------------