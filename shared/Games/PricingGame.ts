import {
    GameProd,
    GameFamily,
    type Msgs,
    type Family,
    type FamilyMessage,
    type States,
} from "../GameClasses/Game"
import { ControlGame, set, type ControlCtx, type ControlMsg } from "../GameClasses/Control"
import {
    MovingPlayerGame,
    movingPlayerContext,
    type MovingPlayer,
    type MovingPlayerMsg,
    type MovingPlayersCtx,
} from "./MovingPlayers"
import { polygonEnvironment } from "../Util/Polygons"
import { parsePolygons } from "../Util/SVGPolygons"
import type { XmlElement } from "../Util/XmlElements"
import { Questions, type QuestionsCtx, type QuestionsMsg, type QuestionsState } from "./Questions"
import {
    ShopperGame,
    type Market,
    type Shopper,
    type ShopperMsg,
} from "./Shopping"
import { ImportantWordsGame, type ImportantWordMSG, type ImportantWordState } from "./ImportantWordsGame"


export const phoneText =
    "Unsere Geräte [verraten] ständig etwas über uns. " +
    "Ein Handy [verbindet] sich zum Beispiel mit Mobilfunkmasten. " +
    "Wenn man weiß, mit welchem Sendemast sich ein Handy verbindet, " +
    "kann man ungefähr herausfinden, wo es sich [befindet]. " +
    "Auch [WLAN], [Bluetooth] und [andere Verbindungen] können Informationen über unser Gerät preisgeben. " +
    "Je nachdem, wie ein Gerät eingestellt ist, können dabei sogar der [Name] des [Geräts] oder andere [persönliche Informationen] sichtbar werden."

export const idText =
    "Viele Informationen geben wir [freiwillig] weiter: zum Beispiel unseren Namen, " +
    "unsere Adresse, Telefonnummer oder unser Geburtsdatum. " +
    "Das machen wir etwa, wenn wir etwas bestellen, ein Konto erstellen oder unser Alter bestätigen. " +
    "Wir müssen uns aber darauf [verlassen], dass diese Daten [sicher aufbewahrt] werden. " +
    "Wird eine Firma [gehackt], können Daten [gestohlen] und im Internet veröffentlicht werden. " +
    "Manchmal geben Firmen Daten auch an andere Unternehmen [weiter]. " +
    "Das kann sogar passieren, weil wir beim Erstellen eines Kontos etwas [übersehen] und einer solchen Nutzung [zustimmen]."

export const friendsText =
    "Nicht nur wir selbst verraten Informationen über uns. " +
    "Auch unsere [Freunde] und andere Menschen können Informationen über uns [weitergeben]. " +
    "Ein Foto, ein markierter Ort oder ein Beitrag kann zum Beispiel zeigen, " +
    "mit [wem] wir [befreundet] sind, [wo] wir [waren] oder was wir [gerade machen]. " +
    "Wenn man weiß, mit wem jemand befreundet ist, kann man daraus manchmal sogar etwas über diese Person [ableiten]. " +
    "Zum Beispiel teilen Freunde oft gemeinsame [Interessen]. " +
    "Unsere Daten können also auch durchsickern, obwohl wir [selbst] gar nichts gepostet haben."

export const shopText =
    "Unser [Kaufverhalten] verrät erstaunlich viel über uns. " +
    "Was kaufen wir? Was schauen wir uns an? Was [legen] wir in den [Warenkorb] und kaufen es dann doch [nicht?] " +
    "Auch wie viel wir normalerweise [ausgeben] und welche Produkte wir miteinander [vergleichen], kann [gespeichert] werden. " +
    "Aus diesen Informationen können Firmen [vermuten], was uns interessiert oder wie viel wir bereit sind zu bezahlen. " +
    "Diese Daten werden dann zum Beispiel genutzt, um Werbung und Angebote und [Preise] gezielt an uns [anzupassen]."

export const internetText =
    "Im Internet hinterlassen wir ständig [Spuren]. " +
    "Webseiten können zum Beispiel erkennen, welches Gerät sie besucht, welche Seite wir vorher geöffnet haben " +
    "und welche Seiten wir [anklicken]. Auch unsere [IP-Adresse] kann dabei sichtbar werden. " +
    "[Cookies] und andere [Tracking-Techniken] können dabei helfen, unsere Aktivitäten [wiederzuerkennen]. " +
    "Selbst wenn wir [nichts schreiben] oder [posten], kann also eine Menge darüber gesammelt werden, was wir im Internet tun."


type Text = { msg: ImportantWordMSG; state: ImportantWordState }
type TextsSig = {
    phone: Text; id: Text; friends: Text; shop: Text; internet: Text
}
export type TextsCtx = { texts: Family<States<TextsSig>> }

const texts = GameProd<TextsSig>(
    {
        phone: ImportantWordsGame(phoneText),
        id: ImportantWordsGame(idText),
        friends: ImportantWordsGame(friendsText),
        shop: ImportantWordsGame(shopText),
        internet: ImportantWordsGame(internetText),
    },
    {},
)


export type Board = {
    phase: "lobby" | "shopping" | "reveal"
    /** The "Door" layer blocks while this is false. */
    door: boolean
}

