import { createEffect, onCleanup, onMount, getOwner } from "solid-js";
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

export function useInteractionEvent(me: () => string, pos: () => Vec2 | undefined, level: () => SVGGElement, key: string = " ") {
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
            if (ev.key.toLowerCase() === key) {
                //TODO: Dirty fix for keeping space when texting but not having it interact with anything else...
                const el = document.activeElement as HTMLElement | null
                if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el?.isContentEditable) return
                el?.blur()

                const p = pos()
                if (p === undefined) { return }
                const { x, y } = toDOMCoordinates(p)
                const elem = document.elementFromPoint(x, y)
                if (elem) {
                    elem.dispatchEvent(interactionEvent(me()))
                }
            }
        }
        window.addEventListener("keydown", onKey)
        onCleanup(() => window.removeEventListener("keydown", onKey))
    })


    let lastElement: Element | null = null
    createEffect(() => {
        const p = pos()
        if (p === undefined) { return }
        const { x, y } = toDOMCoordinates(p)
        const newElement = document.elementFromPoint(x, y)
        const changed = lastElement !== newElement
        if (changed && lastElement) { lastElement.dispatchEvent(interactionLeaves(me())) }
        if (changed && newElement) { newElement.dispatchEvent(interactionEnters(me())) }
        lastElement = newElement
    })


    const addInteraction = (
        el: Element,
        act: (e: CustomEvent<{ player: string }>) => void,
        highlightClass = "highlight",
    ) => {
        const onEnter = () => { el.classList.add(highlightClass) }
        const onLeave = () => { el.classList.remove(highlightClass) }
        el.addEventListener("interact", act)
        el.addEventListener("interactEnter", onEnter)
        el.addEventListener("interactLeave", onLeave)

        const dispose = () => {
            el.removeEventListener("interact", act)
            el.removeEventListener("interactEnter", onEnter)
            el.removeEventListener("interactLeave", onLeave)
            el.classList.remove(highlightClass)
            if (lastElement === el) lastElement = null
        }
        if (getOwner()) onCleanup(dispose)
        return dispose
    }

    return addInteraction
}