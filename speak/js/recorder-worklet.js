// Runs on the audio thread. Forwards raw mono PCM chunks + their RMS level to the main thread.
class RecorderProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buf = new Float32Array(2048);
    this.len = 0;
  }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    for (let i = 0; i < ch.length; i++) {
      this.buf[this.len++] = ch[i];
      if (this.len === this.buf.length) {
        let sum = 0;
        for (let j = 0; j < this.len; j++) sum += this.buf[j] * this.buf[j];
        const out = this.buf.slice(0);
        this.port.postMessage({ pcm: out, rms: Math.sqrt(sum / this.len) }, [out.buffer]);
        this.len = 0;
      }
    }
    return true;
  }
}
registerProcessor('recorder-processor', RecorderProcessor);
