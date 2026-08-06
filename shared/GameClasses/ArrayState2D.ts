import { add, equals, floor, inBounds, scale, sign, sub, vecToString, type Vec2 } from "../Util/Vec2";
import { type BooleanEnvironment } from "./BooleanEnvironment";

export type State2D<A> = { [x: number]: { [y: number]: A } }

export function safeSetState<A>(state: State2D<A>, x: number, y: number, a: A) {
    if (state[x] === undefined) { state[x] = {} }
    state[x][y] = a
}


export interface ArrayState2D<A> extends BooleanEnvironment {
    inBounds: (pos: Vec2) => boolean
    getCell: (pos: Vec2) => A
    neighbour: (pos: Vec2, diff: Vec2) => A
    changeCell: (pos: Vec2, update: (pre: A, neighbour: (diff: Vec2) => A) => A) => void
    canMove: (from: Vec2, to: Vec2) => Vec2
    isSolidAt: (pos: Vec2) => boolean
    update: () => void
}

export type ArrayState2DConfig<A> = {
    defaultCell: A,
    boundMin: Vec2,
    boundMax: Vec2,
    timeBetweenUpdates: number,
    solid: (a: A) => boolean,
    neighbourhoodRadius: number,
    transition: (curr: A, neighbour: (diff: Vec2) => A) => A
}


export function ArrayStateFromConfig<A>({
    defaultCell,
    boundMin = { x: 0, y: 0 },
    boundMax = { x: 10, y: 10 },
    timeBetweenUpdates = 1000,
    solid = () => false,
    neighbourhoodRadius = 1,
    transition = (curr) => curr }: ArrayState2DConfig<A>): (state: State2D<A>) => ArrayState2D<A> {

    return (state = {}) => {
        let timer = 0;
        return {
            inBounds(pos: Vec2): boolean {
                return inBounds(boundMin, boundMax)(pos)
            },

            getCell(pos: Vec2): A {
                if (!this.inBounds(pos)) { return defaultCell }
                const p = floor(pos);
                const a = state[p.x]?.[p.y];
                return a !== undefined ? a : defaultCell;
            },

            neighbour(pos: Vec2, diff: Vec2): A {
                return this.getCell(add(pos, diff));
            },

            changeCell(pos: Vec2, update: (pre: A, neighbour: (diff: Vec2) => A) => A): void {
                if (!this.inBounds(pos)) { return }
                const p = floor(pos);
                const pre = this.getCell(p);

                const next = update(pre, (diff: Vec2) => this.neighbour(p, diff));

                if (state[p.x] === undefined) state[p.x] = {};
                state[p.x][p.y] = next;
            },

            canMove(from: Vec2, to: Vec2): Vec2 {
                let pos = floor(from);
                const end = floor(to);

                // If we start out of bounds (already inside solid space), movement is
                // unrestricted until we reach open ground — players can always unstuck
                // themselves rather than getting permanently wedged. Once we do reach
                // open ground, normal collision applies from then on.
                let escaped = !this.isSolidAt(pos);

                if (equals(pos, end)) return to;

                const delta = sub(to, from);
                const step = sign(delta);

                const tDeltaX = delta.x !== 0 ? Math.abs(1 / delta.x) : Infinity;
                const tDeltaY = delta.y !== 0 ? Math.abs(1 / delta.y) : Infinity;

                let tMaxX = delta.x > 0 ? ((pos.x + 1) - from.x) / delta.x
                    : delta.x < 0 ? (pos.x - from.x) / delta.x
                        : Infinity;
                let tMaxY = delta.y > 0 ? ((pos.y + 1) - from.y) / delta.y
                    : delta.y < 0 ? (pos.y - from.y) / delta.y
                        : Infinity;

                while (!equals(pos, end)) {
                    let t: number;
                    const prev = pos;

                    if (tMaxX < tMaxY) {
                        t = tMaxX;
                        tMaxX += tDeltaX;
                        pos = add(pos, { x: step.x, y: 0 });
                    } else if (tMaxY < tMaxX) {
                        t = tMaxY;
                        tMaxY += tDeltaY;
                        pos = add(pos, { x: 0, y: step.y });
                    } else {
                        t = tMaxX;
                        tMaxX += tDeltaX;
                        tMaxY += tDeltaY;
                        pos = add(pos, step);
                        if (escaped && this.isSolidAt({ x: pos.x, y: prev.y }) && this.isSolidAt({ x: prev.x, y: pos.y })) {
                            return add(from, scale(delta, Math.min(t, 1)));
                        }
                    }

                    const cellSolid = this.isSolidAt(pos);

                    if (escaped && cellSolid) {
                        return add(from, scale(delta, Math.min(t, 1)));
                    }

                    if (!cellSolid) escaped = true;
                }

                return to;
            },

            isSolidAt(pos: Vec2): boolean {
                return solid(this.getCell(pos));
            },

            update(time: number = 1): void {
                timer += time;
                if (timer < timeBetweenUpdates) { return }
                timer %= timeBetweenUpdates;

                const r = neighbourhoodRadius;

                // Cells that could change: every stored cell, dilated by the neighbourhood
                // radius. Clipped to the bounds — otherwise the stored region grows by r in
                // every direction each generation and never shrinks.
                const candidates = new Map<string, Vec2>();
                for (const xKey in state) {
                    const x = Number(xKey);
                    for (const yKey in state[x]) {
                        const base = { x, y: Number(yKey) };
                        for (let dx = -r; dx <= r; dx++) {
                            for (let dy = -r; dy <= r; dy++) {
                                const p = add(base, { x: dx, y: dy });
                                if (!this.inBounds(p)) { continue }
                                candidates.set(vecToString(p), p);
                            }
                        }
                    }
                }

                // Compute the whole generation before writing any of it back, so cells see
                // the previous generation's neighbours rather than a half-updated state.
                const nextValues: { pos: Vec2; value: A }[] = [];
                for (const pos of candidates.values()) {
                    const curr = this.getCell(pos);
                    const next = transition(curr, (diff: Vec2) => this.neighbour(pos, diff));
                    nextValues.push({ pos, value: next });
                }

                for (const { pos, value } of nextValues) {
                    this.changeCell(pos, () => value);
                }
            }
        }
    }
}
