import type { UIMessage } from "ai";
import { describe, expect, it } from "vitest";
import {
  decodePersistedMessages,
  decodePersistedPart,
  encodePersistedMessage,
  encodePersistedMessages,
  encodePersistedPart,
} from "@/lib/ai/message-codec";

describe("persisted part encoding", () => {
  it("round-trips text parts", () => {
    expect(encodePersistedPart({ type: "text", text: "Hello" })).toEqual({
      type: "text",
      text: "Hello",
    });
  });

  it("round-trips tool parts with input, output and approval", () => {
    const encoded = encodePersistedPart({
      type: "tool-saveOpportunity",
      toolCallId: "call-1",
      state: "output-available",
      input: { slug: "example" },
      output: { saved: true },
    });
    expect(encoded).toMatchObject({
      type: "tool-saveOpportunity",
      toolCallId: "call-1",
      toolName: "saveOpportunity",
      state: "output-available",
      inputJson: JSON.stringify({ slug: "example" }),
      outputJson: JSON.stringify({ saved: true }),
    });
  });

  it("persists dynamic tool names and approvals", () => {
    const encoded = encodePersistedPart({
      type: "dynamic-tool",
      toolCallId: "call-2",
      toolName: "webResearch",
      state: "approval-requested",
      approval: { id: "approval-1" },
    });
    expect(encoded).toMatchObject({
      type: "dynamic-tool",
      toolName: "webResearch",
      approvalJson: JSON.stringify({ id: "approval-1" }),
    });
  });

  it("skips unsupported parts and malformed inputs", () => {
    expect(encodePersistedPart({ type: "reasoning", text: "x" })).toBeNull();
    expect(encodePersistedPart({ type: "text" })).toBeNull();
    expect(
      encodePersistedPart({ type: "tool-x", state: "input-available" }),
    ).toBeNull();
    expect(encodePersistedPart(null)).toBeNull();
  });
});

describe("message encode/decode", () => {
  const uiMessage: UIMessage = {
    id: "msg-1",
    role: "assistant",
    parts: [
      { type: "step-start" },
      { type: "text", text: "Check this.", state: "done" },
      {
        type: "tool-searchOpportunities",
        toolCallId: "call-1",
        state: "output-available",
        input: { query: "fellowship" },
        output: { count: 1, results: [] },
      },
    ],
  };

  it("encodes only persistable messages", () => {
    const encoded = encodePersistedMessage(uiMessage);
    expect(encoded).not.toBeNull();
    expect(encoded?.clientId).toBe("msg-1");
    expect(encoded?.role).toBe("assistant");
    expect(encoded?.parts).toHaveLength(3);
    expect(
      encodePersistedMessage({ id: " ", role: "user", parts: [] }),
    ).toBeNull();
    expect(encodePersistedMessages([uiMessage])).toHaveLength(1);
  });

  it("decodes rows back into UIMessage parts", () => {
    const encoded = encodePersistedMessage(uiMessage);
    if (!encoded) throw new Error("expected encoding");
    const decoded = decodePersistedMessages([{ _id: "row-1", ...encoded }]);
    expect(decoded).toHaveLength(1);
    expect(decoded[0].id).toBe("msg-1");
    expect(decoded[0].role).toBe("assistant");
    expect(decoded[0].parts).toHaveLength(3);
    const toolPart = decoded[0].parts[2] as {
      type: string;
      state?: string;
      input?: unknown;
      output?: unknown;
    };
    expect(toolPart.type).toBe("tool-searchOpportunities");
    expect(toolPart.state).toBe("output-available");
    expect(toolPart.input).toEqual({ query: "fellowship" });
    expect(toolPart.output).toEqual({ count: 1, results: [] });
  });

  it("falls back from approval states without an approval object", () => {
    const decoded = decodePersistedPart({
      type: "tool-saveOpportunity",
      toolCallId: "call-3",
      toolName: "saveOpportunity",
      state: "approval-requested",
      inputJson: JSON.stringify({ slug: "x" }),
    }) as { state?: string } | null;
    expect(decoded?.state).toBe("input-available");
  });

  it("drops malformed rows and parts", () => {
    const decoded = decodePersistedMessages([
      { _id: "row-1", clientId: "m1", role: "user", parts: [{ type: "text" }] },
      { _id: "row-2", role: "user", parts: [{ type: "text", text: "ok" }] },
    ]);
    expect(decoded).toHaveLength(1);
    expect(decoded[0].id).toBe("row-2");
  });
});
