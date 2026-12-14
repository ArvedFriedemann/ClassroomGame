# ClassroomGame

A small web game engine for building **multiplayer classroom games** quickly.

It was originally written to turn lesson ideas into playable games in a few
evenings: every student logs in from their own device, moves through a shared
2D level and interacts with tasks, while the teacher controls the game live
(opening doors, switching phases, putting screens over everyone's game,
revealing answers, …).

Levels are drawn in [Inkscape](https://inkscape.org/), game logic is plain
TypeScript, and the server keeps one authoritative game state that is
synchronised to all clients over WebSockets.

**Stack:** TypeScript · Node.js (`ws`) · SolidJS · Vite

> **Note:** this is a classroom tool, not a hardened application. It has
> known security gaps and should only run in a closed, properly secured
> network. See [Security notes](#security-notes).

---

## Core idea: games are composable

Every game, from a single button to a whole level, is a value of one type:

```ts
type Game<Msg, State, Own> = {
    initial: () => Own                               // a fresh state for this game
    create:  (state: State) => GameState<Msg, State> // runs the game on a given state
    slow?:   Slow                                    // which parts of the state change rarely
    permit?: (msg: Msg, sender: Sender) => boolean   // who may send which message
}

type GameState<Msg, State> = {
    update(time: number): void  // called every tick (physics, timers, …)
    receive(msg: Msg): void     // called for every incoming message
    getState(): State
}
```

A game only knows its **own** part of the state plus a **context** it reads
from (e.g. a moving player sees its own position *and* the walls of the
level). Small games are combined into bigger ones by two combinators in
[`shared/GameClasses/Game.ts`](shared/GameClasses/Game.ts):

- **`GameProd`** (product): runs several different games side by side, e.g.
  *players + quiz + teacher controls + button*. Messages are routed by key,
  and a *wiring* function says which context each subgame gets from the
  combined state.
- **`GameFamily`**: runs one game once per key, e.g. one moving player per
  logged-in student. It handles joining and leaving, and by default a student
  may only send messages to their own instance.

Because the combinators also combine `slow` and `permit`, two things work
automatically for every composed game:

- **Permissions compose.** Each small game declares who may send what (e.g.
  only the teacher may teleport a player). The server checks every incoming
  message against the composed `permit` before it reaches the game.
- **Network traffic composes.** Parts of the state marked as `slow` are sent
  once per second and only when they change; everything else is sent every
  tick (50 ms).

A whole level is therefore mostly a description of *which* games are combined
and *how* they see each other. Shortened from
[`shared/Games/DoveGame.ts`](shared/Games/DoveGame.ts):

```ts
GameProd<Gametype>(
    {
        control: ControlGame(board),               // teacher's switches
        player:  GameFamily(MovingPlayerGame(32),  // one player per student
                            ctx => ctx.players, movingPlayerContext),
        quiz:    Questions,
        button:  GameFamily(button, ctx => ctx.pressers, /* … */),
    },
    {
        // the players' walls depend on whether the teacher opened the door
        player: state => ({
            players: state.player,
            environment: state.control.door ? doorOpen : doorShut,
        }),
        /* … */
    },
)
```

The same game definitions in `shared/` are used by both the server and the
client.

---

## Levels from Inkscape

A level is an SVG drawn in Inkscape. Each **Inkscape layer** becomes a named
part of the level (`shared/Util/Level.ts`). For example, the polygons on the
`Walls` layer become the walkable area, and the `Door` layer becomes an
obstacle that the teacher can open and close. Movement and collision come from
composable *environments* (`shared/GameClasses/Environments.ts`), which can be
switched on and off or stacked.

---

## Included games

| Game | Used for |
|---|---|
| `DoveGame` | Students press a button and receive points on a regular or random schedule (two groups), plus a quiz. |
| `ComputerRoomGame` | Exploring a computer room and reading info texts on hardware (CPU, RAM, GPU, …). |
| `PricingGame` / `Shopping` | Shops whose prices depend on how much they "know" about the student (personalised pricing, data privacy). |
| `Questions` | Teacher-run quiz: open a question, collect answers, reveal answers. |
| `ImportantWordsGame` | Students mark the important words in a text. |
| `GameOfLife` | Conway's Game of Life on a shared 2D array state. |
| `TestGame` | Minimal level for development and load testing. |

---

## Running it

```bash
npm install
```

| Command | What it does |
|---|---|
| `npm run dev` | Builds the client, then starts the server with live reload (development) |
| `npm run build` | Builds the client into `client/dist` |
| `npm start` | Starts the server without live reload (run `npm run build` first) |
| `npm run typecheck` | Type-checks client and server without building |

The server runs on port `8080` (or `PORT`) and serves the built client from
`client/dist`.

- **Students:** put a class list (one name per line) in
  `server/PersistentState/<class>/classlist`. Students set their own password
  on first login.
- **Teacher:** the `admin` account gets the teacher role and sees the admin
  overlay. On first start, the server creates an `admin` account with the
  teacher role and prints a random password to the console. Set `ADMIN_PW` to
  choose the password yourself.
- **Persistence:** the game state is saved to
  `server/PersistentState/<class>/game.json` and survives restarts.
- **Choosing the game:** currently done by choosing the matching import in
  `server/src/index.ts` and the matching component in `client/src/App.tsx`.

Tools:

```bash
npm run seedbots -- 30                                  # add 30 bot accounts
HTTP=http://<server-ip>:8080 npm run loadtest -- 30     # simulate 30 players
```

### Moving to another machine

To package the project for building on another computer:

```bash
git archive --format=zip -o ClassroomGame.zip HEAD
```

On the target machine, unzip it and run `npm install` and `npm run build`.

**Important:** the archive contains only committed files. It does **not**
include game states, user accounts or class lists, because
`server/PersistentState/` is ignored by Git. Copy that folder separately if
you need them, and commit any local changes first.

---

## Security notes

ClassroomGame is **not** meant to be a secure application. Its security
measures are deliberately minimal: they keep a lesson running smoothly and
stop students from accidentally (or casually) interfering with each other, but
they are not designed to withstand a determined attacker.

**Only run it in a closed, properly secured network**, ideally a local
classroom network without internet access, and only for the duration of a
lesson.

### Known gaps

- **First login:** until a student sets a password, anyone can log in as
  that student. This is deliberate to avoid technical hurdles for classes 
  with little technical experience. Misuse by students is left to 
  classroom management.
- **No HTTPS:** the server speaks plain HTTP, so passwords and session
  cookies are sent unencrypted.
- **Public roster:** the list of student names is shown on the login screen
  to anyone who can reach the server.
- **Shared state:** every client receives the full game state, including
  other students' data (e.g. quiz answers before they are revealed).
  What is sent is determined by the composition (`slow` only decides *how
  often* parts of the state are sent), but there are no composable rules
  yet that decide *who* may see which part of the state. The state cannot
  be accessed by the students through the game, but an experienced student
  could access the data by opening the browser's developer tools (F12) and
  reading the WebSocket messages in the *Network* tab, where the full state
  arrives as plain JSON. A per-recipient visibility rule, composed like
  `permit`, would close this gap and will soon be implemented.
- **No input validation or rate limiting:** incoming messages are checked
  for permissions but not validated against a schema, and login attempts
  are not rate-limited.

### What is in place

- Passwords are hashed with bcrypt.
- Sessions use random tokens in `HttpOnly`, `SameSite=Strict` cookies.
- Every game message is checked on the server against the composed
  `permit` rules, so students can only send what their role allows.
- The admin password is generated on first start (or set via `ADMIN_PW`)
  instead of being stored in the code.


---

## Project structure

```
shared/                     code used by server and client
├── GameClasses/
│   ├── Game.ts             the Game type and the combinators GameProd, GameFamily
│   ├── Control.ts          ControlGame: a record of values only the teacher may set
│   ├── Environments.ts     composable movement environments (walls, doors, gates)
│   ├── BooleanEnvironment.ts
│   └── ArrayState2D.ts     2D grid state (used by GameOfLife)
├── Games/                  concrete games and levels (see table above)
├── Util/                   vectors, polygons, SVG parsing, level loading
└── Assets/                 Inkscape levels (*.svg)

server/src/
├── index.ts                HTTP server, login/admin API, chooses the running game
├── SyncedStore.ts          authoritative game loop, WebSocket sync, permission checks
├── LoginState.ts           users, roles, sessions, bans
├── Persist.ts              debounced saving to JSON
└── tools/                  seedbots, loadtest

client/src/
├── App.tsx                 login, password setup, chooses the game view
├── SyncedStore.ts          WebSocket client, merges state into a SolidJS store
├── Game.tsx, *Game.tsx     views for the individual games
├── GameRenders/            renderers (players, grids, quiz, admin overlay, …)
├── GameControls/           keyboard input and camera
└── tools/                  small UI components
```

---

## Status

A working prototype built for use in real lessons. It is not a
polished library: choosing a game still means editing two files, and some
games contain lesson-specific texts in German.