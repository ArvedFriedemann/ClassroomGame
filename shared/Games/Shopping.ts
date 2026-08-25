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
    /**
     * The offers on the table right now, item -> price. Cleared on entering a
     * shop: an offer is worth nothing once you have walked out of the door.
     */
    offers: Family<number>
    log: LogEntry[]
}

export const priceOf = (m: Market, sh: Shopper, shop: ShopId, item: ItemId): number => {
    const markup = Math.min(1 + m.markupPerAsk * (sh.interest[item] ?? 0), m.maxMarkup)
    return Math.round(m.items[item].price * m.shops[shop].factor * markup)
}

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



// ---------------------------------------------------------------------------
// The leaf game: one student's shopping trip
// ---------------------------------------------------------------------------

export type ShopperMsg =
    | { type: "enter"; shop: ShopId }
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
        offers: {},
        log: [],
    }),
    create: (ctx) => ({
        update: () => { },
        receive: (msg) => {
            if (!ctx.active()) return
            const sh = ctx.self
            switch (msg.type) {
                case "enter":
                    sh.offers = {}
                    break

                case "ask": {
                    // Quoted first, noted after: this offer is honest, and the
                    // price you just moved is the one at the *next* counter.
                    const price = priceOf(m, sh, msg.shop, msg.item)
                    sh.offers[msg.item] = price
                    note(sh, msg.item)
                    sh.log.push({ shop: msg.shop, item: msg.item, price, bought: false })
                    break
                }

                case "buy": {
                    // An offer is binding while you are standing in the shop.
                    const price = sh.offers[msg.item] ?? priceOf(m, sh, msg.shop, msg.item)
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
    slow: "*",
})