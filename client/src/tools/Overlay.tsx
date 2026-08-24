import { Show, createSignal, onMount, onCleanup, type JSX } from "solid-js";
import "./Overlay.css";

export type OverlayContent = JSX.Element | string;

export function useOverlay() {
    const [content, setContent] = createSignal<OverlayContent | null>(null);

    const isOpen = () => content() !== null;
    const close = () => setContent(null);
    // functional setter: a JSX.Element may itself be a function in Solid,
    // so a bare setContent(c) would be read as an updater.
    const show = (c: OverlayContent) => setContent(() => c);

    const Overlay = (): JSX.Element => {
        onMount(() => {
            const onKey = (e: KeyboardEvent) => {
                if (!isOpen()) return;
                e.stopPropagation();               // swallow movement/interact keys
                if (e.key === "Escape" || e.key === "Enter") close();
            };
            window.addEventListener("keydown", onKey, { capture: true });
            onCleanup(() => window.removeEventListener("keydown", onKey, { capture: true }));
        });

        return (
            <Show when={content()}>
                {(c) => (
                    <div class="overlay-backdrop" onClick={close}>
                        <div class="overlay-panel" onClick={(e) => e.stopPropagation()}>
                            <button class="overlay-close" onClick={close}>✗</button>
                            <div class="overlay-body">
                                {typeof c() === "string"
                                    ? <p class="overlay-text">{c() as string}</p>
                                    : c()}
                            </div>
                        </div>
                    </div>
                )}
            </Show>
        );
    };

    return { show, close, isOpen, Overlay };
}