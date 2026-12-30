"use client";

import { Fragment, type ReactNode } from "react";
import { InlineCitation } from "@/components/ai-elements/inline-citation";
import { type Citation, safeHttpUrl } from "@/lib/contracts/copilot";

type Citations = Map<string, Citation>;

/** React-only Markdown. Raw HTML is never injected. */
function inline(
  text: string,
  citations: Citations,
  prefix: string,
): ReactNode[] {
  const pattern =
    /`([^`]+)`|\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)|\[(S\d+(?:\s*,\s*S\d+)*)\]|\*([^*\n]+)\*|_([^_\n]+)_/g;
  const result: ReactNode[] = [];
  let last = 0;
  let index = 0;
  for (const match of text.matchAll(pattern)) {
    const at = match.index ?? 0;
    if (at > last) result.push(text.slice(last, at));
    const key = `${prefix}-${index++}`;
    if (match[1] !== undefined) {
      result.push(
        <code
          key={key}
          className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]"
        >
          {match[1]}
        </code>,
      );
    } else if (match[2] !== undefined) {
      result.push(
        <strong key={key} className="font-semibold">
          {inline(match[2], citations, key)}
        </strong>,
      );
    } else if (match[3] !== undefined) {
      const url = safeHttpUrl(match[4]);
      const citation = [...citations.values()].find(
        (c) => safeHttpUrl(c.url) === url,
      );
      result.push(
        <Fragment key={key}>
          {match[3]}
          {citation && <InlineCitation citation={citation} />}
        </Fragment>,
      );
    } else if (match[5] !== undefined) {
      const found = match[5]
        .split(",")
        .map((id) => citations.get(id.trim()))
        .filter((c): c is Citation => Boolean(c));
      result.push(
        <Fragment key={key}>
          {found.map((c) => (
            <InlineCitation key={c.id} citation={c} />
          ))}
        </Fragment>,
      );
    } else {
      result.push(
        <em key={key}>{inline(match[6] ?? match[7] ?? "", citations, key)}</em>,
      );
    }
    last = at + match[0].length;
  }
  if (last < text.length) result.push(text.slice(last));
  return result;
}

const unordered = /^\s*[-*+]\s+/;
const ordered = /^\s*\d+[.)]\s+/;
const heading = /^(#{1,6})\s+(.*)$/;
const separator = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;
const fence = "```";
const isFence = (line: string) => line.trimStart().startsWith(fence);

function cells(line: string): string[] {
  let value = line.trim();
  if (value.startsWith("|")) value = value.slice(1);
  if (value.endsWith("|")) value = value.slice(0, -1);
  return value.split("|").map((c) => c.trim());
}

export function Markdown({
  children,
  citations,
}: {
  children: string;
  citations: Citation[];
}) {
  const map: Citations = new Map(citations.map((c) => [c.id, c]));
  const lines = children.split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = (lines[i] ?? "").trimEnd();
    const key = `b${i}`;
    if (!line.trim()) {
      i += 1;
      continue;
    }

    if (isFence(line)) {
      const code: string[] = [];
      i += 1;
      while (i < lines.length && !isFence(lines[i] ?? "")) {
        code.push(lines[i] ?? "");
        i += 1;
      }
      i += 1;
      blocks.push(
        <pre
          key={key}
          className="overflow-x-auto rounded-lg bg-muted p-3 text-xs"
        >
          <code>{code.join("\n")}</code>
        </pre>,
      );
      continue;
    }

    const h = heading.exec(line);
    if (h) {
      const content = inline(h[2] ?? "", map, key);
      blocks.push(
        (h[1]?.length ?? 2) <= 2 ? (
          <h2 key={key} className="pt-2 font-display text-xl leading-snug">
            {content}
          </h2>
        ) : (
          <h3 key={key} className="pt-1 font-display text-lg leading-snug">
            {content}
          </h3>
        ),
      );
      i += 1;
      continue;
    }

    if (/^\s*(---+|\*\*\*+)\s*$/.test(line)) {
      blocks.push(<hr key={key} className="border-border" />);
      i += 1;
      continue;
    }

    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      separator.test(lines[i + 1] ?? "")
    ) {
      const header = cells(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && (lines[i] ?? "").includes("|")) {
        rows.push(cells(lines[i] ?? ""));
        i += 1;
      }
      blocks.push(
        <div
          key={key}
          className="max-w-full overflow-x-auto rounded-lg border border-border"
        >
          <table className="w-full border-collapse text-left text-sm [hyphens:manual] [overflow-wrap:normal] [word-break:normal]">
            <thead className="bg-muted">
              <tr>
                {header.map((cell, c) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: table cells are positional
                  <th key={c} scope="col" className="px-3 py-2 font-medium">
                    {inline(cell, map, `${key}-h${c}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, r) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: table rows are positional
                <tr key={r} className="border-t border-border">
                  {header.map((_, c) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: table cells are positional
                    <td key={c} className="px-3 py-2 align-top leading-6">
                      {inline(row[c] ?? "", map, `${key}-${r}-${c}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    if (unordered.test(line) || ordered.test(line)) {
      const isOrdered = ordered.test(line);
      const matcher = isOrdered ? ordered : unordered;
      const items: string[] = [];
      while (i < lines.length) {
        const current = lines[i] ?? "";
        if (matcher.test(current)) {
          items.push(current.replace(matcher, ""));
        } else if (
          current.trim() &&
          /^\s{2,}/.test(current) &&
          items.length > 0
        ) {
          const previous = items.length - 1;
          items[previous] =
            previous >= 0
              ? `${items[previous] ?? ""} ${current.trim()}`
              : current;
        } else {
          break;
        }
        i += 1;
      }
      const content = items.map((item, n) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: streaming list items have no identifiers
        <li key={n} className="pl-1">
          {inline(item, map, `${key}-${n}`)}
        </li>
      ));
      blocks.push(
        isOrdered ? (
          <ol key={key} className="list-decimal space-y-1.5 pl-5">
            {content}
          </ol>
        ) : (
          <ul key={key} className="list-disc space-y-1.5 pl-5">
            {content}
          </ul>
        ),
      );
      continue;
    }

    if (line.startsWith(">")) {
      const quote: string[] = [];
      while (i < lines.length && (lines[i] ?? "").startsWith(">")) {
        quote.push((lines[i] ?? "").replace(/^>\s?/, ""));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={key}
          className="border-l-2 border-border pl-3 text-muted-foreground"
        >
          {inline(quote.join(" "), map, key)}
        </blockquote>,
      );
      continue;
    }

    const paragraph: string[] = [line];
    i += 1;
    while (i < lines.length) {
      const next = lines[i] ?? "";
      if (
        !next.trim() ||
        heading.test(next) ||
        unordered.test(next) ||
        ordered.test(next) ||
        next.startsWith(">") ||
        isFence(next)
      ) {
        break;
      }
      if (
        next.includes("|") &&
        i + 1 < lines.length &&
        separator.test(lines[i + 1] ?? "")
      ) {
        break;
      }
      paragraph.push(next);
      i += 1;
    }
    blocks.push(<p key={key}>{inline(paragraph.join(" "), map, key)}</p>);
  }

  return <div className="space-y-3">{blocks}</div>;
}
