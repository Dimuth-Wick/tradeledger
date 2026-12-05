// Format buttons for Markdown text boxes. Pure text edits: given the text
// and the selected range, return the new text and where the selection goes.

export type Format =
  "bold" | "italic" | "heading" | "bullet" | "numbered" | "quote";

export interface TextEdit {
  text: string;
  start: number;
  end: number;
}

const WRAP: Partial<Record<Format, [string, string]>> = {
  bold: ["**", "bold text"],
  italic: ["*", "italic text"],
};

const LINE_PREFIX: Partial<Record<Format, string | null>> = {
  heading: "## ",
  bullet: "- ",
  quote: "> ",
  numbered: null, // "1. ", "2. ", … per line
};

const NUMBERED = /^\d+\. /;

function prefixOf(f: Format, i: number): string {
  return f === "numbered" ? `${i + 1}. ` : (LINE_PREFIX[f] as string);
}

function hasPrefix(line: string, f: Format): boolean {
  return f === "numbered"
    ? NUMBERED.test(line)
    : line.startsWith(prefixOf(f, 0));
}

/** Applies one format button to the selection `start..end`. */
export function applyFormat(
  text: string,
  start: number,
  end: number,
  f: Format,
): TextEdit {
  const wrap = WRAP[f];
  if (wrap) {
    const [mark, placeholder] = wrap;
    const picked = text.slice(start, end);
    // Already wrapped: take the marks off again.
    if (
      picked.length > 0 &&
      text.slice(start - mark.length, start) === mark &&
      text.slice(end, end + mark.length) === mark
    ) {
      return {
        text:
          text.slice(0, start - mark.length) +
          picked +
          text.slice(end + mark.length),
        start: start - mark.length,
        end: end - mark.length,
      };
    }
    const inner = picked || placeholder;
    return {
      text: text.slice(0, start) + mark + inner + mark + text.slice(end),
      start: start + mark.length,
      end: start + mark.length + inner.length,
    };
  }

  // Line formats work on every line the selection touches.
  const lineStart = text.lastIndexOf("\n", start - 1) + 1;
  const nl = text.indexOf("\n", end);
  const lineEnd = nl === -1 ? text.length : nl;
  const lines = text.slice(lineStart, lineEnd).split("\n");
  const remove = lines.every((l) => hasPrefix(l, f));
  const changed = lines.map((l, i) => {
    if (remove) {
      return f === "numbered"
        ? l.replace(NUMBERED, "")
        : l.slice(prefixOf(f, 0).length);
    }
    return prefixOf(f, i) + l;
  });
  const block = changed.join("\n");
  return {
    text: text.slice(0, lineStart) + block + text.slice(lineEnd),
    start: lineStart,
    end: lineStart + block.length,
  };
}
