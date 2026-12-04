import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createLangChainAgentFromModel } from "../../src/agent/langchain-agent.js";
import type { AgentPrompts, ChatModel } from "../../src/types/index.js";

function fakeModel(
  onInvoke: (prompt: string) => string,
): ChatModel & { prompts: string[] } {
  const prompts: string[] = [];
  return {
    prompts,
    async invoke(input) {
      prompts.push(input);
      return { content: onInvoke(input) };
    },
  };
}

describe("LangChain agent", () => {
  it("uses deployment-specific prompts", async () => {
    const prompts: AgentPrompts = {
      system: "You are a clinic assistant.",
      greeting: "Greet the patient.",
      emptyMessageReply: "Please describe your concern.",
      task: (message, context) =>
        `Clinic context: ${context ?? "none"}\nQuestion: ${message}`,
    };
    const model = fakeModel((prompt) => {
      assert.match(prompt, /clinic assistant/i);
      if (prompt.includes("Question:")) {
        assert.match(prompt, /What are your hours/i);
      }
      return "The clinic is open today.";
    });
    const agent = createLangChainAgentFromModel(model, undefined, prompts);

    assert.equal(
      await agent.replyToMessage("What are your hours?"),
      "The clinic is open today.",
    );
    assert.equal(await agent.sendInitialMessage(), "The clinic is open today.");
  });

  it("uses retrieved chunks for context-based responses", async () => {
    const model = fakeModel((prompt) => {
      assert.match(prompt, /when document context is provided/i);
      assert.match(prompt, /answer only from that context/i);
      assert.match(prompt, /Returns are accepted within thirty days/);
      assert.match(prompt, /What is the return policy/);
      return "Returns are accepted within thirty days.";
    });
    const agent = createLangChainAgentFromModel(model, {
      async retrieve() {
        return [
          {
            content: "Returns are accepted within thirty days.",
            sourcePath: "knowledge.txt",
            chunkIndex: 0,
            similarity: 0.95,
            startOffset: 0,
            endOffset: 42,
          },
        ];
      },
    });

    assert.equal(
      await agent.replyToMessage("What is the return policy?"),
      "Returns are accepted within thirty days.",
    );
  });

  it("uses general routing when retrieval has no matches", async () => {
    const model = fakeModel((prompt) => {
      assert.match(prompt, /general answer/i);
      return "This is a general answer and is not based on the configured document.";
    });
    const agent = createLangChainAgentFromModel(model, {
      async retrieve() {
        return [];
      },
    });

    const response = await agent.replyToMessage("What is the shipping policy?");
    assert.match(response, /general/i);
    assert.equal(model.prompts.length, 1);
  });

  it("uses general routing when the retriever filters low-relevance chunks", async () => {
    const model = fakeModel((prompt) => {
      assert.match(prompt, /not based on the configured document/i);
      assert.doesNotMatch(prompt, /Low-confidence document text/);
      return "This is a general answer and is not based on the configured document.";
    });
    const agent = createLangChainAgentFromModel(model, {
      async retrieve() {
        const lowRelevanceChunks = [
          {
            content: "Low-confidence document text.",
            sourcePath: "knowledge.txt",
            chunkIndex: 0,
            similarity: 0.1,
            startOffset: 0,
            endOffset: 30,
          },
        ];

        return lowRelevanceChunks.filter((chunk) => chunk.similarity >= 0.9);
      },
    });

    const response = await agent.replyToMessage("What is the shipping policy?");

    assert.match(response, /general/i);
  });

  it("does not retrieve or invoke the model for empty input", async () => {
    let retrievalCalled = false;
    const model = fakeModel(() => {
      throw new Error("model should not run");
    });
    const agent = createLangChainAgentFromModel(model, {
      async retrieve() {
        retrievalCalled = true;
        return [];
      },
    });

    assert.equal(
      await agent.replyToMessage(" \t\n"),
      "Please send a message so I can help.",
    );
    assert.equal(retrievalCalled, false);
    assert.equal(model.prompts.length, 0);
  });

  it("sends a greeting through the model", async () => {
    const model = fakeModel((prompt) => {
      assert.match(prompt, /greeting/i);
      return "Hello! How can I help?";
    });
    const agent = createLangChainAgentFromModel(model);

    assert.equal(await agent.sendInitialMessage(), "Hello! How can I help?");
  });

  it("propagates provider failures to the transport boundary", async () => {
    const agent = createLangChainAgentFromModel({
      async invoke() {
        throw new Error("provider failed");
      },
    });

    await assert.rejects(
      agent.replyToMessage("What is the return policy?"),
      /provider failed/,
    );
  });

  it("propagates retrieval failures to the transport boundary", async () => {
    const agent = createLangChainAgentFromModel(
      fakeModel(() => "unused"),
      {
        async retrieve() {
          throw new Error("retrieval failed");
        },
      },
    );

    await assert.rejects(
      agent.replyToMessage("What is the return policy?"),
      /retrieval failed/,
    );
  });

  it("starts each message with independent state", async () => {
    const model = fakeModel((prompt) => prompt);
    const agent = createLangChainAgentFromModel(model, {
      async retrieve(query) {
        return [
          {
            content: `Context for ${query}`,
            sourcePath: "knowledge.txt",
            chunkIndex: 0,
            similarity: 0.9,
            startOffset: 0,
            endOffset: query.length,
          },
        ];
      },
    });

    await agent.replyToMessage("first question");
    await agent.replyToMessage("second question");

    assert.doesNotMatch(model.prompts[1] ?? "", /first question/);
    assert.match(model.prompts[1] ?? "", /second question/);
  });
});
