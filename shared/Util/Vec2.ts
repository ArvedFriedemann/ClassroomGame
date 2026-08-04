export class Vec2 {
    public constructor(
        public readonly x: number = 0,
        public readonly y: number = 0) { }

    public add(v: Vec2): Vec2 {
        return new Vec2(this.x + v.x, this.y + v.y)
    }

    public sub(v: Vec2): Vec2 {
        return new Vec2(this.x - v.x, this.y - v.y)
    }

    public scale(s: number): Vec2 {
        return new Vec2(this.x * s, this.y * s)
    }

    public floor(): Vec2 {
        return new Vec2(Math.floor(this.x), Math.floor(this.y))
    }

    public sign(): Vec2 {
        return new Vec2(Math.sign(this.x), Math.sign(this.y))
    }

    public equals(v: Vec2): boolean {
        return this.x === v.x && this.y === v.y
    }

    public toString(): string {
        return `${this.x},${this.y}`
    }

    public inBounds(min: Vec2, max: Vec2): boolean {
        return this.x >= min.x && this.x <= max.x
            && this.y >= min.y && this.y <= max.y
    }
}