// Audio conversion between Twilio phone audio (μ-law 8 kHz) and Gemini (PCM16 16/24 kHz).

const BIAS = 0x84;
const CLIP = 32635;

// One μ-law byte → one 16-bit PCM sample
export function mulawDecodeSample(u) {
  u = ~u & 0xff;
  let t = ((u & 0x0f) << 3) + BIAS;
  t <<= (u & 0x70) >> 4;
  return u & 0x80 ? BIAS - t : t - BIAS;
}

// One 16-bit PCM sample → one μ-law byte
export function mulawEncodeSample(sample) {
  const sign = (sample >> 8) & 0x80;
  if (sign) sample = -sample;
  if (sample > CLIP) sample = CLIP;
  sample += BIAS;
  let exponent = 7;
  for (let mask = 0x4000; (sample & mask) === 0 && exponent > 0; exponent--, mask >>= 1) {}
  const mantissa = (sample >> (exponent + 3)) & 0x0f;
  return ~(sign | (exponent << 4) | mantissa) & 0xff;
}

export function mulawToPcm16(mulawBuf) {
  const out = new Int16Array(mulawBuf.length);
  for (let i = 0; i < mulawBuf.length; i++) out[i] = mulawDecodeSample(mulawBuf[i]);
  return out;
}

export function pcm16ToMulaw(int16) {
  const out = Buffer.alloc(int16.length);
  for (let i = 0; i < int16.length; i++) out[i] = mulawEncodeSample(int16[i]);
  return out;
}

// 8 kHz → 16 kHz: insert an averaged sample between each pair
export function upsample8kTo16k(int16) {
  const out = new Int16Array(int16.length * 2);
  for (let i = 0; i < int16.length; i++) {
    const cur = int16[i];
    const next = i + 1 < int16.length ? int16[i + 1] : cur;
    out[i * 2] = cur;
    out[i * 2 + 1] = (cur + next) >> 1;
  }
  return out;
}

// 24 kHz → 8 kHz: average every 3 samples, keeping leftovers for the next chunk
export class Downsampler24kTo8k {
  constructor() {
    this.rest = [];
  }
  process(int16) {
    const all = this.rest.length ? Int16Array.from([...this.rest, ...int16]) : int16;
    const outLen = Math.floor(all.length / 3);
    const out = new Int16Array(outLen);
    for (let i = 0; i < outLen; i++) {
      out[i] = Math.round((all[i * 3] + all[i * 3 + 1] + all[i * 3 + 2]) / 3);
    }
    this.rest = Array.from(all.slice(outLen * 3));
    return out;
  }
  reset() {
    this.rest = [];
  }
}

// Buffer (little-endian bytes) ↔ Int16Array
export function bufferToInt16(buf) {
  const out = new Int16Array(Math.floor(buf.length / 2));
  for (let i = 0; i < out.length; i++) out[i] = buf.readInt16LE(i * 2);
  return out;
}

export function int16ToBuffer(int16) {
  return Buffer.from(int16.buffer, int16.byteOffset, int16.byteLength);
}