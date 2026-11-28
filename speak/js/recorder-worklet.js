// Runs on the audio thread. Sends the volume level (RMS) of each ~43 ms block. No audio is stored.
class LevelProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.sum = 0;
    this.n = 0;
  }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    for (let i = 0; i < ch.length; i++) {
      this.sum += ch[i] * ch[i];
      if (++this.n === 2048) {
        this.port.postMessage(Math.sqrt(this.sum / this.n));
        this.sum = 0;
        this.n = 0;
      }
    }
    return true;
  }
}
registerProcessor('level-processor', LevelProcessor);
