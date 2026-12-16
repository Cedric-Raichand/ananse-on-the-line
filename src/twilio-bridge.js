import { createAnanseSession } from './gemini-session.js';
import {
  mulawToPcm16,
  pcm16ToMulaw,
  upsample8kTo16k,
  bufferToInt16,
  int16ToBuffer,
  Downsampler24kTo8k,
} from './audio-convert.js';

// Handles one phone call stream (Twilio Media Streams protocol).
export function handleTwilioConnection(ws) {
  console.log('📞 Call stream connected');
  let streamSid = null;
  let ananse = null;
  let ended = false;
  const downsampler = new Downsampler24kTo8k();
  const transcript = { caller: '', ananse: '' };

  const sendToTwilio = (obj) => {
    if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(obj));
  };

  const endCall = () => {
    if (ended) return;
    ended = true;
    ananse?.close();
  };

  const startAnanse = () => {
    createAnanseSession({
      onAudio: (b64) => {
        if (!streamSid) return;
        const pcm24 = bufferToInt16(Buffer.from(b64, 'base64'));
        const pcm8 = downsampler.process(pcm24);
        const mulaw = pcm16ToMulaw(pcm8);
        sendToTwilio({ event: 'media', streamSid, media: { payload: mulaw.toString('base64') } });
      },
      onInterrupted: () => {
        // Caller spoke over Ananse: tell Twilio to drop queued audio
        console.log('✋ Ananse was interrupted');
        if (streamSid) sendToTwilio({ event: 'clear', streamSid });
        downsampler.reset();
      },
      onTranscript: (speaker, text) => {
        transcript[speaker] += text;
      },
      onTurnComplete: () => {
        if (transcript.caller.trim()) console.log(`🗣️  Caller: ${transcript.caller.trim()}`);
        if (transcript.ananse.trim()) console.log(`🕷️  Ananse: ${transcript.ananse.trim()}`);
        transcript.caller = '';
        transcript.ananse = '';
      },
      onClose: () => {
        if (ws.readyState === ws.OPEN) ws.close();
      },
    })
      .then((session) => {
        if (ended) return session.close();
        ananse = session;
        ananse.greet();
      })
      .catch((err) => {
        console.error('Could not start Gemini session:', err.message);
        ws.close();
      });
  };

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    switch (msg.event) {
      case 'start':
        streamSid = msg.start.streamSid;
        console.log(`📞 Call started (stream ${streamSid})`);
        startAnanse();
        break;
      case 'media': {
        if (!ananse) return;
        const mulaw = Buffer.from(msg.media.payload, 'base64');
        const pcm16k = upsample8kTo16k(mulawToPcm16(mulaw));
        ananse.sendAudio(int16ToBuffer(pcm16k).toString('base64'), 16000);
        break;
      }
      case 'stop':
        console.log('📞 Call ended by caller');
        endCall();
        break;
    }
  });

  ws.on('close', () => {
    console.log('📞 Call stream closed');
    endCall();
  });
}