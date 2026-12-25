const MARKDOWN_KEY = "markdown";

/** Read specifications from DB jsonb (legacy key-value or markdown wrapper). */
export function specificationsToMarkdown(raw: unknown): string {
  if (!raw) return "";
  if (typeof raw === "string") return raw;
  if (typeof raw === "object" && raw !== null) {
    const obj = raw as Record<string, unknown>;
    if (typeof obj[MARKDOWN_KEY] === "string") return obj[MARKDOWN_KEY];
    return Object.entries(obj)
      .filter(([key]) => key !== MARKDOWN_KEY)
      .map(([key, value]) => `**${key}**: ${String(value ?? "")}`)
      .join("\n");
  }
  return "";
}

/** Persist markdown in jsonb as `{ markdown: "..." }`. */
export function markdownToSpecifications(markdown: string): { markdown: string } | null {
  const trimmed = markdown.trim();
  if (!trimmed) return null;
  return { [MARKDOWN_KEY]: trimmed };
}

export function hasSpecifications(raw: unknown): boolean {
  return specificationsToMarkdown(raw).trim().length > 0;
}

export type SpecBlock =
  | { type: "text"; markdown: string }
  | { type: "table"; head: string[] | null; rows: string[][] };

// "- **Label** — value", "- **Label:** value", "- Label: value", "**Label**: value"
const LABEL_VALUE =
  /^(?:[-*+]\s+)?(?:\*\*([^*]+?)\s*:\*\*\s*|\*\*([^*]+)\*\*\s*(?::|\s[–—-])\s+|([^:*|#\s][^:*|]{1,30}):\s+)(\S.*)$/;

const splitCells = (line: string) =>
  line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim().replace(/^\*\*(.+)\*\*$/, "$1"));

/**
 * Split spec markdown into tables and everything else, in order. Pipe tables and
 * runs of two or more "label: value" lines become tables; the rest stays markdown.
 * shortcut: no escaped "\|" inside table cells, use remark-gfm if staff need it.
 */
export function parseSpecBlocks(markdown: string): SpecBlock[] {
  const lines = markdown.replace(/\r\n/g, "\n").replace(/\*\*#+\s+/g, "**").split("\n");
  const blocks: SpecBlock[] = [];
  let text: string[] = [];
  const flush = () => {
    if (text.some((l) => l.trim())) blocks.push({ type: "text", markdown: text.join("\n") });
    text = [];
  };
  const labelValue = (i: number): string[] | null => {
    // A line with indented lines under it is a parent item, not a single value.
    if (/^\s+\S/.test(lines[i + 1] ?? "")) return null;
    const m = LABEL_VALUE.exec(lines[i] ?? "");
    return m ? [(m[1] ?? m[2] ?? m[3]).trim().replace(/:$/, ""), m[4].trim()] : null;
  };

  for (let i = 0; i < lines.length; ) {
    if (lines[i].trim().startsWith("|") && /^\s*\|?[\s:|-]*-[\s:|-]*$/.test(lines[i + 1] ?? "")) {
      const head = splitCells(lines[i]);
      const rows: string[][] = [];
      for (i += 2; lines[i]?.trim().startsWith("|"); i++) rows.push(splitCells(lines[i]));
      flush();
      blocks.push({ type: "table", head: head.length > 2 ? head : null, rows });
      continue;
    }
    const rows: string[][] = [];
    let end = i;
    for (let j = i; j < lines.length; j++) {
      if (rows.length && !lines[j].trim()) continue;
      const row = labelValue(j);
      if (!row) break;
      rows.push(row);
      end = j + 1;
    }
    if (rows.length >= 2) {
      flush();
      blocks.push({ type: "table", head: null, rows });
      i = end;
    } else {
      text.push(lines[i++]);
    }
  }
  flush();
  return blocks;
}
