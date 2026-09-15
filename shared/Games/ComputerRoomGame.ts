import {
    GameProd,
    GameFamily,
    type Msgs,
    type Family,
    type FamilyMessage,
    type States,
} from "../GameClasses/Game"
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
import { ImportantWordsGame, type ImportantWordMSG, type ImportantWordState } from "./ImportantWordsGame"


export const cpuText =
    "Die Central Processing Unit (CPU), die zentrale [Recheneinheit], ist das Herzstück eines jeden Computers. " +
    "Sie bearbeitet einzelne [Befehle] in einer sehr hohen [Geschwindigkeit]. " +
    "Befehle können den [Speicher verändern], [Signale] an Bauteile versenden, [Rechenoperationen] ausführen " +
    "und ganz wichtig: [Entscheidungen] treffen (sog. [Fallunterscheidungen]). " +
    "Damit kann der Rechner von selbst entscheiden, was als nächstes gemacht wird " +
    "(sofern die Entscheidung [einprogrammiert] wurde)."

export const ramText =
    "Der Random Access Memory (RAM), der [Arbeitsspeicher], ist ein besonders [schneller], kleinerer Speicher, " +
    "auf den die CPU [direkt] zugreifen kann. " +
    "Er beinhaltet alles, was wir schnell als nächstes benötigen, wie die [nächsten Befehle] oder Teile von [offenen Dateien]. " +
    "Der Speicher ist sehr [flüchtig]: sobald der [Strom] weg ist, ist im Arbeitsspeicher alles [gelöscht]. " +
    "Wo haben wir dann hoffentlich unsere Daten schon abgelegt?"

export const gpuText =
    "Die Graphics Processing Unit (GPU), der [Grafikprozessor], ist auf eine Sache spezialisiert: " +
    "sehr viele [gleichartige] Rechnungen [gleichzeitig] auszuführen. " +
    "Genau das braucht man für ein Bild auf dem Monitor, denn für jeden einzelnen [Bildpunkt] muss die Farbe berechnet werden. " +
    "Bei Full HD sind das über zwei Millionen Punkte, und das 60-mal pro Sekunde. " +
    "Die CPU erledigt wenige Aufgaben [nacheinander] sehr schnell, die GPU sehr viele Aufgaben [parallel]. " +
    "Deshalb setzt man GPUs heute auch für [Simulationen] und [Künstliche Intelligenz] ein."

export const storageText =
    "Die Festplatte ist der [dauerhafte] Speicher des Computers. " +
    "Meistens ist dies entweder eine [HDD] (Hard Disk Drive) mit rotierenden [Magnetscheiben] und einem beweglichen Schreib-Lese-Kopf " +
    "oder eine [SSD] (Solid State Drive), ähnlich einem USB Stick, ganz ohne [bewegliche Teile]. " +
    "Hier liegen das Betriebssystem, deine Programme und deine Dateien, und zwar auch dann noch, wenn der [Strom] weg ist. " +
    "Dafür ist der Zugriff deutlich [langsamer] als beim Arbeitsspeicher: eine SSD ist um ein Vielfaches schneller als eine HDD, " +
    "aber beide sind gegenüber dem RAM immer noch langsam. " +
    "Deshalb wird alles, was gerade bearbeitet wird, zuerst in den [Arbeitsspeicher geladen]."

export const networkText =
    "Die Netzwerkkarte [verbindet] den Computer mit [anderen Rechnern], per [Kabel] (Ethernet) oder per [Funk] (WLAN). " +
    "Sie [übersetzt] die Daten aus dem Rechner in Signale auf der Leitung und die ankommenden Signale wieder zurück in Daten. " +
    "Größere Datenmengen zerlegt sie dafür in viele kleine [Pakete], die einzeln auf die Reise gehen " +
    "und beim Empfänger wieder [zusammengesetzt] werden. " +
    "Damit ein Paket auch beim richtigen Gerät ankommt, hat jede Netzwerkkarte eine eigene, " +
    "weltweit [eindeutige Adresse]: die [MAC-Adresse]."

