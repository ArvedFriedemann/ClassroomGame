import { For, type JSX } from "solid-js";
import { type Vec2 } from "../../../shared/Util/Vec2";

// Stable, deterministic colour per player name — same student, same colour
// on every client, without the server having to hand out palettes.
function hueOf(name: string): number {
    let h = 0;
    for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;
    return h;
}

/**
 * Absolutely positioned markers, meant to be laid over a RenderArrayState of
 * the same `scale` and `min`. Takes MultiplayerState directly — positions are
 * fractional, so a player at { x: 2.5, y: 3 } sits half a cell to the right.
 */
export function RenderPlayers(props: {
    players: () => Record<string, { pos: Vec2 }>,
    scale: number,
    scaleIcon: number,
    min: () => Vec2,
    self?: () => string,
}): JSX.Element {
    // Keyed on names, not entries: moving a player changes only that marker's
    // position, it does not re-create the whole list.
    const names = () => Object.keys(props.players());

    return (
        <For each={names()}>
            {(name) => {
                const pos = () => props.players()[name].pos;
                const isSelf = () => props.self?.() === name;
                const hue = hueOf(name);
                return (
                    <div
                        title={name}
                        style={{
                            position: "absolute",
                            left: `${(pos().x - props.min().x) * props.scale}px`,
                            top: `${(pos().y - props.min().y) * props.scale}px`,
                            width: `${props.scaleIcon}px`,
                            height: `${props.scaleIcon}px`,
                            transform: "translate(-50%, -50%)",
                            display: "flex",
                            "align-items": "center",
                            "justify-content": "center",
                            "pointer-events": "none",
                            "z-index": isSelf() ? 2 : 1,
                        }}
                    >
                        <div
                            style={{
                                width: `${props.scaleIcon * 0.68}px`,
                                height: `${props.scaleIcon * 0.68}px`,
                                "border-radius": "50%",
                                background: `hsl(${hue} 70% 55%)`,
                                border: isSelf()
                                    ? "2px solid #f5f7fa"
                                    : `2px solid hsl(${hue} 70% 30%)`,
                                "box-sizing": "border-box",
                                display: "flex",
                                "align-items": "center",
                                "justify-content": "center",
                                "font-size": `${props.scaleIcon * 0.36}px`,
                                "font-weight": 700,
                                color: "#12141a",
                                "line-height": 1,
                            }}
                        >
                            {name.slice(0, 1).toUpperCase()}
                        </div>
                        <div
                            style={{
                                position: "absolute",
                                top: "100%",
                                left: "50%",
                                transform: "translateX(-50%)",
                                "font-size": `${Math.max(8, props.scaleIcon * 0.28)}px`,
                                color: "#c8cede",
                                "white-space": "nowrap",
                                "text-shadow": "0 1px 2px #000",
                            }}
                        >
                            {name}
                        </div>
                    </div>
                );
            }}
        </For>
    );
}