import type { XmlElement } from "./XmlElements";

export type ParseSVG<E extends XmlElement> = (svgText: string) => E;

export interface Level<E extends XmlElement> {
  root: E;
  layers: Record<string, E>;
  viewport: { vx: number; vy: number; vw: number; vh: number; viewBox: string };
}

export function loadLevel<E extends XmlElement>(svgText: string, parse: ParseSVG<E>): Level<E> {
  const root = parse(svgText);
  const viewBox = root.getAttribute("viewBox")!;
  const [vx, vy, vw, vh] = viewBox.split(/[\s,]+/).map(Number);
  return { root, layers: collectLayers<E>(root), viewport: { vx, vy, vw, vh, viewBox } };
}

export function collectLayers<E extends XmlElement = XmlElement>(
  root: XmlElement,
): Record<string, E> {
  const out: Record<string, E> = {};
  for (const g of root.getElementsByTagName("g")) {
    if (g.getAttribute("inkscape:groupmode") !== "layer") continue;
    const label = g.getAttribute("inkscape:label");
    if (label) out[label] = g as E;
  }
  return out;
}