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

    return {
        stage,
        camera: () => {
            const vp = viewport()
            const p = pos()
                ?? { x: vp.vx + vp.vw / 2, y: vp.vy + vp.vh / 2 }
            const { w: cw, h: ch } = box()

            const h = viewH()
            const w = h * (cw / ch)

            return `${p.x - w / 2} ${p.y - h / 2} ${w} ${h}`
        }
    }
}