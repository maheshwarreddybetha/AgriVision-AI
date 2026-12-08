import {
  Capacitor,
  registerPlugin,
  type PluginListenerHandle,
} from "@capacitor/core";

export type OfflineSpeechStatus = {
  platform: "android";
  recognitionAvailable: boolean;
  textToSpeechAvailable: boolean;
  language: string;
};

export type OfflineSpeechResult = {
  transcript: string;
  isFinal: boolean;
};

type OfflineSpeechPlugin = {
  getStatus(options: { language: string }): Promise<OfflineSpeechStatus>;
  startRecognition(options: { language: string }): Promise<void>;
  stopRecognition(): Promise<void>;
  speak(options: { text: string; language: string }): Promise<void>;
  stopSpeaking(): Promise<void>;
  addListener(
    eventName: "result",
    listener: (event: OfflineSpeechResult) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: "error",
    listener: (event: { message: string }) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: "recognitionEnded",
    listener: () => void
  ): Promise<PluginListenerHandle>;
};

const offlineSpeechPlugin =
  registerPlugin<OfflineSpeechPlugin>("OfflineSpeech");

export function isAndroidOfflineSpeechAvailable() {
  return Capacitor.getPlatform() === "android";
}

export async function getOfflineSpeechStatus(language: string) {
  if (!isAndroidOfflineSpeechAvailable()) {
    return null;
  }
  return offlineSpeechPlugin.getStatus({ language });
}

export async function startOfflineRecognition(language: string) {
  return offlineSpeechPlugin.startRecognition({ language });
}

export async function stopOfflineRecognition() {
  return offlineSpeechPlugin.stopRecognition();
}

export async function speakOfflineText(text: string, language: string) {
  return offlineSpeechPlugin.speak({ text, language });
}

export async function stopOfflineSpeaking() {
  return offlineSpeechPlugin.stopSpeaking();
}

export function addOfflineSpeechResultListener(
  listener: (event: OfflineSpeechResult) => void
) {
  return offlineSpeechPlugin.addListener("result", listener);
}

export function addOfflineSpeechErrorListener(
  listener: (event: { message: string }) => void
) {
  return offlineSpeechPlugin.addListener("error", listener);
}

export function addOfflineSpeechRecognitionEndedListener(
  listener: () => void
) {
  return offlineSpeechPlugin.addListener("recognitionEnded", listener);
}
