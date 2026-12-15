import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer } from 'ws';
import { handleBrowserConnection } from './browser-bridge.js';
import { handleTwilioConnection } from './twilio-bridge.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, '..', 'public')));

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'ananse-on-the-line',
    geminiKeyLoaded: Boolean(process.env.GEMINI_API_KEY),
  });
});

// Twilio calls this when someone dials the number: connect the call audio to our stream
app.post('/twilio/voice', (req, res) => {
  const host = process.env.PUBLIC_HOST || req.headers.host;
  res.type('text/xml').send(
    `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Connect>
    <Stream url="wss://${host}/twilio/media" />
  </Connect>
</Response>`
  );
});

const server = app.listen(PORT, () => {
  console.log(`🕷️  Ananse server running on http://localhost:${PORT}`);
});

// Two WebSocket endpoints on the same server
const browserWss = new WebSocketServer({ noServer: true });
const twilioWss = new WebSocketServer({ noServer: true });
browserWss.on('connection', handleBrowserConnection);
twilioWss.on('connection', handleTwilioConnection);

server.on('upgrade', (req, socket, head) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  if (pathname === '/browser') {
    browserWss.handleUpgrade(req, socket, head, (ws) => browserWss.emit('connection', ws, req));
  } else if (pathname === '/twilio/media') {
    twilioWss.handleUpgrade(req, socket, head, (ws) => twilioWss.emit('connection', ws, req));
  } else {
    socket.destroy();
  }
});