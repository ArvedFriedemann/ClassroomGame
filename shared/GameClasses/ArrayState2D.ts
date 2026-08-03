import { Vec2 } from "../Util/Vec2";
import { type BooleanEnvironment } from "./BooleanEnvironment";

export type State2D<A> = { [x: number]: { [y: number]: A } } 

export function safeSetState<A>(state: State2D<A>, x: number, y: number, a: A) {
    if(state[x] === undefined){ state[x] = {} }
    state[x][y] = a
}

export class ArrayState2D<A> implements BooleanEnvironment {
    public constructor(
        public defaultCell: A,
        public state: State2D<A> = {},
        public solid: (a: A) => boolean = () => false,
        public neighbourhoodRadius: number = 1,
        public transition: (curr: A, neighbour: (diff: Vec2) => A) => A = (curr) => curr 
    ) { }

    public getCell(pos: Vec2): A {
        const p = pos.floor();
        const a = this.state[p.x]?.[p.y];
        return a !== undefined ? a : this.defaultCell;
    }

    public neighbour(pos: Vec2, diff: Vec2): A {
        return this.getCell(pos.floor().add(diff));
    }

    public changeCell(pos: Vec2, update: (pre: A, neighbour: (diff: Vec2) => A) => A): void {
        const p = pos.floor();
        const pre = this.getCell(p);

        const next = update(pre, (diff: Vec2) => this.neighbour(p, diff));

        if (this.state[p.x] === undefined) this.state[p.x] = {};
        this.state[p.x][p.y] = next;
    }

    public canMove(from: Vec2, to: Vec2): Vec2 {
        let pos = from.floor();
        const end = to.floor();

        // If we start out of bounds (already inside solid space), movement is
        // unrestricted until we reach open ground — players can always unstuck
        // themselves rather than getting permanently wedged. Once we do reach
        // open ground, normal collision applies from then on.
        let escaped = !this.isSolidAt(pos);

        if (pos.equals(end)) return to;

        const delta = to.sub(from);
        const step = delta.sign();

        const tDeltaX = delta.x !== 0 ? Math.abs(1 / delta.x) : Infinity;
        const tDeltaY = delta.y !== 0 ? Math.abs(1 / delta.y) : Infinity;

        let tMaxX = delta.x > 0 ? ((pos.x + 1) - from.x) / delta.x
            : delta.x < 0 ? (pos.x - from.x) / delta.x
                : Infinity;
        let tMaxY = delta.y > 0 ? ((pos.y + 1) - from.y) / delta.y
            : delta.y < 0 ? (pos.y - from.y) / delta.y
                : Infinity;

        while (!pos.equals(end)) {
            let t: number;
            const prev = pos;

            if (tMaxX < tMaxY) {
                t = tMaxX;
                tMaxX += tDeltaX;
                pos = pos.add(new Vec2(step.x, 0));
            } else if (tMaxY < tMaxX) {
                t = tMaxY;
                tMaxY += tDeltaY;
                pos = pos.add(new Vec2(0, step.y));
            } else {
                t = tMaxX;
                tMaxX += tDeltaX;
                tMaxY += tDeltaY;
                pos = pos.add(step);
                if (escaped && this.isSolidAt(new Vec2(pos.x, prev.y)) && this.isSolidAt(new Vec2(prev.x, pos.y))) {
                    return from.add(delta.scale(Math.min(t, 1)));
                }
            }

            const cellSolid = this.isSolidAt(pos);

            if (escaped && cellSolid) {
                return from.add(delta.scale(Math.min(t, 1)));
            }

            if (!cellSolid) escaped = true;
        }

        return to;
    }

    public isSolidAt(pos: Vec2): boolean {
        return this.solid(this.getCell(pos));
    }

    public update(): void {
        const r = this.neighbourhoodRadius;
        const candidates = new Map<string, Vec2>();
        for (const xKey in this.state) {
            const x = Number(xKey);
            for (const yKey in this.state[x]) {
                const base = new Vec2(x, Number(yKey));
                for (let dx = -r; dx <= r; dx++) {
                    for (let dy = -r; dy <= r; dy++) {
                        const p = base.add(new Vec2(dx, dy));
                        candidates.set(p.toString(), p);
                    }
                }
            }
        }

        const nextValues: { pos: Vec2; value: A }[] = [];
        for (const pos of candidates.values()) {
            const curr = this.getCell(pos);
            const next = this.transition(curr, (diff: Vec2) => this.neighbour(pos, diff));
            nextValues.push({ pos, value: next });
        }

        for (const { pos, value } of nextValues) {
            if (this.state[pos.x] === undefined) this.state[pos.x] = {};
            this.state[pos.x][pos.y] = value;
        }
    }
}