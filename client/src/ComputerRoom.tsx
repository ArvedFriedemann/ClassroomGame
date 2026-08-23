import { For, Show, Switch, Match, createSignal, onMount, onCleanup, type JSX } from "solid-js"
import './ComputerRoom.css'

import { createSyncedStore } from './SyncedStore.ts'
import { sub, type Vec2 } from "../../shared/Util/Vec2"
import { hueOf, RenderPositioned } from "./GameRenders/PlayerRenderer.tsx"
import { usePlayerControls } from "./GameControls/PlayerControls.ts"
import { useCamera } from "./GameControls/Camera.ts"
import { useInteractionEvent } from "./GameControls/InteractionEvent.ts"
import { loadLevel } from "../../shared/Util/Level.ts"
import { asset, parseSVG } from "./ParseSVG.ts"
import { moves, pointsLeft } from "../../shared/Games/MovingPlayers.ts"
import { type Role } from "../../shared/GameClasses/Roles.ts"

import levelRaw from "../../shared/Assets/Computerlevel.svg?raw"
import Figure from "../../shared/Assets/Figure.svg?raw"

import {
    ComputerGame, computerLayout,
    playerInput, pickUp, drop, insert, take, setPower,
    gotoLevel, restartLevel, quizMsg,
} from "../../shared/Games/ComputerGame.ts"
import { Dropdown } from "./tools/Dropdown.tsx"
import { QuestionAdmin } from "./GameRenders/QuestionAdmin.tsx"
import { QuestionOverlay } from "./GameRenders/QuestionOverlay.tsx"
import { machines, levels } from "../../shared/Levels/ComputerRoom.ts"
import { allSlots, slotSpec } from "../../shared/Games/Machines.ts"
import { describe } from "../../shared/Games/Data.ts"
import { RoomView, type InteractTarget } from "./GameRenders/RoomView.tsx"
import { ItemSprite, itemLine } from "./GameRenders/ItemSprite.tsx"

/**
 * The Computerraum. The level is drawn once per group; which copy you are in is
 * simply where you stand, so there is no "current room" to keep in sync — it is
 * read back out of your own position.
 *
 * Students see and can reach only their own copy. Teachers see the whole grid
 * and can walk between them (switch on ghost mode to cross the gaps).
 */

/** Prints what the client actually received. Flip on when something is missing. */
const DEBUG = false

