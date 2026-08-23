import { createEffect, createSignal } from "solid-js";

export function AnswerField(props: { value: () => string, onCommit: (v: string) => void }) {
    let ref!: HTMLTextAreaElement;
    const [editing, setEditing] = createSignal(false);

    // adopt server value only when not editing
    createEffect(() => {
        const v = props.value();
        if (!editing() && ref && ref.value !== v) ref.value = v;
    });

    let timer: number | undefined;
    const onInput = () => {
        clearTimeout(timer);
        timer = setTimeout(() => props.onCommit(ref.value), 400);
    };

    return (
        <textarea
            ref={ref}
            onFocus={() => setEditing(true)}
            onBlur={() => { setEditing(false); clearTimeout(timer); props.onCommit(ref.value) }}
            onInput={onInput}
        />
    );
}