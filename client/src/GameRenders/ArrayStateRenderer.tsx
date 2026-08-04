import { createMemo, For, type JSX } from "solid-js";
import { type Vec2 } from "../../../shared/Util/Vec2";
import { type ArrayState2D } from "../../../shared/GameClasses/ArrayState2D";

export function RenderArrayState<A>(props: { state: () => ArrayState2D<A>, scale: number, min: () => Vec2, max: () => Vec2, renderElem: (a: A) => JSX.Element }): JSX.Element {
    const cols = () => props.max().x - props.min().x + 1;
    const rows = () => props.max().y - props.min().y + 1;

    // Row-major order (y outer, x inner) matches how CSS grid auto-flows
    // items into grid-template-columns, left-to-right then next row.
    const cells = createMemo(() => {
        const list: { key: string; pos: Vec2; value: A }[] = [];
        for (let y = props.min().y; y <= props.max().y; y++) {
            for (let x = props.min().x; x <= props.max().x; x++) {
                const pos = { x, y };
                list.push({ key: `${x},${y}`, pos, value: props.state().getCell(pos) });
            }
        }
        return list;
    });

    return (
        <div
            style={{
                display: "grid",
                "grid-template-columns": `repeat(${cols()}, ${props.scale}px)`,
                "grid-template-rows": `repeat(${rows()}, ${props.scale}px)`,
                width: `${cols() * props.scale}px`,
                height: `${rows() * props.scale}px`,
            }}
        >
            <For each={cells()}>
                {(cell) => (
                    <div
                        style={{
                            width: `${props.scale}px`,
                            height: `${props.scale}px`,
                            "background-color":
                                (cell.pos.x + cell.pos.y) % 2 === 0 ? "#1a1c22" : "#20232b",
                            display: "flex",
                            "align-items": "center",
                            "justify-content": "center",
                            "box-sizing": "border-box",
                        }}
                    >
                        {props.renderElem(cell.value)}
                    </div>
                )}
            </For>
        </div>
    );
}