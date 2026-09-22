import { createEffect, createSignal, For, Show, type JSX } from "solid-js";
import { activateQ, askQ, type QuestionsMsg, type QuestionsState } from "../../../shared/Games/Questions";
import './Questions.css';

export function QuestionAdmin(props: {
    state: QuestionsState, send: (m: QuestionsMsg) => void,
}): JSX.Element {
    let promptRef!: HTMLTextAreaElement;
    const [sel, setSel] = createSignal<string[]>([]);
    const [selectedId, setSelectedId] = createSignal<string | null>(null);

    createEffect(() => { const a = props.state.active; if (a) setSelectedId(a) });

    const qid = () => selectedId();
    const q = () => qid() ? props.state.questions[qid()!] : undefined;
    const isShown = () => props.state.active === qid();
    const allIds = () => Object.keys(props.state.questions).toSorted().reverse();
    const submitted = () => Object.entries(q()?.answers ?? {}).filter(([, a]) => a.submitted);
    const toggle = (k: string) => setSel(s => s.includes(k) ? s.filter(x => x !== k) : [...s, k]);
    const newId = () => `q${Date.now().toString(36)}`;

    const pose = (prompt: string) => {
        if (prompt.trim() === "") return;
        const id = newId();
        props.send(askQ(id, prompt));
        props.send(activateQ(id));
        promptRef.value = ""; setSel([]);
    };

    const loadComparison = () => {
        const texts = sel().map(k => q()!.answers[k]?.text).filter(Boolean);
        promptRef.value = "Vergleicht diese Antworten:\n\n" + texts.map(t => `— ${t}`).join("\n\n");
        promptRef.focus();
    };

    const submittedKeys = () =>
        Object.keys(q()?.answers ?? {}).filter(k => q()!.answers[k].submitted).toSorted();

    return (
        <div class="question-admin">
            <textarea ref={promptRef} rows={4} placeholder="Neue Frage…" />
            <button onclick={() => pose(promptRef.value)}>Stellen</button>

            <Show when={allIds().length > 0}>
                <div class="question-list">
                    <For each={allIds()}>{id =>
                        <button
                            classList={{ selected: qid() === id, active: props.state.active === id }}
                            onclick={() => { setSelectedId(id); setSel([]) }}
                        >
                            {props.state.questions[id].prompt.split("\n")[0].slice(0, 40) || "(leer)"}
                        </button>
                    }</For>
                </div>
            </Show>

            {/* detail block — everything below is about the selected question */}
            <Show when={q()}>
                <hr />
                <p><b>{q()!.prompt}</b></p>
                <p>{submitted().length} Antworten {isShown() ? "" : "(ausgeblendet)"}</p>
                <button onclick={() => props.send(activateQ(isShown() ? null : qid()!))}>
                    {isShown() ? "Ausblenden" : "Wieder zeigen"}
                </button>

                <div class="answer-list">
                    <For each={submittedKeys()}>{k =>
                        <label class="answer-row">
                            <input type="checkbox" checked={sel().includes(k)} onChange={() => toggle(k)} />
                            <b>{k}</b>: {q()!.answers[k].text}
                        </label>
                    }</For>
                </div>

                <Show when={sel().length > 0}>
                    <button onclick={loadComparison}>
                        {sel().length} in neue Frage übernehmen
                    </button>
                </Show>
            </Show>
        </div>
    );
}