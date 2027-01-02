import { describe, expect, it } from "vitest";
import { filterChatChain, isFreeModelId } from "@/lib/ai/chat-model";

describe("chat model chain filtering", () => {
  it("recognizes free model ids", () => {
    expect(isFreeModelId("nvidia/nemotron-3.5-super-vl:free")).toBe(true);
    expect(isFreeModelId("openrouter/free")).toBe(true);
    expect(isFreeModelId("openai/gpt-5")).toBe(false);
    expect(isFreeModelId("anthropic/claude:beta")).toBe(false);
  });

  it("drops paid models and duplicates when escalation is off", () => {
    const chain = filterChatChain(
      [
        "nvidia/nemotron-3.5-super-vl:free",
        "openai/gpt-5",
        "nvidia/nemotron-3.5-super-vl:free",
        " openrouter/free ",
      ],
      false,
    );
    expect(chain).toEqual([
      "nvidia/nemotron-3.5-super-vl:free",
      "openrouter/free",
    ]);
  });

  it("keeps non-free models only when escalation is allowed", () => {
    expect(filterChatChain(["openai/gpt-5"], true)).toEqual(["openai/gpt-5"]);
    expect(filterChatChain(["openai/gpt-5"], false)).toEqual([]);
  });
});
