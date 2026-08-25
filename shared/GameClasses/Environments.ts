import type { BooleanEnvironment } from "./BooleanEnvironment"
import { polygonEnvironment } from "../Util/Polygons"
import { parsePolygons } from "../Util/SVGPolygons"
import type { XmlElement } from "../Util/XmlElements"

/** Blocks nothing — every move is granted. */
export const emptyEnvironment: BooleanEnvironment = { canMove: (_from, to) => to }

/** `env` while `active()` holds, `emptyEnvironment` otherwise. */
export const gatedEnvironment = (
    env: BooleanEnvironment,
    active: () => boolean,
): BooleanEnvironment => ({
    canMove: (from, to) => (active() ? env.canMove(from, to) : to),
})

/** Every environment clips the target in turn. */
export const allEnvironments = (envs: BooleanEnvironment[]): BooleanEnvironment => ({
    canMove: (from, to) => envs.reduce((target, env) => env.canMove(from, target), to),
})

/** A layer of polygons that blocks exactly while `open()` is false. */
export const doorEnvironment = (
    layer: XmlElement,
    open: () => boolean,
): BooleanEnvironment =>
    gatedEnvironment(polygonEnvironment(parsePolygons(layer)), () => !open())