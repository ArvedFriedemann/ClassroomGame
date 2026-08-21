import { type ParseSVG } from "../../shared/Util/Level.ts"

export const parseSVG: ParseSVG<SVGGElement> = (text) => {
  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  return document.importNode(doc.documentElement, true) as unknown as SVGGElement;
};


export function asset(source: Element){
  return () => source.cloneNode(true) as SVGElement
}