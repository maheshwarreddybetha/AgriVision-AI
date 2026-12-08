import assert from "node:assert/strict";
import { test } from "node:test";
import {
  generateOfflineAssistantResponse,
  getOfflineAssistantModelStatus,
  registerOfflineAssistantRuntime,
} from "./offlineAssistant.ts";

test("offline assistant reports missing model assets instead of implying readiness", async () => {
  registerOfflineAssistantRuntime(null);

  assert.deepEqual(await getOfflineAssistantModelStatus(), {
    state: "not-configured",
    modelId: null,
    message: "No offline language model has been provisioned.",
  });
  await assert.rejects(
    generateOfflineAssistantResponse({
      message: "How do I treat leaf spots?",
      userLanguage: "te",
    }),
    /No offline language model has been provisioned/
  );
});

test("offline assistant runtime receives the requested language", async () => {
  let receivedRequest;
  registerOfflineAssistantRuntime({
    getModelStatus: async () => ({ state: "ready", modelId: "test-model" }),
    generateResponse: async (request) => {
      receivedRequest = request;
      return "తెలుగు సలహా";
    },
  });

  assert.equal(
    await generateOfflineAssistantResponse({
      message: "పంటకు సలహా",
      userLanguage: "te",
    }),
    "తెలుగు సలహా"
  );
  assert.equal(receivedRequest.userLanguage, "te");

  registerOfflineAssistantRuntime(null);
});
