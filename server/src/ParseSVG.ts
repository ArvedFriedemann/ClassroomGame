import { DOMParser } from "linkedom";
import { XmlElement } from "../../shared/Util/XmlElements";
import { ParseSVG } from "../../shared/Util/Level.ts";

export const parseSVG: ParseSVG<XmlElement> = (text) =>
  new DOMParser().parseFromString(text, "image/svg+xml").documentElement;