export const soundText =
    "Die Soundkarte ist die Übersetzerin zwischen der [digitalen] Welt im Rechner und der [analogen] Welt deiner Ohren. " +
    "Im Computer ist Klang nichts weiter als eine lange [Folge von Zahlen]; " +
    "ein [Digital-Analog-Wandler] macht daraus eine [Spannung], die den Lautsprecher in [Schwingung] versetzt. " +
    "Beim Mikrofon läuft es genau andersherum: Der [Analog-Digital-Wandler] misst die Schwingung der Luft " +
    "viele tausend Male pro Sekunde und legt jeden [Messwert] als Zahl im Speicher ab. " +
    "Was passiert wohl, wenn man zu selten misst?"

export const biosText =
    "Das [BIOS] (Basic Input/Output System) liegt in einem [ROM] (Read-Only Memory), " +
    "einem Speicher, der seinen Inhalt auch [ohne Strom] behält und im Betrieb nur im Ausnahmefall verändert wird. " +
    "Beim [Einschalten] steht die CPU nämlich vor einem Henne-Ei-Problem: " +
    "Sie kann nur Befehle ausführen, die im Speicher stehen – aber der Arbeitsspeicher ist gerade [leer]. " +
    "Das BIOS enthält deshalb die [allerersten Befehle]: Es prüft die angeschlossenen [Bauteile] " +
    "und lädt anschließend das [Betriebssystem] von der Festplatte in den Arbeitsspeicher. " +
    "Dieser Vorgang heißt [Booten]."


type Text = { msg: ImportantWordMSG; state: ImportantWordState }
type TextsSig = {
    cpu: Text; ram: Text; gpu: Text; storage: Text; network: Text; sound: Text; bios: Text
}
export type TextsCtx = { texts: Family<States<TextsSig>> }

const texts = GameProd<TextsSig>(
    {
        cpu: ImportantWordsGame(cpuText),
        ram: ImportantWordsGame(ramText),
        gpu: ImportantWordsGame(gpuText),
        storage: ImportantWordsGame(storageText),
        network: ImportantWordsGame(networkText),
        sound: ImportantWordsGame(soundText),
        bios: ImportantWordsGame(biosText),
    },
    {},
)


type Gametype = {
    player: {
        msg: FamilyMessage<MovingPlayerMsg>
        state: MovingPlayersCtx
        own: Family<MovingPlayer>
    }
    quiz: { msg: QuestionsMsg; state: QuestionsCtx; own: QuestionsState }
    texts: {
        msg: FamilyMessage<Msgs<TextsSig>>
        state: TextsCtx
        own: Family<States<TextsSig>>
    }
}

export const ComputerRoomGame = (layers: Family<XmlElement>) => {
    const environment = polygonEnvironment(parsePolygons(layers["Walls"]))

    return GameProd<Gametype>(
        {
            player: GameFamily(
                MovingPlayerGame(32, undefined, { x: 200, y: 50 }),
                (ctx: MovingPlayersCtx) => ctx.players,
                movingPlayerContext,
            ),
            quiz: Questions,
            texts: GameFamily(
                texts,
                (ctx: TextsCtx) => ctx.texts,
                (ctx, key) => ctx.texts[key],
            ),
        },
        {
            player: (state) => ({ players: state.player, environment }),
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
// textMsg and the quiz, and nothing else.
// ---------------------------------------------------------------------------

export type ComputerRoomGameMsg = Msgs<Gametype>

export const playerJoined = (key: string): ComputerRoomGameMsg =>
    ({ type: "player", content: { kind: "join", key } })

export const playerLeft = (key: string): ComputerRoomGameMsg =>
    ({ type: "player", content: { kind: "leave", key } })

export const playerInput = (key: string, content: MovingPlayerMsg): ComputerRoomGameMsg =>
    ({ type: "player", content: { kind: "msg", key, content } })

export type TextId = keyof TextsSig

export const textMsg = (key: string, id: TextId, content: ImportantWordMSG): ComputerRoomGameMsg =>
    ({ type: "texts", content: { kind: "msg", key, content: { type: id, content } } })

export const quizMsg = (content: QuestionsMsg): ComputerRoomGameMsg =>
    ({ type: "quiz", content })
