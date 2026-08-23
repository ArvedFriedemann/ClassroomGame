import { GameFamily, GameProd, type Family, type Game, type Sender } from "../GameClasses/Game"

// ---- leaf: one student's answer to one question -------------------------
export type AnswerState = { text: string, submitted: boolean }
export type AnswerMsg = { type: "set", text: string }

const AnswerGame: Game<AnswerMsg, { self: AnswerState }, AnswerState> = {
    initial: () => ({ text: "", submitted: false }),
    create: (ctx) => ({
        update: () => { },
        receive: (m) => { ctx.self.text = m.text; ctx.self.submitted = true },
        getState: () => ctx,
    }),
    slow: "*",
}

// ---- middle: all students' answers to one question ----------------------
export type QuestionState = { prompt: string, closed: boolean, revealed: string[], answers: Family<AnswerState> }
export type QuestionCtx = { self: QuestionState }

const AnswersFamily = GameFamily<QuestionCtx, AnswerMsg, { self: AnswerState }, AnswerState>(
    AnswerGame,
    (ctx) => ctx.self.answers,
    (ctx, key) => ({ self: ctx.self.answers[key] }),
)

export type QuestionMsg =
    | { type: "answer", key: string, content: AnswerMsg }
    | { type: "setPrompt", prompt: string }
    | { type: "close", closed: boolean }
    | { type: "reveal", keys: string[] }

const QuestionGame: Game<QuestionMsg, QuestionCtx, QuestionState> = {
    initial: () => ({ prompt: "", closed: false, revealed: [], answers: {} }),
    create: (ctx) => {
        const inner = AnswersFamily.create(ctx)
        return {
            update: (t) => inner.update(t),
            receive: (m) => {
                switch (m.type) {
                    case "setPrompt": ctx.self.prompt = m.prompt; break
                    case "close": ctx.self.closed = m.closed; break
                    case "reveal": ctx.self.revealed = m.keys; break
                    case "answer":
                        if (ctx.self.closed) return
                        if (!(m.key in ctx.self.answers)) inner.receive({ kind: "join", key: m.key })
                        inner.receive({ kind: "msg", key: m.key, content: m.content })
                        break
                }
            },
            getState: () => ctx,
        }
    },
    slow: ["prompt", "answers"],
    permit: (m, s) => m.type === "answer" ? m.key === s.user : s.role === "teacher",
}

// ---- outer: all questions ----------------------------------------------
export type QuestionsState = { questions: Family<QuestionState>, active: string | null }
export type QuestionsCtx = { self: QuestionsState }

const QuestionsFamily = GameFamily<QuestionsCtx, QuestionMsg, QuestionCtx, QuestionState>(
    QuestionGame,
    (ctx) => ctx.self.questions,
    (ctx, key) => ({ self: ctx.self.questions[key] }),
)

export type QuestionsMsg =
    | { type: "q", key: string, content: QuestionMsg }
    | { type: "activate", key: string | null }

export const Questions: Game<QuestionsMsg, QuestionsCtx, QuestionsState> = {
    initial: () => ({ questions: {}, active: null }),
    create: (ctx) => {
        const inner = QuestionsFamily.create(ctx)
        return {
            update: (t) => inner.update(t),
            receive: (m) => {
                if (m.type === "activate") { ctx.self.active = m.key; return }
                if (!(m.key in ctx.self.questions)) inner.receive({ kind: "join", key: m.key })
                inner.receive({ kind: "msg", key: m.key, content: m.content })
            },
            getState: () => ctx,
        }
    },
    slow: "*",
    permit: (m, s) => m.type === "activate" ? s.role === "teacher"
        : (QuestionGame.permit?.(m.content, s) ?? true),
}

// message helpers
export const answerQ = (q: string, who: string, text: string): QuestionsMsg =>
    ({ type: "q", key: q, content: { type: "answer", key: who, content: { type: "set", text } } })
export const askQ = (q: string, prompt: string): QuestionsMsg =>
    ({ type: "q", key: q, content: { type: "setPrompt", prompt } })
export const revealQ = (q: string, keys: string[]): QuestionsMsg =>
    ({ type: "q", key: q, content: { type: "reveal", keys } })
export const activateQ = (key: string | null): QuestionsMsg => ({ type: "activate", key })