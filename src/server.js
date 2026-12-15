import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer } from 'ws';
import { handleBrowserConnection } from './browser-bridge.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

// Serve the local test page
app.use(express.static(path.join(__dirname, '..', 'public')));

// Health check: confirms the server is running
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'ananse-on-the-line',
    geminiKeyLoaded: Boolean(process.env.GEMINI_API_KEY),
  });
});

const server = app.listen(PORT, () => {
  console.log(`🕷️  Ananse server running on http://localhost:${PORT}`);
});

// WebSocket for the browser test page
const browserWss = new WebSocketServer({ server, path: '/browser' });
browserWss.on('connection', handleBrowserConnection);