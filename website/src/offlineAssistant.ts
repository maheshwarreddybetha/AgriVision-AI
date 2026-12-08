export type OfflineAssistantModelState =
  | "not-configured"
  | "downloading"
  | "ready"
  | "error";

export type OfflineAssistantModelStatus = {
  state: OfflineAssistantModelState;
  modelId: string | null;
  message?: string;
};

export type OfflineAssistantRequest = {
  message: string;
  userLanguage: string;
  farmContext?: unknown;
};

export interface OfflineAssistantRuntime {
  getModelStatus(): Promise<OfflineAssistantModelStatus>;
  generateResponse(request: OfflineAssistantRequest): Promise<string>;
}

let runtime: OfflineAssistantRuntime | null = null;

export function registerOfflineAssistantRuntime(
  nextRuntime: OfflineAssistantRuntime | null
) {
  runtime = nextRuntime;
}

export async function getOfflineAssistantModelStatus(): Promise<OfflineAssistantModelStatus> {
  if (!runtime) {
    return {
      state: "not-configured",
      modelId: null,
      message: "No offline language model has been provisioned.",
    };
  }
  return runtime.getModelStatus();
}

export async function generateOfflineAssistantResponse(
  request: OfflineAssistantRequest
) {
  const status = await getOfflineAssistantModelStatus();
  if (status.state !== "ready") {
    throw new Error(
      status.message || "The offline assistant model is not ready."
    );
  }
  if (!runtime) {
    throw new Error("The offline assistant runtime is not configured.");
  }
  return runtime.generateResponse(request);
}