const board: Board = { phase: "lobby", door: false }

export type ShoppersCtx = { shoppers: Family<Shopper>; control: Board }

type Gametype = {
    control: { msg: ControlMsg<Board>; state: ControlCtx<Board>; own: Board }
    player: {
        msg: FamilyMessage<MovingPlayerMsg>
        state: MovingPlayersCtx
        own: Family<MovingPlayer>
    }
    shopper: { msg: FamilyMessage<ShopperMsg>; state: ShoppersCtx; own: Family<Shopper> }
    quiz: { msg: QuestionsMsg; state: QuestionsCtx; own: QuestionsState }
    texts: {
        msg: FamilyMessage<Msgs<TextsSig>>
        state: TextsCtx
        own: Family<States<TextsSig>>
    }
}


export const PricingGame = (layers: Family<XmlElement>) => {
    // The door is an obstacle cut out of the walkable floor, not more floor —
    // and one solver handles both, so a slide along a wall can't tunnel in.
    const floor = parsePolygons(layers["Walls"])
    const doorOpen = polygonEnvironment(floor)
    const doorShut = polygonEnvironment(floor, parsePolygons(layers["Door"]))

    const shopper = ShopperGame(shoppingMall)

    return GameProd<Gametype>(
        {
            control: ControlGame(board),
            player: GameFamily(
                MovingPlayerGame(32, undefined, { x: 90, y: 90 }),
                (ctx: MovingPlayersCtx) => ctx.players,
                movingPlayerContext,
            ),
            shopper: GameFamily(
                shopper,
                (ctx: ShoppersCtx) => ctx.shoppers,
                (ctx, key) => ({
                    self: ctx.shoppers[key],
                    active: () => ctx.control.phase === "shopping",
                }),
            ),
            quiz: Questions,
            texts: GameFamily(
                texts,
                (ctx: TextsCtx) => ctx.texts,
                (ctx, key) => ctx.texts[key],
            ),
        },
        {
            control: (state) => ({ self: state.control }),
            player: (state) => ({
                players: state.player,
                environment: {
                    canMove: (from, to) =>
                        (state.control.door ? doorOpen : doorShut).canMove(from, to),
                },
            }),
            shopper: (state) => ({
                // Every player is a shopper — no separate join message needed.
                // Their wallet survives a disconnect, since nothing removes it.
                get shoppers() {
                    for (const k in state.player)
                        if (!(k in state.shopper)) state.shopper[k] = shopper.initial()
                    return state.shopper
                },
                control: state.control,
            }),
            quiz: (state) => ({ self: state.quiz }),
            texts: (state) => ({
                get texts() {
                    for (const k in state.player)
                        if (!(k in state.texts)) state.texts[k] = texts.initial()
                    return state.texts
                },
            }),
        },
    )
}

// ---------------------------------------------------------------------------
// Messages. join/leave stay server-side; the client reaches playerInput,
// shopperInput and the quiz, and nothing else.
// ---------------------------------------------------------------------------

export type PricingGameMsg = Msgs<Gametype>

export const playerJoined = (key: string): PricingGameMsg =>
    ({ type: "player", content: { kind: "join", key } })

export const playerLeft = (key: string): PricingGameMsg =>
    ({ type: "player", content: { kind: "leave", key } })

export const playerInput = (key: string, content: MovingPlayerMsg): PricingGameMsg =>
    ({ type: "player", content: { kind: "msg", key, content } })

export const shopperInput = (key: string, content: ShopperMsg): PricingGameMsg =>
    ({ type: "shopper", content: { kind: "msg", key, content } })

/** Clears one shopper's wallet, purchases and file back to the start. */
export const resetShopper = (key: string): PricingGameMsg =>
    ({ type: "shopper", content: { kind: "msg", key, content: { type: "reset" } } })

export type TextId = keyof TextsSig

export const textMsg = (key: string, id: TextId, content: ImportantWordMSG): PricingGameMsg =>
    ({ type: "texts", content: { kind: "msg", key, content: { type: id, content } } })
export const control = <K extends keyof Board & string>(
    key: K,
    value: Board[K],
): PricingGameMsg => ({ type: "control", content: set<Board, K>(key, value) })

export const quizMsg = (content: QuestionsMsg): PricingGameMsg =>
    ({ type: "quiz", content })

// ---------------------------------------------------------------------------
// A catalogue to start from: four items with a list price, four shops that
// mark it up or down. Same goods everywhere, different tills.
// ---------------------------------------------------------------------------

export const shoppingMall: Market = {
    items: {
        kopfhoerer: { name: "Kopfhörer", price: 50 },
        sneaker: { name: "Sneaker", price: 55 },
        huelle: { name: "Handyhülle", price: 12 },
        ticket: { name: "Konzertticket", price: 45 },
    },
    shops: {
        ring: { name: "Markt am Ring", factor: 1 },
        city: { name: "City-Kauf", factor: 1 },
        sparhaus: { name: "Sparhaus", factor: 1 },
        ecke: { name: "Ecke 12", factor: 1 },
    },
    list: { kopfhoerer: 1, sneaker: 1, huelle: 1, ticket: 1 },
    startMoney: 220,
    markupPerAsk: 0.15,
    maxMarkup: 2,
}