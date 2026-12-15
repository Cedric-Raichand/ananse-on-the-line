const startBtn = document.getElementById('start');
const stopBtn = document.getElementById('stop');
const statusEl = document.getElementById('status');
const logEl = document.getElementById('log');

let ws = null;
let micContext = null, micStream = null, micNode = null;
let playContext = null, nextPlayTime = 0, playing = [];
let lastSpeaker = null, lastLine = null;

const setStatus = (text) => (statusEl.textContent = text);

function addLog(speaker, text) {
  if (speaker !== lastSpeaker || !lastLine) {
    lastLine = document.createElement('p');
    lastLine.className = speaker;
    const label = document.createElement('strong');
    label.textContent = speaker === 'ananse' ? 'Ananse: ' : 'You: ';
    lastLine.appendChild(label);
    lastLine.appendChild(document.createTextNode(''));
    logEl.appendChild(lastLine);
    lastSpeaker = speaker;
  }
  lastLine.lastChild.textContent += text;
  logEl.scrollTop = logEl.scrollHeight;
}

// Play Ananse's voice: PCM16 at 24 kHz, queued back to back
function playPcm(arrayBuffer) {
  const int16 = new Int16Array(arrayBuffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) float32[i] = int16[i] / 0x8000;

  const buffer = playContext.createBuffer(1, float32.length, 24000);
  buffer.copyToChannel(float32, 0);
  const src = playContext.createBufferSource();
  src.buffer = buffer;
  src.connect(playContext.destination);

  const startAt = Math.max(playContext.currentTime, nextPlayTime);
  src.start(startAt);
  nextPlayTime = startAt + buffer.duration;
  playing.push(src);
  src.onended = () => (playing = playing.filter((s) => s !== src));
}

// When you interrupt, stop Ananse mid-sentence
function stopPlayback() {
  playing.forEach((s) => { try { s.stop(); } catch {} });
  playing = [];
  nextPlayTime = 0;
}

async function startMic() {
  micStream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
  });
  await micContext.resume(); // make sure it's running
  await micContext.audioWorklet.addModule('mic-processor.js');

  const source = micContext.createMediaStreamSource(micStream);
  micNode = new AudioWorkletNode(micContext, 'mic-processor');

  let chunksSent = 0;
  micNode.port.onmessage = (e) => {
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(e.data);
      chunksSent++;
      if (chunksSent % 50 === 0) console.log(`🎙️ mic chunks sent: ${chunksSent}`);
    }
  };

  // Keep the processor running without playing your own voice back
  const silent = micContext.createGain();
  silent.gain.value = 0;
  source.connect(micNode).connect(silent).connect(micContext.destination);
}

function start() {
  startBtn.disabled = true;
  stopBtn.disabled = false;
  lastSpeaker = null;
  setStatus('Calling Ananse...');

  // Create BOTH audio engines here, on the click, so the browser allows them
  playContext = new AudioContext({ sampleRate: 24000 });
  micContext = new AudioContext({ sampleRate: 16000 });
  nextPlayTime = 0;

  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  ws = new WebSocket(`${proto}://${location.host}/browser`);
  ws.binaryType = 'arraybuffer';

  ws.onmessage = async (event) => {
    if (typeof event.data !== 'string') return playPcm(event.data);
    const msg = JSON.parse(event.data);
    if (msg.type === 'ready') {
      setStatus('🟢 Ananse is on the line. Speak!');
      try {
        await startMic();
      } catch (err) {
        setStatus('Microphone error: ' + err.message);
      }
    } else if (msg.type === 'interrupted') {
      stopPlayback();
    } else if (msg.type === 'transcript') {
      addLog(msg.speaker, msg.text);
    } else if (msg.type === 'error') {
      setStatus('⚠️ ' + msg.message);
    }
  };

  ws.onclose = () => {
    setStatus('Call ended.');
    cleanup();
  };
}

function start() {
  startBtn.disabled = true;
  stopBtn.disabled = false;
  lastSpeaker = null;
  setStatus('Calling Ananse...');

  playContext = new AudioContext({ sampleRate: 24000 });
  nextPlayTime = 0;

  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  ws = new WebSocket(`${proto}://${location.host}/browser`);
  ws.binaryType = 'arraybuffer';

  ws.onmessage = async (event) => {
    if (typeof event.data !== 'string') return playPcm(event.data);
    const msg = JSON.parse(event.data);
    if (msg.type === 'ready') {
      setStatus('🟢 Ananse is on the line. Speak!');
      try {
        await startMic();
      } catch (err) {
        setStatus('Microphone error: ' + err.message);
      }
    } else if (msg.type === 'interrupted') {
      stopPlayback();
    } else if (msg.type === 'transcript') {
      addLog(msg.speaker, msg.text);
    } else if (msg.type === 'error') {
      setStatus('⚠️ ' + msg.message);
    }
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
  micContext?.close().catch(() => {});
  playContext?.close().catch(() => {});
  micNode = micStream = micContext = playContext = null;
  startBtn.disabled = false;
  stopBtn.disabled = true;
}

startBtn.onclick = start;
stopBtn.onclick = () => ws?.close();