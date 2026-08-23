import { createEffect, createSignal, For, Show, type JSX } from "solid-js";
import { activateQ, askQ, type QuestionsMsg, type QuestionsState } from "../../../shared/Games/Questions";
import './Questions.css';

const closeQ = (q: string, closed: boolean): QuestionsMsg =>
    ({ type: "q", key: q, content: { type: "close", closed } });

export function QuestionAdmin(props: {
    state: QuestionsState, send: (m: QuestionsMsg) => void,
}): JSX.Element {
    let promptRef!: HTMLTextAreaElement;
    const [sel, setSel] = createSignal<string[]>([]);

    const [lastId, setLastId] = createSignal<string | null>(null);

    // follow the active question, but remember it after hiding
    createEffect(() => { const a = props.state.active; if (a) setLastId(a) });

    const qid = () => lastId();
    const q = () => qid() ? props.state.questions[qid()!] : undefined;
    const isShown = () => props.state.active === qid();
    const submitted = () => Object.entries(q()?.answers ?? {}).filter(([, a]) => a.submitted);
    const toggle = (k: string) => setSel(s => s.includes(k) ? s.filter(x => x !== k) : [...s, k]);
    const newId = () => `q${Date.now().toString(36)}`;


    const pose = (prompt: string) => {
        if (prompt.trim() === "") return;
        const id = newId();
        if (qid()) props.send(closeQ(qid()!, true));
        props.send(askQ(id, prompt));
        props.send(activateQ(id));
        promptRef.value = ""; setSel([]);
    };

    // quote the selected answers straight into the next prompt
    const loadComparison = () => {
        const texts = sel().map(k => q()!.answers[k]?.text).filter(Boolean);
        promptRef.value = "Vergleicht diese Antworten:\n\n"
            + texts.map(t => `— ${t}`).join("\n\n");
        promptRef.focus();
    };

    return (
        <div class="question-admin">
            <textarea ref={promptRef} rows={4} placeholder="Neue Frage…" />
            <button onclick={() => pose(promptRef.value)}>Stellen</button>

            <Show when={q()}>
                <hr />
                <p><b>{q()!.prompt}</b></p>
                <p>{submitted().length} Antworten {q()!.closed ? "(geschlossen)" : ""}</p>
                <button onclick={() => props.send(activateQ(isShown() ? null : qid()!))}>
                    {isShown() ? "Ausblenden" : "Wieder zeigen"}
                </button>

                <For each={submitted().toSorted(([a], [b]) => a.localeCompare(b))}>{([k, a]) =>
                    <label class="answer-row">
                        <input type="checkbox" checked={sel().includes(k)} onChange={() => toggle(k)} />
                        <b>{k}</b>: {a.text}
                    </label>
                }</For>

                <Show when={sel().length > 0}>
                    <button onclick={loadComparison}>
                        {sel().length} in neue Frage übernehmen
                    </button>
                </Show>
            </Show>
        </div>
    );
}