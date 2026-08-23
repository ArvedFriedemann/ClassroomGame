import { type JSX } from "solid-js"
import { type Data, type DataKind, kindHue, kindLabel } from "../../../shared/Games/Data"

/**
 * Placeholder graphics for a datum. Deliberately crude — a coloured card with a
 * letter — so it is obvious these are stand-ins. When the real item SVGs exist,
 * this is the only file that changes: everything else refers to items by their
 * `Data`, never by their appearance.
 */

const mark: Record<DataKind, string> = {
    program: "P", file: "D", input: "E", graphics: "Z", image: "B", corrupted: "?",
}

export function ItemSprite(props: {
    data: Data,
    /** Width in level units. Slots are about 23 wide. */
    size?: number,
    /** Draw the label underneath. Off inside slots, on for things lying around. */
    caption?: boolean,
}): JSX.Element {
    const w = () => props.size ?? 15
    const h = () => w() * 0.78
    const hue = () => kindHue[props.data.kind]

    return (
        <g class="item-sprite">
            <rect
                x={-w() / 2} y={-h() / 2} width={w()} height={h()} rx={w() * 0.12}
                fill={`hsl(${hue()} 65% 58%)`}
                stroke={`hsl(${hue()} 60% 25%)`}
                stroke-width={w() * 0.06}
            />
            {/* a folded corner, so the cards do not read as plain rectangles */}
            <path
                d={`M ${w() / 2 - w() * 0.28} ${-h() / 2} L ${w() / 2} ${-h() / 2 + h() * 0.34} L ${w() / 2 - w() * 0.28} ${-h() / 2 + h() * 0.34} Z`}
                fill={`hsl(${hue()} 60% 78%)`}
            />
            <text
                y={h() * 0.2} text-anchor="middle"
                font-size={h() * 0.62 + ""} font-weight="700"
                fill={`hsl(${hue()} 70% 18%)`}
            >
                {mark[props.data.kind]}
            </text>
            {props.caption && (
                <text
                    y={h() * 0.5 + w() * 0.26} text-anchor="middle"
                    font-size={w() * 0.24 + ""}
                    fill="#e6e9f2" stroke="#000" stroke-width={w() * 0.05} paint-order="stroke"
                >
                    {props.data.label}
                </text>
            )}
        </g>
    )
}

/** One line for the status bar and the tooltips. */
export const itemLine = (d: Data): string =>
    `${kindLabel[d.kind]}: ${d.label}` + (d.note ? ` (${d.note})` : "")