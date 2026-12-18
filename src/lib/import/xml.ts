/*
 * A small streaming XML reader. Apple Health exports can pass 1 GB, so the document
 * is never held in memory and attributes are only parsed for elements a handler wants.
 * Document type declarations are skipped and custom entities are never expanded.
 */

export type XmlAttributes = Record<string, string>;

export interface XmlHandlers {
  open: (name: string, attributes: () => XmlAttributes) => void;
  /** Also called for self-closing elements. */
  close: (name: string) => void;
  text?: (value: string) => void;
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

export function decodeEntities(value: string): string {
  if (!value.includes("&")) return value;
  return value.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (match, body: string) => {
    if (body[0] !== "#") return NAMED_ENTITIES[body] ?? match;
    const code =
      body[1].toLowerCase() === "x" ? parseInt(body.slice(2), 16) : Number(body.slice(1));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
  });
}

function parseAttributes(tag: string): XmlAttributes {
  const attributes: XmlAttributes = {};
  for (const match of tag.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    attributes[match[1]] = decodeEntities(match[2] ?? match[3]);
  }
  return attributes;
}

/** Index of the `>` that ends the tag at `start`, or -1. Skips `>` inside quotes. */
function findTagEnd(buffer: string, start: number): number {
  let quote = 0;
  for (let i = start + 1; i < buffer.length; i++) {
    const code = buffer.charCodeAt(i);
    if (quote) {
      if (code === quote) quote = 0;
    } else if (code === 34 || code === 39) {
      quote = code;
    } else if (code === 62) {
      return i;
    }
  }
  return -1;
}

/** Index of the last character of a document type declaration, or -1. */
function findDoctypeEnd(buffer: string, start: number): number {
  const close = buffer.indexOf(">", start);
  if (close === -1) return -1;
  const subset = buffer.indexOf("[", start);
  if (subset === -1 || subset > close) return close;
  const end = /\]\s*>/g;
  end.lastIndex = subset;
  return end.exec(buffer) ? end.lastIndex - 1 : -1;
}

/** Element name without its namespace prefix. */
function readName(tag: string, from: number): string {
  let end = from;
  while (end < tag.length) {
    const code = tag.charCodeAt(end);
    if (code <= 32 || code === 47 || code === 62) break;
    end++;
  }
  const name = tag.slice(from, end);
  return name.slice(name.indexOf(":") + 1);
}

export class XmlReader {
  private buffer = "";

  constructor(private readonly handlers: XmlHandlers) {}

  write(chunk: string): void {
    const buffer = this.buffer + chunk;
    let position = 0;

    for (;;) {
      const start = buffer.indexOf("<", position);
      if (start === -1) break;
      // Text is only reported once the next tag starts, so it is never cut in two.
      if (this.handlers.text && start > position) {
        this.handlers.text(decodeEntities(buffer.slice(position, start)));
      }
      position = start;

      const next = this.readMarkup(buffer, start);
      if (next === -1) break;
      position = next;
    }
    this.buffer = buffer.slice(position);
  }

  /** Reads the markup at `start`. Returns where it ends, or -1 when it is incomplete. */
  private readMarkup(buffer: string, start: number): number {
    // "<![CDATA[" is the longest opener, so fewer characters could still become one.
    if (buffer[start + 1] === "!" && buffer.length - start < 9) return -1;

    if (buffer.startsWith("<!--", start)) {
      const end = buffer.indexOf("-->", start + 4);
      return end === -1 ? -1 : end + 3;
    }
    if (buffer.startsWith("<![CDATA[", start)) {
      const end = buffer.indexOf("]]>", start + 9);
      if (end === -1) return -1;
      this.handlers.text?.(buffer.slice(start + 9, end));
      return end + 3;
    }
    if (buffer.startsWith("<!", start)) {
      const end = findDoctypeEnd(buffer, start);
      return end === -1 ? -1 : end + 1;
    }
    if (buffer.startsWith("<?", start)) {
      const end = buffer.indexOf("?>", start + 2);
      return end === -1 ? -1 : end + 2;
    }

    const end = findTagEnd(buffer, start);
    if (end === -1) return -1;
    const tag = buffer.slice(start, end + 1);
    if (tag[1] === "/") {
      this.handlers.close(readName(tag, 2));
    } else {
      const name = readName(tag, 1);
      this.handlers.open(name, () => parseAttributes(tag));
      if (tag[tag.length - 2] === "/") this.handlers.close(name);
    }
    return end + 1;
  }
}
