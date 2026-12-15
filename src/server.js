import 'dotenv/config';
import express from 'express';

const app = express();
const PORT = process.env.PORT || 3000;

// Health check: confirms the server is running
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'ananse-on-the-line',
    geminiKeyLoaded: Boolean(process.env.GEMINI_API_KEY),
  });
});

app.listen(PORT, () => {
  console.log(`🕷️  Ananse server running on http://localhost:${PORT}`);
});