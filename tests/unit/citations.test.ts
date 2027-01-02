import { describe, expect, it } from "vitest";
import {
  CitationRegistry,
  citationMapForMessage,
  citationsFromToolOutput,
  collectCitations,
  linkifyCitationMarkers,
  resolveCitation,
  splitCitationMarkers,
  toolNameForPart,
} from "@/lib/ai/citations";

const baseCitation = {
  slug: "example-fellowship",
  title: "Example Fellowship",
  organization: "Example Org",
  sourceUrl: "https://example.org/fellowship",
  sourceLabel: "Official page",
};

describe("citation registry", () => {
  it("issues incrementing numeric ids starting at 1", () => {
    const registry = new CitationRegistry();
    const first = registry.add(baseCitation);
    const second = registry.add({
      ...baseCitation,
      slug: "second",
      sourceUrl: "https://example.org/second",
    });
    expect(first.id).toBe("1");
    expect(second.id).toBe("2");
    expect(registry.count).toBe(2);
  });
});

describe("citation marker parsing", () => {
  it("splits text and markers", () => {
    const segments = splitCitationMarkers("Closes soon [1] per the page [12].");
    expect(segments).toEqual([
      { type: "text", text: "Closes soon " },
      { type: "citation", id: "1", raw: "[1]" },
      { type: "text", text: " per the page " },
      { type: "citation", id: "12", raw: "[12]" },
      { type: "text", text: "." },
    ]);
  });

  it("returns a single text segment when no markers exist", () => {
    expect(splitCitationMarkers("No markers here.")).toEqual([
      { type: "text", text: "No markers here." },
    ]);
    expect(splitCitationMarkers("")).toEqual([]);
  });

  it("resolves markers from maps and records", () => {
    const citation = { ...baseCitation, id: "2" };
    const map = new Map([["2", citation]]);
    expect(resolveCitation("[2]", map)).toEqual(citation);
    expect(resolveCitation("2", { "2": citation })).toEqual(citation);
    expect(resolveCitation("[99]", map)).toBeUndefined();
    expect(resolveCitation("[abc]", map)).toBeUndefined();
  });
});

describe("linkifyCitationMarkers", () => {
  it("turns bare markers into internal citation links", () => {
    expect(linkifyCitationMarkers("Closes soon [1] and see [12].")).toBe(
      "Closes soon [1](#opendoor-citation-1) and see [12](#opendoor-citation-12).",
    );
  });

  it("leaves existing markdown links untouched", () => {
    const markdown = "See [1](https://example.org) for details.";
    expect(linkifyCitationMarkers(markdown)).toBe(markdown);
  });

  it("does not rewrite markers inside inline or fenced code", () => {
    const markdown =
      "Use `arr[0]` not [1];\n\n```\nconst x = [2];\n```\n\nDone [3].";
    const result = linkifyCitationMarkers(markdown);
    expect(result).toContain("`arr[0]`");
    expect(result).toContain("const x = [2];");
    expect(result).toContain("[3](#opendoor-citation-3)");
  });
});

describe("collecting citations from tool outputs", () => {
  const output = {
    citations: [
      { ...baseCitation, id: "2" },
      { ...baseCitation, id: "1" },
      { id: "bad", title: "missing fields" },
    ],
  };

  it("validates tool output citations", () => {
    const citations = citationsFromToolOutput(output);
    expect(citations.map((c) => c.id)).toEqual(["2", "1"]);
    expect(citationsFromToolOutput({ error: { code: "X" } })).toEqual([]);
    expect(citationsFromToolOutput(null)).toEqual([]);
  });

  it("collects completed tool citations ordered numerically", () => {
    const message = {
      parts: [
        {
          type: "tool-searchOpportunities",
          state: "output-available",
          output,
        },
        {
          type: "tool-getOpportunity",
          state: "output-available",
          output: { citations: [{ ...baseCitation, id: "1" }] },
        },
        {
          type: "tool-getOpportunity",
          state: "output-error",
          output: { citations: [{ ...baseCitation, id: "9" }] },
        },
      ],
    };
    const citations = collectCitations(message);
    expect(citations.map((c) => c.id)).toEqual(["1", "2"]);
    expect(citationMapForMessage(message).get("2")?.title).toBe(
      "Example Fellowship",
    );
  });

  it("handles dynamic tool parts", () => {
    expect(
      toolNameForPart({ type: "dynamic-tool", toolName: "webResearch" }),
    ).toBe("webResearch");
    expect(toolNameForPart({ type: "tool-saveOpportunity" })).toBe(
      "saveOpportunity",
    );
  });
});
