import { type Vec2 } from "../Util/Vec2";

export interface BooleanEnvironment {
    canMove(from: Vec2, to: Vec2): Vec2
}