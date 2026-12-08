package com.agrivision.ai;

import android.Manifest;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.ArrayList;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@CapacitorPlugin(
    name = "OfflineSpeech",
    permissions = {
        @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO })
    }
)
public class OfflineSpeechPlugin extends Plugin {
    private SpeechRecognizer speechRecognizer;
    private TextToSpeech textToSpeech;
    private boolean textToSpeechReady;

    @Override
    public void load() {
        textToSpeech = new TextToSpeech(getContext(), status -> {
            textToSpeechReady = status == TextToSpeech.SUCCESS;
            if (textToSpeechReady) {
                textToSpeech.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override
                    public void onStart(String utteranceId) {}

                    @Override
                    public void onDone(String utteranceId) {
                        notifyListeners("speechFinished", new JSObject());
                    }

                    @Override
                    public void onError(String utteranceId) {
                        notifyListeners("error", errorEvent("Offline speech playback failed."));
                    }
                });
            }
        });
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        String language = call.getString("language", "en-IN");
        JSObject result = new JSObject();
        result.put("platform", "android");
        result.put(
            "recognitionAvailable",
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
                && SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext())
        );
        result.put("textToSpeechAvailable", hasOfflineVoice(localeFor(language)));
        result.put("language", language);
        call.resolve(result);
    }

    @PluginMethod
    public void startRecognition(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S
            || !SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext())) {
            call.reject("Android on-device speech recognition is unavailable. Install an offline speech pack.");
            return;
        }
        requestPermissionForAlias("microphone", call, "startRecognitionWithPermission");
    }

    @PermissionCallback
    private void startRecognitionWithPermission(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            call.reject("Microphone permission is required for offline speech recognition.");
            return;
        }

        String language = call.getString("language", "en-IN");
        try {
            releaseSpeechRecognizer();
            speechRecognizer = SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext());
            speechRecognizer.setRecognitionListener(new RecognitionListener() {
                @Override
                public void onReadyForSpeech(Bundle params) {}

                @Override
                public void onBeginningOfSpeech() {}

                @Override
                public void onRmsChanged(float rmsdB) {}

                @Override
                public void onBufferReceived(byte[] buffer) {}

                @Override
                public void onEndOfSpeech() {
                    notifyListeners("recognitionEnded", new JSObject());
                }

                @Override
                public void onError(int error) {
                    notifyListeners("error", errorEvent(recognitionErrorMessage(error)));
                    notifyListeners("recognitionEnded", new JSObject());
                }

                @Override
                public void onResults(Bundle results) {
                    publishRecognitionResults(results, true);
                    notifyListeners("recognitionEnded", new JSObject());
                }

                @Override
                public void onPartialResults(Bundle partialResults) {
                    publishRecognitionResults(partialResults, false);
                }

                @Override
                public void onEvent(int eventType, Bundle params) {}
            });

            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, language);
            intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
            intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
            speechRecognizer.startListening(intent);
            call.resolve();
        } catch (RuntimeException error) {
            releaseSpeechRecognizer();
            call.reject("Could not start Android on-device speech recognition.", error);
        }
    }

    @PluginMethod
    public void stopRecognition(PluginCall call) {
        if (speechRecognizer != null) {
            speechRecognizer.stopListening();
        }
        call.resolve();
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text");
        String language = call.getString("language", "en-IN");
        if (text == null || text.trim().isEmpty()) {
            call.reject("Text is required for speech playback.");
            return;
        }
        if (!textToSpeechReady || textToSpeech == null) {
            call.reject("Android text-to-speech is not ready.");
            return;
        }

        Voice voice = findOfflineVoice(localeFor(language));
        if (voice == null) {
            call.reject("No offline text-to-speech voice is installed for " + language + ".");
            return;
        }

        textToSpeech.setVoice(voice);
        int result = textToSpeech.speak(
            text,
            TextToSpeech.QUEUE_FLUSH,
            new Bundle(),
            UUID.randomUUID().toString()
        );
        if (result == TextToSpeech.ERROR) {
            call.reject("Android could not start offline text-to-speech.");
            return;
        }
        call.resolve();
    }

    @PluginMethod
    public void stopSpeaking(PluginCall call) {
        if (textToSpeech != null) {
            textToSpeech.stop();
        }
        call.resolve();
    }

    private void publishRecognitionResults(Bundle results, boolean isFinal) {
        ArrayList<String> matches = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        if (matches == null || matches.isEmpty()) {
            return;
        }
        JSObject event = new JSObject();
        event.put("transcript", matches.get(0));
        event.put("isFinal", isFinal);
        notifyListeners("result", event);
    }

    private JSObject errorEvent(String message) {
        JSObject event = new JSObject();
        event.put("message", message);
        return event;
    }

    private String recognitionErrorMessage(int error) {
        if (error == SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED
            || error == SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE) {
            return "The selected offline speech language pack is not installed.";
        }
        return "Offline speech recognition stopped (error " + error + ").";
    }

    private Locale localeFor(String languageTag) {
        return Locale.forLanguageTag(languageTag == null || languageTag.isEmpty() ? "en-IN" : languageTag);
    }

    private boolean hasOfflineVoice(Locale locale) {
        return findOfflineVoice(locale) != null;
    }

    private Voice findOfflineVoice(Locale locale) {
        if (!textToSpeechReady || textToSpeech == null || textToSpeech.getVoices() == null) {
            return null;
        }
        Set<Voice> voices = textToSpeech.getVoices();
        for (Voice voice : voices) {
            if (voice.getLocale().getLanguage().equalsIgnoreCase(locale.getLanguage())
                && !voice.isNetworkConnectionRequired()) {
                return voice;
            }
        }
        return null;
    }

    private void releaseSpeechRecognizer() {
        if (speechRecognizer != null) {
            speechRecognizer.cancel();
            speechRecognizer.destroy();
            speechRecognizer = null;
        }
    }
}
