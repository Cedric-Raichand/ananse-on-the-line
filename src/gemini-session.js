import { GoogleGenAI, Modality } from '@google/genai';
import { ANANSE_PROMPT } from './ananse-prompt.js';

// Reusable Gemini Live connection for Ananse (used by the browser test now, Twilio later).
export async function createAnanseSession(handlers = {}) {
  const { onAudio, onInterrupted, onTurnComplete, onTranscript, onClose, onError } = handlers;

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash-native-audio-preview-12-2025';
  const voice = process.env.GEMINI_VOICE || 'Puck';

  const session = await ai.live.connect({
    model,
    config: {
      responseModalities: [Modality.AUDIO],
      systemInstruction: ANANSE_PROMPT,
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
      inputAudioTranscription: {},
      outputAudioTranscription: {},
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
        console.error('Gemini error:', e?.message ?? e);
        onError?.(e);
      },
      onclose: (e) => {
        console.log('Gemini session closed', e?.reason ? `: ${e.reason}` : '');
        onClose?.(e);
      },
    },
  });

  return {
    // Send caller audio: base64 PCM16 mono
    sendAudio(pcm16Base64, sampleRate = 16000) {
      session.sendRealtimeInput({
        audio: { data: pcm16Base64, mimeType: `audio/pcm;rate=${sampleRate}` },
      });
    },
    // Make Ananse speak first when a call starts
    greet() {
      session.sendClientContent({
        turns: [{ role: 'user', parts: [{ text: 'A caller has just connected. Greet them warmly as Kwaku Ananse.' }] }],
        turnComplete: true,
      });
    },
    close() {
      session.close();
    },
  };
}