function ComputerRoom(props: { userName: () => string, role: () => Role | null }): JSX.Element {
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const wsUrl = `${wsProtocol}//${window.location.hostname}:8080`

    const level = loadLevel(levelRaw, parseSVG)
    const figure = loadLevel(Figure, parseSVG)

    const game = ComputerGame({ layers: level.layers, viewport: level.viewport })
    const { state, send, connected } = createSyncedStore(wsUrl, game)

    const me = () => props.userName()
    const isTeacher = () => props.role() === "teacher"

    const layout = () => computerLayout(state.rooms?.order ?? ["plenum"], level.viewport)
    const myPos = () => state.player[me()]?.pos
    const myRoom = () => layout().roomAt(myPos() ?? { x: 0, y: 0 })
    const worldOf = (room: string) => state.rooms?.rooms[room]?.world
    const held = () => worldOf(myRoom())?.hands[me()] ?? null

    // Students only ever render their own copy; teachers get the whole grid.
    // Falling back to the room the camera is on matters: an empty `order` would
    // otherwise mean a teacher renders nothing at all and stares at a blank stage.
    const visibleRooms = () => {
        const order = state.rooms?.order ?? []
        return isTeacher() && order.length > 0 ? order : [myRoom()]
    }
    const visiblePlayers = () => {
        const l = layout(), rooms = visibleRooms()
        const out: { [name: string]: { pos: Vec2 } } = {}
        for (const p in state.player) {
            if (rooms.includes(l.roomAt(state.player[p].pos))) out[p] = state.player[p]
        }
        return out
    }

    // --- input ---------------------------------------------------------------

    usePlayerControls({
        player: me,
        send: content => send(playerInput(me(), content)),
        homeKey: null,          // "back home" means "back to *my* copy" — below
    })

    onMount(() => {
        const onKey = (e: KeyboardEvent) => {
            const t = e.target as HTMLElement | null
            if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return
            if (e.key.toLowerCase() !== "r") return
            send(playerInput(me(), { type: "teleport", position: layout().spawnOf(myRoom()) }))
        }
        window.addEventListener("keydown", onKey)
        onCleanup(() => window.removeEventListener("keydown", onKey))
    })

    let worldLayer!: SVGGElement
    const addInteraction = useInteractionEvent(me, myPos, () => worldLayer)

    // --- what pressing space does -------------------------------------------

    const [standing, setStanding] = createSignal<{ room: string, target: InteractTarget } | null>(null)
    const [info, setInfo] = createSignal<string | null>(null)

    const act = (room: string, target: InteractTarget) => {
        const w = worldOf(room)
        if (!w) return
        const mine = w.hands[me()] ?? null

        switch (target.kind) {
            case "item":
                if (!mine) send(pickUp(room, me(), target.item))
                return
            case "floor": {
                const p = myPos()
                if (mine && p) send(drop(room, me(), sub(p, layout().originOf(room))))
                return
            }
            case "slot":
                send(mine
                    ? insert(room, me(), target.machine, target.slot)
                    : take(room, me(), target.machine, target.slot))
                return
            case "body": {
                const spec = machines[target.machine]
                if (spec.isSwitch) send(setPower(room, !w.power))
                else setInfo(target.machine)
                return
            }
        }
    }

    /** Interaction plus "what am I standing on", for the status line. */
    const bind = (room: string) => (el: Element, target: InteractTarget) => {
        // The floor is a drop target but not a thing: no glow, no fanfare.
        const highlight = target.kind === "floor" ? "floor-target" : "highlight"
        const dispose = addInteraction(el, () => act(room, target), highlight)
        const onEnter = () => setStanding({ room, target })
        const onLeave = () => setStanding(s => (s && s.target === target ? null : s))
        el.addEventListener("interactEnter", onEnter)
        el.addEventListener("interactLeave", onLeave)
        onCleanup(() => {
            dispose()
            el.removeEventListener("interactEnter", onEnter)
            el.removeEventListener("interactLeave", onLeave)
        })
    }

    /** The line at the bottom: what is under my feet and what space would do. */
    const standingLine = (): string => {
        const s = standing()
        if (!s) return held() ? "Leertaste: hier ablegen." : ""
        const w = worldOf(s.room)
        const t = s.target
        switch (t.kind) {
            case "item":
                return w?.floor[t.item]
                    ? `${describe(w.floor[t.item].data)} — Leertaste: ${held() ? "erst Hände frei machen" : "aufheben"}`
                    : ""
            case "slot": {
                const spec = machines[t.machine]
                const sl = slotSpec(spec, t.slot)
                const d = w?.machines[t.machine]?.slots[t.slot] ?? null
                return `${spec.label} — ${sl?.label ?? t.slot}: ${d ? describe(d) : "leer"}`
                    + ` — Leertaste: ${held() ? "hineinstecken" : d ? "herausnehmen" : "—"}`
            }
            case "body": {
                const spec = machines[t.machine]
                return spec.isSwitch
                    ? `${spec.label} — Leertaste: ${w?.power ? "ausschalten" : "einschalten"}`
                    : `${spec.label} — Leertaste: Infotext`
            }
            case "floor":
                return held() ? "Leertaste: hier ablegen." : ""
        }
    }

    // --- camera --------------------------------------------------------------

    const [zoom, setZoom] = createSignal<number>(220)
    const camView = () => {
        const l = layout()
        const r = isTeacher() ? l.bounds() : l.rectOf(myRoom())
        return { vx: r.x, vy: r.y, vw: r.w, vh: r.h }
    }
    const { camera, stage } = useCamera(zoom, () => myPos() ?? { x: 0, y: 0 }, camView)

    const currentLevel = () => levels[state.rooms?.rooms[myRoom()]?.levels.current ?? 0]
    const solved = () => state.rooms?.rooms[myRoom()]?.levels.solved === true

    return (
        <Show when={connected() === undefined} fallback={
            <Switch>
                <Match when={connected() === "banned"}>
                    Du wurdest verbannt. Kannst du aufschreiben, warum?
                    <input />
                </Match>
                <Match when={connected() === "logged in elsewhere"}>
                    Du wurdest irgendwo anders eingelogged.
                </Match>
                <Match when={true}>{connected()}</Match>
            </Switch>
        }>
            <div class="cr-wrap">
                <div class="stage" ref={stage}>
                    <svg preserveAspectRatio="xMidYMid meet" viewBox={camera()}>
                        <g ref={worldLayer}>
                            <For each={visibleRooms()}>{room =>
                                <RoomView
                                    room={room}
                                    origin={layout().originOf(room)}
                                    viewport={level.viewport}
                                    layers={level.layers}
                                    specs={machines}
                                    world={() => worldOf(room)}
                                    bind={bind(room)}
                                />
                            }</For>

                            {/* players live in global coordinates, above every room */}
                            <RenderPositioned
                                objects={visiblePlayers}
                                sort={(a, b) => visiblePlayers()[a].pos.y - visiblePlayers()[b].pos.y}
                            >
                                {(_member, name) => {
                                    const carried = () => worldOf(layout().roomAt(_member().pos))?.hands[name] ?? null
                                    return (
                                        <>
                                            <g classList={{ flip: pointsLeft(state.player[name]) }}>
                                                <g classList={{ bob: moves(state.player[name]) }}
                                                    pointer-events="none"
                                                    style={{ "--player-color": `hsl(${hueOf(name)} 70% 55%)` }}>
                                                    {asset(figure.layers["figure"])()}
                                                </g>
                                            </g>
                                            <Show when={carried()}>
                                                <g transform="translate(11 -13)" pointer-events="none">
                                                    <ItemSprite data={carried()!} size={12} />
                                                </g>
                                            </Show>
                                            <text
                                                y={16} text-anchor="middle" font-size="9"
                                                fill="#c8cede" stroke="#000" stroke-width={1.6}
                                                paint-order="stroke" pointer-events="none"
                                            >
                                                {name}
                                            </text>
                                        </>
                                    )
                                }}
                            </RenderPositioned>
                        </g>
                    </svg>
                </div>

                {/* Everything below floats over the stage — nothing pushes it down. */}
                <div class="cr-hud cr-hud-top">
                    <span class="cr-level">{currentLevel()?.title}</span>
                    <span class="cr-briefing">{currentLevel()?.briefing}</span>
                    <Show when={solved()}><span class="cr-solved">✓ geschafft</span></Show>
                </div>

                {/* Teacher tools. Absolutely positioned, so opening one cannot
                    resize the stage underneath. */}
                <Show when={isTeacher()}>
                    <div class="cr-teacher">
                        <Dropdown label={"Bewegung"}>
                            <button onClick={() => send(playerInput(me(), { type: "toggleGhost" }))}>
                                Ghost <Show when={state.player[me()]?.ghost} fallback={"✗"}>✓</Show>
                            </button>
                        </Dropdown>
                        <Dropdown label={"Aufgabe"}>
                            <For each={levels}>{(l, i) =>
                                <button onClick={() => send(gotoLevel(myRoom(), i()))}>
                                    {l.title}
                                </button>
                            }</For>
                            <button onClick={() => send(restartLevel(myRoom()))}>Neu starten</button>
                        </Dropdown>
                        <Show when={state.quiz}>
                            <Dropdown label={"Fragen"}>
                                <QuestionAdmin state={state.quiz} send={m => send(quizMsg(m))} />
                            </Dropdown>
                        </Show>
                    </div>
                </Show>

                <Show when={state.quiz}>
                    <div class="cr-question">
                        <QuestionOverlay state={state.quiz} me={me} send={m => send(quizMsg(m))} />
                    </div>
                </Show>

                <Show when={DEBUG}>
                    <div class="cr-debug">
                        <div>ich: {me()} · Rolle: {String(props.role())}</div>
                        <div>meine Position: {JSON.stringify(myPos())}</div>
                        <div>rooms.order: {JSON.stringify(state.rooms?.order)}</div>
                        <div>rooms vorhanden: {JSON.stringify(Object.keys(state.rooms?.rooms ?? {}))}</div>
                        <div>gerendert: {JSON.stringify(visibleRooms())}</div>
                        <div>mein Raum: {myRoom()}</div>
                        <div>Spieler: {JSON.stringify(Object.keys(state.player ?? {}))}</div>
                        <div>Strom: {JSON.stringify(worldOf(myRoom())?.power)}</div>
                        <div>Boden-Items: {JSON.stringify(Object.keys(worldOf(myRoom())?.floor ?? {}))}</div>
                        <div>Kamera: {camera()}</div>
                    </div>
                </Show>

                <div class="cr-hud cr-hud-bottom">
                    <span class="cr-hands">
                        <Show when={held()} fallback="Hände frei">
                            Du trägst: {itemLine(held()!)}
                        </Show>
                    </span>
                    <span class="cr-standing">{standingLine()}</span>
                    <span class="cr-keys">
                        WASD/Pfeile: laufen · Leertaste: benutzen · R: zurück zum Start
                        <button onClick={() => setZoom(z => Math.max(80, z - 40))}>+</button>
                        <button onClick={() => setZoom(z => Math.min(900, z + 40))}>−</button>
                    </span>
                </div>

                <Show when={info()}>
                    <div class="cr-overlay" onClick={() => setInfo(null)}>
                        <div class="cr-panel" onClick={e => e.stopPropagation()}>
                            <h3>{machines[info()!].label}</h3>
                            <p>{machines[info()!].info}</p>
                            <Show when={allSlots(machines[info()!]).length > 0}>
                                <ul>
                                    <For each={allSlots(machines[info()!])}>{s =>
                                        <li>
                                            <b>{s.label}</b>: {s.accepts.join(", ")}
                                        </li>
                                    }</For>
                                </ul>
                            </Show>
                            <button onClick={() => setInfo(null)}>Verstanden</button>
                        </div>
                    </div>
                </Show>
            </div>
        </Show>
    )
}

export default ComputerRoom