export interface XmlElement {
  getAttribute(name: string): string | null;
  getElementsByTagName(name: string): ArrayLike<XmlElement> & Iterable<XmlElement>;
  querySelector(selectors: string): XmlElement | null;
  querySelectorAll(selectors: string): ArrayLike<XmlElement> & Iterable<XmlElement>;
}