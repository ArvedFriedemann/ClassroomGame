import type { JSX } from "solid-js"
import type { Role } from "../../../shared/GameClasses/Roles"

export type GameRenderer<Msg, State> = (props: {
    state: State,
    send: (msg: Msg) => void,
    me: () => string,
    role: () => Role | null
}) => JSX.Element