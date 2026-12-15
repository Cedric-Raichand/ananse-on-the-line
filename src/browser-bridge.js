import { createAnanseSession } from './gemini-session.js';

// Connects one browser tab (mic + speakers) to one Ananse session.
export function handleBrowserConnection(ws) {
  console.log('🎧 Browser connected');
  let ananse = null;
  let closed = false;

  const sendJson = (obj) => {
    if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(obj));
  };

  createAnanseSession({
    onAudio: (b64) => {
      if (ws.readyState === ws.OPEN) ws.send(Buffer.from(b64, 'base64')); // binary PCM16 24 kHz
    },
    onInterrupted: () => sendJson({ type: 'interrupted' }),
    onTranscript: (speaker, text) => sendJson({ type: 'transcript', speaker, text }),
    onTurnComplete: () => sendJson({ type: 'turnComplete' }),
    onError: () => sendJson({ type: 'error', message: 'Ananse had a problem. Check the server log.' }),
    onClose: () => {
      if (ws.readyState === ws.OPEN) ws.close();
    },
  })
    .then((session) => {
      if (closed) return session.close();
      ananse = session;
      sendJson({ type: 'ready' });
      ananse.greet();
    })
    .catch((err) => {
      console.error('Could not start Gemini session:', err.message);
      sendJson({ type: 'error', message: err.message });
      ws.close();
    });

  // Mic audio from the browser arrives as binary PCM16 at 16 kHz
  ws.on('message', (data, isBinary) => {
    if (isBinary && ananse) ananse.sendAudio(Buffer.from(data).toString('base64'), 16000);
  });

  ws.on('close', () => {
    closed = true;
    console.log('🎧 Browser disconnected');
    ananse?.close();
  });
}