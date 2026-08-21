import { createSignal, onCleanup } from "solid-js"
import type { Vec2 } from "../../../shared/Util/Vec2"

/* function that creates the input to viewBox for an svg to act as a camera into the svg */
export function useCamera(viewH: () => number, pos: () => Vec2, viewport: () => { vx: number, vy: number, vh: number, vw: number }): {
    stage: (el: HTMLElement) => void;
    camera: () => string;
} {
    const [box, setBox] = createSignal({ w: 16, h: 9 })

    const stage = (el: HTMLElement) => {
        const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }))
        ro.observe(el)
        onCleanup(() => ro.disconnect())
    }

    const clampAxis = (want: number, lo: number, span: number, size: number) =>
        size >= span
            ? lo + (span - size) / 2                       // view exceeds level: centre it
            : Math.min(Math.max(want, lo), lo + span - size)

    return {
        stage,
        camera: () => {
            const vp = viewport()
            const p = pos()
                ?? { x: vp.vx + vp.vw / 2, y: vp.vy + vp.vh / 2 }
            const { w: cw, h: ch } = box()

            let h = viewH()
            let w = h * (cw / ch)

            // don't let the view be wider than the level unless it has to be
            if (w > vp.vw) { w = vp.vw; h = w * (ch / cw) }

            const x = clampAxis(p.x - w / 2, vp.vx, vp.vw, w)
            const y = clampAxis(p.y - h / 2, vp.vy, vp.vh, h)
            return `${x} ${y} ${w} ${h}`
        }
    }
}