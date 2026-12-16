import { GoogleGenAI, Modality, StartSensitivity, EndSensitivity } from '@google/genai';
import { ANANSE_PROMPT } from './ananse-prompt.js';

// Reusable Gemini Live connection for Ananse (used by the browser test and phone calls).
export async function createAnanseSession(handlers = {}) {
  const { onAudio, onInterrupted, onTurnComplete, onTranscript, onClose, onError } = handlers;

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash-native-audio-preview-12-2025';
  const voice = process.env.GEMINI_VOICE || 'Puck';
  let closedByUs = false;

  const session = await ai.live.connect({
    model,
    config: {
      responseModalities: [Modality.AUDIO],
      systemInstruction: ANANSE_PROMPT,
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      // Less sensitive to background noise, and waits a little longer before deciding you've finished
      realtimeInputConfig: {
        automaticActivityDetection: {
          startOfSpeechSensitivity: StartSensitivity.START_SENSITIVITY_LOW,
          endOfSpeechSensitivity: EndSensitivity.END_SENSITIVITY_LOW,
          prefixPaddingMs: 100,
          silenceDurationMs: 500,
        },
      },
    },
    callbacks: {
      onopen: () => console.log('🕷️  Gemini Live session opened'),
      onmessage: (msg) => {
        const sc = msg.serverContent;
        if (!sc) return;
        if (sc.interrupted) onInterrupted?.();
        for (const part of sc.modelTurn?.parts ?? []) {
          if (part.inlineData?.data) onAudio?.(part.inlineData.data); // base64 PCM16, 24 kHz
        }
        if (sc.inputTranscription?.text) onTranscript?.('caller', sc.inputTranscription.text);
        if (sc.outputTranscription?.text) onTranscript?.('ananse', sc.outputTranscription.text);
        if (sc.turnComplete) onTurnComplete?.();
      },
      onerror: (e) => {
        console.error('❌ Gemini error:', e?.message ?? e);
        onError?.(e);
      },
      onclose: (e) => {
        const who = closedByUs ? 'by us' : 'BY GEMINI (unexpected)';
        console.log(`Gemini session closed ${who} — code: ${e?.code ?? '?'}${e?.reason ? `, reason: ${e.reason}` : ''}`);
        onClose?.(e);
      },
    },
  });

  return {
    sendAudio(pcm16Base64, sampleRate = 16000) {
      session.sendRealtimeInput({
        audio: { data: pcm16Base64, mimeType: `audio/pcm;rate=${sampleRate}` },
      });
    },
    greet() {
      session.sendClientContent({
        turns: [{ role: 'user', parts: [{ text: 'A caller has just connected. Greet them warmly as Kwaku Ananse.' }] }],
        turnComplete: true,
      });
    },
    close() {
      closedByUs = true;
      session.close();
    },
  };
}