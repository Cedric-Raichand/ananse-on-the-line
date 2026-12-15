// Simulates Twilio Media Streams from the browser so the phone path can be tested without Twilio.
const startBtn = document.getElementById('start');
const stopBtn = document.getElementById('stop');
const statusEl = document.getElementById('status');
const STREAM_SID = 'SIMULATED_STREAM';

let ws = null, ctx = null, micStream = null, micNode = null;
let nextPlayTime = 0, playing = [];

const setStatus = (t) => (statusEl.textContent = t);
const send = (obj) => {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj));
};

// μ-law (G.711), same maths as the server
function mulawEncode(sample) {
  const sign = (sample >> 8) & 0x80;
  if (sign) sample = -sample;
  if (sample > 32635) sample = 32635;
  sample += 0x84;
  let exponent = 7;
  for (let mask = 0x4000; (sample & mask) === 0 && exponent > 0; exponent--, mask >>= 1) {}
  const mantissa = (sample >> (exponent + 3)) & 0x0f;
  return ~(sign | (exponent << 4) | mantissa) & 0xff;
}

function mulawDecode(u) {
  u = ~u & 0xff;
  let t = ((u & 0x0f) << 3) + 0x84;
  t <<= (u & 0x70) >> 4;
  return u & 0x80 ? 0x84 - t : t - 0x84;
}

function toBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}

function fromBase64(b64) {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

// Play μ-law 8 kHz audio from the server
function play(mulawBytes) {
  if (!ctx) return;
  const f32 = new Float32Array(mulawBytes.length);
  for (let i = 0; i < mulawBytes.length; i++) f32[i] = mulawDecode(mulawBytes[i]) / 32768;

  const buffer = ctx.createBuffer(1, f32.length, 8000);
  buffer.copyToChannel(f32, 0);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.connect(ctx.destination);

  const cushion = 0.15;
  const startAt = nextPlayTime < ctx.currentTime ? ctx.currentTime + cushion : nextPlayTime;
  src.start(startAt);
  nextPlayTime = startAt + buffer.duration;
  playing.push(src);
  src.onended = () => (playing = playing.filter((s) => s !== src));
}

function stopPlayback() {
  playing.forEach((s) => { try { s.stop(); } catch {} });
  playing = [];
  nextPlayTime = 0;
}

async function startMic() {
  micStream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
  });
  await ctx.audioWorklet.addModule('mic-processor.js');
  const source = ctx.createMediaStreamSource(micStream);
  micNode = new AudioWorkletNode(ctx, 'mic-processor', { processorOptions: { chunkSize: 160 } });

  micNode.port.onmessage = (e) => {
    const pcm = new Int16Array(e.data);
    const mu = new Uint8Array(pcm.length);
    for (let i = 0; i < pcm.length; i++) mu[i] = mulawEncode(pcm[i]);
    send({ event: 'media', streamSid: STREAM_SID, media: { payload: toBase64(mu) } });
  };

  const silent = ctx.createGain();
  silent.gain.value = 0;
  source.connect(micNode).connect(silent).connect(ctx.destination);
}

function start() {
  startBtn.disabled = true;
  stopBtn.disabled = false;
  setStatus('Dialling Ananse...');

  ctx = new AudioContext({ sampleRate: 8000 }); // phone quality
  nextPlayTime = 0;

  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  ws = new WebSocket(`${proto}://${location.host}/twilio/media`);

  ws.onopen = async () => {
    send({ event: 'connected', protocol: 'Call', version: '1.0.0' });
    send({
      event: 'start',
      streamSid: STREAM_SID,
      start: {
        streamSid: STREAM_SID,
        callSid: 'SIMULATED_CALL',
        mediaFormat: { encoding: 'audio/x-mulaw', sampleRate: 8000, channels: 1 },
      },
    });
    setStatus('🟢 Connected (phone quality). Speak!');
    try {
      await ctx.resume();
      await startMic();
    } catch (err) {
      setStatus('Microphone error: ' + err.message);
      console.error(err);
    }
  };

  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.event === 'media') play(fromBase64(msg.media.payload));
    else if (msg.event === 'clear') stopPlayback();
  };

  ws.onclose = () => {
    setStatus('Call ended.');
    cleanup();
  };
}

function cleanup() {
  stopPlayback();
  micNode?.disconnect();
  micStream?.getTracks().forEach((t) => t.stop());
  ctx?.close().catch(() => {});
  micNode = micStream = ctx = null;
  startBtn.disabled = false;
  stopBtn.disabled = true;
}

startBtn.onclick = start;
stopBtn.onclick = () => {
  send({ event: 'stop', streamSid: STREAM_SID });
  ws?.close();
};