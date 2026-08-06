// PolygonUtils.ts

import { Vec2, distance, sub, lerp } from "./Vec2";
import * as V from "./Vec2";

export type Polygon = Vec2[];

export interface RaycastHit {
    position: Vec2;
    distance: number;
    polygon: Polygon;
    edgeStart: Vec2;
    edgeEnd: Vec2;
}


/**
 * Checks whether a point lies inside a polygon.
 * Uses the ray casting algorithm.
 */
export function isPointInsidePolygon(
    point: Vec2,
    polygon: Polygon
): boolean {
    let inside = false;

    for (
        let i = 0, j = polygon.length - 1;
        i < polygon.length;
        j = i++
    ) {
        const a = polygon[i];
        const b = polygon[j];

        const intersects =
            ((a.y > point.y) !== (b.y > point.y)) &&
            (
                point.x <
                ((b.x - a.x) *
                    (point.y - a.y)) /
                (b.y - a.y) +
                a.x
            );

        if (intersects) {
            inside = !inside;
        }
    }

    return inside;
}


/**
 * Finds the first intersection of a line segment with any polygon edge.
 *
 * Returns null if the path is unobstructed.
 */
export function raycastPolygons(
    start: Vec2,
    end: Vec2,
    polygons: Polygon[]
): RaycastHit | null {

    let closest: RaycastHit | null = null;

    for (const polygon of polygons) {
        for (let i = 0; i < polygon.length; i++) {
            const a = polygon[i];
            const b = polygon[(i + 1) % polygon.length];

            const hit = segmentIntersection(
                start,
                end,
                a,
                b
            );

            if (!hit) {
                continue;
            }

            const dist = distance(start,hit);

            if (!closest || dist < closest.distance) {
                closest = {
                    position: hit,
                    distance: dist,
                    polygon,
                    edgeStart: a,
                    edgeEnd: b
                };
            }
        }
    }

    return closest;
}


/**
 * Returns the intersection point of two line segments.
 *
 * Returns null if they do not intersect.
 */
export function segmentIntersection(
    p1: Vec2,
    p2: Vec2,
    q1: Vec2,
    q2: Vec2
): Vec2 | null {

    const r = sub(p2, p1);
    const s = sub(q2, q1);

    const denominator =
        r.x * s.y -
        r.y * s.x;

    // Parallel lines
    if (Math.abs(denominator) < Number.EPSILON) {
        return null;
    }

    const qp = sub(q1,p1);

    const t =
        (qp.x * s.y - qp.y * s.x) /
        denominator;

    const u =
        (qp.x * r.y - qp.y * r.x) /
        denominator;


    // Intersection outside the segments
    if (t < 0 || t > 1 || u < 0 || u > 1) {
        return null;
    }

    return {
        x: p1.x + t * r.x,
        y: p1.y + t * r.y
    };
}


/**
 * Moves from start towards target until hitting a wall.
 *
 * Returns target if there is no collision.
 */
export function moveUntilCollision(
    start: Vec2,
    target: Vec2,
    walls: Polygon[],
    epsilon = 0.001
): Vec2 {

    const hit = raycastPolygons(
        start,
        target,
        walls
    );

    if (!hit) {
        return target;
    }

    const direction = sub(target,start);
    const length = V.length(direction);

    if (length === 0) {
        return start;
    }

    return lerp(
        start,
        target,
        Math.max(
            0,
            (hit.distance - epsilon) / length
        )
    );
}