import { createEffect, onCleanup, onMount } from "solid-js";
import type { Vec2 } from "../../../shared/Util/Vec2";

declare module "solid-js" {
    namespace JSX {
        interface CustomEvents {
            interact: CustomEvent<{
                player: string;
            }>
        }
    }
}

declare global {
    interface ElementEventMap {
        interact: CustomEvent<{ player: string }>
    }
}

export function useInteractionEvent(me: () => string, pos: () => Vec2 | undefined, level: () => SVGGElement) {
    const interactionEvent = (player: string) => new CustomEvent("interact", { detail: { player }, bubbles: true })
    const interactionEnters = (player: string) => new CustomEvent("interactEnter", { detail: { player }, bubbles: true })
    const interactionLeaves = (player: string) => new CustomEvent("interactLeave", { detail: { player }, bubbles: true })

    const toDOMCoordinates = (pos: Vec2) => {
        const m = level().getScreenCTM()
        if (!m) return { x: 0, y: 0 } //TODO: might have weird behaviour
        return new DOMPoint(pos.x, pos.y).matrixTransform(m)
    }

    onMount(() => {
        const onKey = (ev: KeyboardEvent) => {
            if (ev.key.toLowerCase() === " ") {
                const p = pos()
                if(p === undefined) { return }
                const { x, y } = toDOMCoordinates(p)
                const elems = document.elementsFromPoint(x, y)
                for (const e of elems) {
                    e.dispatchEvent(interactionEvent(me()))
                }
            }
        }
        window.addEventListener("keydown", onKey)
        onCleanup(() => window.removeEventListener("keydown", onKey))
    })


    let lastElement: Element | null = null
    createEffect(() => {
        const p = pos()
        if(p === undefined) { return }
        const { x, y } = toDOMCoordinates(p)
        const newElement = document.elementFromPoint(x, y)
        const changed = lastElement !== newElement
        if (changed && lastElement) { lastElement.dispatchEvent(interactionLeaves(me())) }
        if (changed && newElement) { newElement.dispatchEvent(interactionEnters(me())) }
        lastElement = newElement
    })


    const addInteraction = (el: Element, act: (e: CustomEvent<{ player: string }>) => void, highlightClass = "highlight") => {
        el.addEventListener("interact", act)
        el.addEventListener("interactEnter", () => { el.classList.add(highlightClass) })
        el.addEventListener("interactLeave", () => { el.classList.remove(highlightClass) })
        return el
    }

    return addInteraction
}