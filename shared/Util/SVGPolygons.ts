import { readFile } from "fs/promises";
import { Vec2 } from "./Vec2";

export type Polygon = Vec2[];

export async function loadSVGPolygons(
    svgPath: string,
    layerName: string = "Walls"
): Promise<Polygon[]> {
    // Read SVG from disk
    const svgText = await readFile(svgPath, "utf-8");

    // Parse XML
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgText, "image/svg+xml");

    // Find Inkscape layer
    const layer = Array.from(doc.querySelectorAll("g")).find(group =>
        group.getAttribute("inkscape:label") === layerName ||
        group.getAttribute("label") === layerName ||
        group.id === layerName
    );

    if (!layer) {
        throw new Error(`Layer "${layerName}" not found.`);
    }

    // Extract polygons
    return Array.from(layer.querySelectorAll("polygon"))
        .map(parsePolygon);
}


function parsePolygon(element: SVGPolygonElement): Polygon {
    const points = element.getAttribute("points");

    if (!points) {
        return [];
    }

    return points
        .trim()
        .split(/\s+/)
        .map(parseVec2);
}


function parseVec2(point: string): Vec2 {
    const [x, y] = point.split(",").map(Number);
    return { x, y };
}