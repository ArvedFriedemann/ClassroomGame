import { Show, createSignal, onMount, onCleanup, type JSX } from "solid-js";
import { answerQ, type QuestionsMsg, type QuestionsState } from "../../../shared/Games/Questions";
import type { Role } from "../../../shared/GameClasses/Roles";
import '../tools/Overlay.css';
import './Questions.css';

export function QuestionOverlay(props: {
    state: QuestionsState,
    me: () => string,
    role?: () => Role | null,
    send: (m: QuestionsMsg) => void,
}): JSX.Element {
    return (
        <Show when={props.state.active} keyed>
            {(activeId) => {
                const q = () => props.state.questions[activeId];
                const mine = () => q()?.answers[props.me()];
                const isTeacher = () => props.role?.() === "teacher";

                // Teacher-only, and local: hiding does not clear the question
                // for the students. Resets on a new question (Show is keyed).
                const [hidden, setHidden] = createSignal(false);

                let ref: HTMLTextAreaElement | undefined;
                let panel: HTMLDivElement | undefined;

                onMount(() => {
                    ref?.focus();
                    // usePlayerControls stops the player on window blur — a held
                    // movement key would otherwise keep them running underneath.
                    window.dispatchEvent(new Event("blur"));

                    // Swallow game keys, but let the textarea have its own.
                    const onKey = (e: KeyboardEvent) => {
                        if (hidden()) return;
                        if (!panel?.contains(e.target as Node)) e.stopPropagation();
                    };
                    window.addEventListener("keydown", onKey, { capture: true });
                    window.addEventListener("keyup", onKey, { capture: true });
                    onCleanup(() => {
                        window.removeEventListener("keydown", onKey, { capture: true });
                        window.removeEventListener("keyup", onKey, { capture: true });
                    });
                });

                return (
                    <Show when={!hidden()} fallback={
                        <button class="question-peek" onclick={() => setHidden(false)}>
                            Frage anzeigen
                        </button>
                    }>
                        <div class="overlay-backdrop question-backdrop">
                            <div class="overlay-panel question-overlay" ref={panel}>
                                <p class="prompt">{q().prompt}</p>
                                <textarea ref={ref} rows={5} disabled={q().closed} />
                                <div class="question-actions">
                                    <button
                                        disabled={q().closed}
                                        onclick={() => {
                                            if (ref!.value.trim() === "") return;
                                            props.send(answerQ(activeId, props.me(), ref!.value));
                                        }}
                                    >
                                        {mine()?.submitted ? "Erneut abschicken" : "Abschicken"}
                                    </button>
                                    <Show when={mine()?.submitted}><span>✓ abgeschickt</span></Show>
                                    <Show when={q().closed}><span>Geschlossen</span></Show>
                                    <Show when={isTeacher()}>
                                        <button onclick={() => setHidden(true)}>Ausblenden</button>
                                    </Show>
                                </div>
                            </div>
                        </div>
                    </Show>
                );
            }}
        </Show>
    );
}