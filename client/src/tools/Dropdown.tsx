import { createSignal, Show, type JSX } from "solid-js";

export function Dropdown(props: { label: JSX.Element, children: JSX.Element }): JSX.Element {
    const [open, setOpen] = createSignal(false);
    return (
        <div class="dropdown">
            <button type="button" onclick={() => setOpen(!open())}>{props.label}</button>
            <Show when={open()}>
                <div class="dropdown-panel">{props.children}</div>
            </Show>
        </div>
    );
}