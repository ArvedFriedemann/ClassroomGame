import { Show, type JSX } from "solid-js";
import { answerQ, type QuestionsMsg, type QuestionsState } from "../../../shared/Games/Questions";
import './Questions.css';

export function QuestionOverlay(props: {
    state: QuestionsState,
    me: () => string,
    send: (m: QuestionsMsg) => void,
}): JSX.Element {
    const q = () => props.state.active ? props.state.questions[props.state.active] : undefined;
    const mine = () => q()?.answers[props.me()];

    let ref!: HTMLTextAreaElement;

    return (
        <Show when={props.state.active} keyed>
            {(activeId) => {
                const q = () => props.state.questions[activeId];
                const mine = () => q()?.answers[props.me()];
                let ref!: HTMLTextAreaElement;
                return (
                    <div class="question-overlay">
                        <p class="prompt">{q().prompt}</p>
                        <textarea ref={ref} rows={5} disabled={q().closed} />
                        <div class="question-actions">
                            <button
                                disabled={q().closed}
                                onclick={() => {
                                    if (ref.value.trim() === "") return;
                                    props.send(answerQ(activeId, props.me(), ref.value));
                                }}
                            >
                                {mine()?.submitted ? "Erneut abschicken" : "Abschicken"}
                            </button>
                            <Show when={mine()?.submitted}><span>✓ abgeschickt</span></Show>
                            <Show when={q().closed}><span>Geschlossen</span></Show>
                        </div>
                    </div>
                );
            }}
        </Show>
    );
}