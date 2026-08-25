import type { Family, Game } from "../GameClasses/Game"

// ---------------------------------------------------------------------------
// Catalogue — static configuration, not state. Both sides import the same one.
// ---------------------------------------------------------------------------

export type ItemId = string
export type ShopId = string

export type Item = { name: string; price: number }
/** Every shop stocks every item; a shop is just a factor on the list price. */
export type Shop = { name: string; factor: number }

export type Market = {
    shops: Family<Shop>
    items: Family<Item>
    /** Everyone gets the same list, so totals stay comparable in the debrief. */
    list: Family<number>
    startMoney: number
    /** Added to the price factor per recorded interest, e.g. 0.15 = +15%. */
    markupPerAsk: number
    /** Cap on that factor, e.g. 2 = never more than double. */
    maxMarkup: number
}

// ---------------------------------------------------------------------------
// One shopper
// ---------------------------------------------------------------------------

export type LogEntry = { shop: ShopId; item: ItemId; price: number; bought: boolean }

export type Shopper = {
    money: number
    list: Family<number>
    inventory: Family<number>
    /**
     * item -> how often this person has shown interest in it. Not per shop:
     * asking anywhere is a transaction, and every shop is told. This single
     * missing index is the whole point of the game.
     */
    interest: Family<number>
    /** shop -> item -> the price this person was quoted. Only asking fills it. */
    quotes: Family<Family<number>>
    log: LogEntry[]
}

 
/**
 * A shop's margin on one item: scattered but fixed, so comparing keeps paying
 * off all game and re-asking is never a lottery. The salt is picked so that
 * each of the four shops is cheapest for exactly one of the four items.
 */
const SALT = 327010
 
const marginOf = (m: Market, shop: ShopId, item: ItemId): number => {
    let h = SALT
    for (const ch of `${shop}/${item}`) {
        h = (h ^ ch.charCodeAt(0)) >>> 0
        h = Math.imul(h, 16777619) >>> 0
    }
    return 1 + 0.2 * (2 * ((h % 1000) / 1000) - 1)
}
 
export const priceOf = (m: Market, sh: Shopper, shop: ShopId, item: ItemId): number => {
    const markup = 1 + m.markupPerAsk * (sh.interest[item] ?? 0)
    return Math.round(m.items[item].price * marginOf(m, shop, item) * markup)
}

// export const priceOf = (m: Market, sh: Shopper, shop: ShopId, item: ItemId): number => {
//     const markup = 1 + m.markupPerAsk * (sh.interest[item] ?? 0) // Math.min(1 + m.markupPerAsk * (sh.interest[item] ?? 0), m.maxMarkup) //no maximum to keep it simple
//     const noise = (Math.random() - 0.5) * 1.5 * m.items[item].price
//     return Math.round(m.items[item].price * m.shops[shop].factor * markup + noise) 
// }

/** Items still missing from the shopping list. */
export const missing = (sh: Shopper): Family<number> => {
    const open: Family<number> = {}
    for (const i in sh.list) {
        const n = sh.list[i] - (sh.inventory[i] ?? 0)
        if (n > 0) open[i] = n
    }
    return open
}

export const finished = (sh: Shopper): boolean => Object.keys(missing(sh)).length === 0

export const spent = (m: Market, sh: Shopper): number => m.startMoney - sh.money

const note = (sh: Shopper, item: ItemId) => {
    sh.interest[item] = (sh.interest[item] ?? 0) + 1
}

const quote = (sh: Shopper, shop: ShopId, item: ItemId, price: number) => {
    const tags = (sh.quotes[shop] ??= {})
    tags[item] = price
}

// ---------------------------------------------------------------------------
// The leaf game: one student's shopping trip
// ---------------------------------------------------------------------------

export type ShopperMsg =
    | { type: "reset" }
    | { type: "enter"; shop: ShopId; }
    | { type: "ask"; shop: ShopId; item: ItemId }
    | { type: "buy"; shop: ShopId; item: ItemId }

/** `active()` gates the whole game — false in the lobby, true once started. */
export type ShopperCtx = { self: Shopper; active: () => boolean }

export const ShopperGame = (m: Market): Game<ShopperMsg, ShopperCtx, Shopper> => ({
    initial: () => ({
        money: m.startMoney,
        list: { ...m.list },
        inventory: {},
        interest: {},
        quotes: {},
        log: [],
    }),
    create: (ctx) => ({
        update: () => { },
        receive: (msg) => {
            const sh = ctx.self

            if (msg.type === "reset") {
                sh.money = m.startMoney
                for (const i in sh.inventory) sh.inventory[i] = 0//delete sh.inventory[i]
                for (const i in sh.interest) sh.interest[i] = 0//delete sh.interest[i]
                for (const i in sh.quotes) delete sh.quotes[i]
                for (const i in sh.list) delete sh.list[i]
                for (const i in m.list) sh.list[i] = m.list[i]
                sh.log.length = 0
                return
            }
            if (!ctx.active()) return

            switch (msg.type) {
                case "enter": {
                    // remove all offers on enter
                    const tags = sh.quotes[msg.shop]
                    for(const t in tags){
                        delete (tags[t])
                    }
                    break
                }

                case "ask": {
                    // Quoted first, noted after: this offer is honest, and the
                    // price you just moved is the one at the *next* counter.
                    const price = priceOf(m, sh, msg.shop, msg.item)
                    quote(sh, msg.shop, msg.item, price)
                    note(sh, msg.item)
                    sh.log.push({ shop: msg.shop, item: msg.item, price, bought: false })
                    break
                }

                case "buy": {
                    // A quote is binding — they pay the number they were shown.
                    const price = sh.quotes[msg.shop]?.[msg.item]
                        ?? priceOf(m, sh, msg.shop, msg.item)
                    if (price > sh.money) return
                    sh.money -= price
                    sh.inventory[msg.item] = (sh.inventory[msg.item] ?? 0) + 1
                    note(sh, msg.item)
                    sh.log.push({ shop: msg.shop, item: msg.item, price, bought: true })
                    break
                }
            }
        },
        getState: () => ctx,
    }),
    // slow: "*",
})