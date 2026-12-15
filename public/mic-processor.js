// Turns mic audio into 100 ms chunks of 16-bit PCM at 16 kHz.
class MicProcessor extends AudioWorkletProcessor {
    constructor(options) {
    super();
    this.buffer = [];
    // Default 100 ms at 16 kHz; the phone simulator passes 160 (20 ms at 8 kHz)
    this.chunkSize = options?.processorOptions?.chunkSize ?? 1600;
  }

  process(inputs) {
    const input = inputs[0]?.[0];
    if (input) {
      for (let i = 0; i < input.length; i++) this.buffer.push(input[i]);
      while (this.buffer.length >= this.chunkSize) {
        const chunk = this.buffer.splice(0, this.chunkSize);
        const pcm = new Int16Array(chunk.length);
        for (let i = 0; i < chunk.length; i++) {
          const s = Math.max(-1, Math.min(1, chunk[i]));
          pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
        }
        this.port.postMessage(pcm.buffer, [pcm.buffer]);
      }
    }
    return true;
  }
}

registerProcessor('mic-processor', MicProcessor);