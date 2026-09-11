import { For, type JSX } from "solid-js";
import { numberOfImportantWords, numberOfMarkedWords, parseWords, type ImportantWordMSG, type ImportantWordState } from "../../../shared/Games/ImportantWordsGame";
import "./ImportantWords.css";

/**
 * Renders `text` as individually clickable words. The word list comes from
 * `parseWords` on the same text the server used, so the indices match without
 * anything about the words travelling over the socket.
 */
export function ImportantWords(props: {
    text: string,
    state: ImportantWordState,
    send: (m: ImportantWordMSG) => void,
}): JSX.Element {
    return (
        <>
        <p class="important-words">
            <For each={parseWords(props.text)}>{(word, idx) => (
                <>
                    <button
                        class="word"
                        classList={{ toggled: props.state[idx()]?.toggled ?? false }}
                        onclick={() => props.send({ type: "toggle", idx: idx() })}
                    >
                        {word.text}
                    </button>{" "}
                </>
            )}</For>
        </p>
        <h2>Anzahl wichtiger Worte: {numberOfImportantWords(props.state)}</h2>
        <h2>Anzahl markierter Worte: {numberOfMarkedWords(props.state)}</h2>
        </>
    );
}