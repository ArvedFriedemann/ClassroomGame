export type Vec2 = { readonly x: number, readonly y: number }

// --- construction ---------------------------------------------------------

export const vec2 = (x: number, y: number): Vec2 => ({ x, y })

export const zero: Vec2 = vec2(0, 0)
export const one: Vec2 = vec2(1, 1)

// --- primitives -----------------------------------------------------------
// Vec2 is a functor / applicative over its two components; everything
// pointwise is derived from these two.

export const map =
    (f: (a: number) => number) =>
        (v: Vec2): Vec2 => vec2(f(v.x), f(v.y))

export const zipWith =
    (f: (a: number, b: number) => number) =>
        (u: Vec2, v: Vec2): Vec2 => vec2(f(u.x, v.x), f(u.y, v.y))

export const fold =
    <A>(f: (x: number, y: number) => A) =>
        (v: Vec2): A => f(v.x, v.y)

// --- arithmetic -----------------------------------------------------------

export const add = zipWith((a, b) => a + b)
export const sub = zipWith((a, b) => a - b)
export const mul = zipWith((a, b) => a * b)

export const scale = (v: Vec2, s: number): Vec2 => map(a => a * s)(v)
export const negate = (v: Vec2): Vec2 => scale(v, -1)

export const floor = map(Math.floor)
export const round = map(Math.round)
export const sign = map(Math.sign)
export const length = fold((x, y) => Math.sqrt(x*x+y*y))
export const normalise = (v: Vec2) => {
    const l = length(v)
    if (l === 0) { return { x: 0, y: 0 } }
    return scale(v,1/length(v))
}
export const distance = (v1: Vec2, v2: Vec2) => length(sub(v2,v1))
export const lerp = (a: Vec2, b: Vec2, t: number) => scale(add(a, sub(b, a)), t)

// --- predicates -----------------------------------------------------------

export const equals = (u: Vec2, v: Vec2): boolean =>
    u.x === v.x && u.y === v.y

export const inBounds = (min: Vec2, max: Vec2) =>
    (v: Vec2): boolean =>
        v.x >= min.x && v.x <= max.x &&
        v.y >= min.y && v.y <= max.y

// --- rendering ------------------------------------------------------------

export const vecToString = fold((x, y) => `${x},${y}`)

export const parse = (s: string): Vec2 => {
    const [x, y] = s.split(',').map(Number)
    return vec2(x, y)
}

// --- curried variants for pipelines ---------------------------------------
// pipe(v, addTo(delta), floorV) etc.

export const addTo = (u: Vec2) => (v: Vec2): Vec2 => add(u, v)
export const subFrom = (u: Vec2) => (v: Vec2): Vec2 => sub(v, u)
export const scaleBy = (s: number) => (v: Vec2): Vec2 => scale(v, s)
export const eqTo = (u: Vec2) => (v: Vec2): boolean => equals(u, v)