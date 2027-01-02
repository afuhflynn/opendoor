import { describe, expect, it } from "vitest";
import {
  estimateRequestTokens,
  latestUserMessage,
  latestUserText,
  validateChatRequest,
} from "@/lib/ai/chat-request";
import {
  CHAT_MAX_MESSAGE_CHARS,
  CHAT_MAX_TOTAL_CHARS,
} from "@/lib/contracts/research";

function userMessage(text: string, id = "u1") {
  return { id, role: "user", parts: [{ type: "text", text }] };
}

describe("validateChatRequest", () => {
  it("accepts a well-formed body", () => {
    const result = validateChatRequest({
      id: "thread-1",
      messages: [userMessage("Find fellowships in Cameroon")],
    });
    expect(result.ok).toBe(true);
  });

  it("rejects non-object bodies", () => {
    expect(validateChatRequest("nope").ok).toBe(false);
    expect(validateChatRequest(null).ok).toBe(false);
  });

  it("requires at least one message and an id", () => {
    expect(validateChatRequest({ id: "t", messages: [] }).ok).toBe(false);
    expect(
      validateChatRequest({ id: "", messages: [userMessage("hi")] }).ok,
    ).toBe(false);
  });

  it("rejects oversized single messages", () => {
    const result = validateChatRequest({
      id: "t",
      messages: [userMessage("a".repeat(CHAT_MAX_MESSAGE_CHARS + 1))],
    });
    expect(result.ok).toBe(false);
  });

  it("rejects oversized total bodies", () => {
    const result = validateChatRequest({
      id: "t",
      messages: [
        userMessage(
          "a".repeat(
            Math.min(CHAT_MAX_TOTAL_CHARS + 10, CHAT_MAX_MESSAGE_CHARS),
          ),
        ),
      ],
      padding: "x".repeat(CHAT_MAX_TOTAL_CHARS),
    });
    expect(result.ok).toBe(false);
  });

  it("rejects malformed parts and roles", () => {
    expect(
      validateChatRequest({
        id: "t",
        messages: [{ id: "u1", role: "user", parts: [{ type: "text" }] }],
      }).ok,
    ).toBe(false);
    expect(
      validateChatRequest({
        id: "t",
        messages: [{ id: "u1", role: "tool", parts: [] }],
      }).ok,
    ).toBe(false);
  });
});

describe("latest user turn extraction", () => {
  it("returns the latest user text", () => {
    const messages = [
      userMessage("old", "u1"),
      { id: "a1", role: "assistant", parts: [{ type: "text", text: "hi" }] },
      userMessage("What closes soon?", "u2"),
    ];
    expect(latestUserText(messages)).toBe("What closes soon?");
    expect(latestUserMessage(messages)?.id).toBe("u2");
  });

  it("returns undefined for approval continuations", () => {
    const messages = [
      userMessage("save it", "u1"),
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-saveOpportunity",
            toolCallId: "call-1",
            state: "approval-responded",
            approval: { id: "appr-1", approved: true },
          },
        ],
      },
    ];
    expect(latestUserMessage(messages)).toBeNull();
    expect(latestUserText(messages)).toBeUndefined();
    expect(estimateRequestTokens(undefined)).toBe(1);
  });

  it("clamps token estimates", () => {
    expect(estimateRequestTokens("hello")).toBe(2);
    expect(estimateRequestTokens("x".repeat(100_000))).toBe(8_000);
  });
});
