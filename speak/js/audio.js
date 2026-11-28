// Microphone volume monitor (Web Audio API, works offline).
// Used for: the level meter, detecting the first word, and measuring pauses.
// It does NOT record or store audio.

const TRIGGER_SEC = 0.15;     // voice must last this long to count as the first word
const PAUSE_MIN_SEC = 1.5;    // silences longer than this are recorded as pauses

export class Mic {
  constructor() {
    this.ctx = null;
    this.stream = null;
    this.mode = 'idle';
    this.noise = [];
    this.threshold = 0.015;
    this.onLevel = null;   // (rms, isVoice) => void
    this.onTrigger = null; // () => void, fires once on first word
  }

  static supported() {
    return !!(navigator.mediaDevices?.getUserMedia && window.AudioContext && window.AudioWorkletNode);
  }

  async open() {
    // Create the context synchronously (inside the user's tap) so Safari allows it to start.
    this.ctx = new AudioContext();
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
    });
    await this.ctx.audioWorklet.addModule(new URL('./recorder-worklet.js', import.meta.url));
    const src = this.ctx.createMediaStreamSource(this.stream);
    const node = new AudioWorkletNode(this.ctx, 'level-processor');
    const mute = this.ctx.createGain();
    mute.gain.value = 0;
    src.connect(node).connect(mute).connect(this.ctx.destination);
    node.port.onmessage = (e) => this._level(e.data);
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    this.chunkSec = 2048 / this.ctx.sampleRate;
  }

  calibrate() { this.mode = 'calibrate'; this.noise = []; }

  arm() {
    this._computeThreshold();
    this.mode = 'armed';
    this.voiceRun = 0;
  }

  // Start the speaking phase now (first word detected elsewhere, or user pressed "Start now").
  begin() {
    if (this.mode === 'recording') return;
    this.mode = 'recording';
    this.silenceRun = 0;
    this.pauses = [];
  }

  _computeThreshold() {
    if (this.noise.length < 5) { this.threshold = 0.015; return; }
    const sorted = [...this.noise].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    this.threshold = Math.min(0.08, Math.max(0.012, median * 3.5));
  }

  _level(rms) {
    const voice = rms > this.threshold;
    this.onLevel?.(rms, voice);

    if (this.mode === 'calibrate') {
      this.noise.push(rms);
      if (this.noise.length > 600) this.noise.shift();
    } else if (this.mode === 'armed') {
      // Learn the noise floor in the first moments if there was no thinking time.
      if (this.noise.length < 10 && !voice) { this.noise.push(rms); if (this.noise.length >= 10) this._computeThreshold(); }
      this.voiceRun = voice ? this.voiceRun + this.chunkSec : 0;
      if (this.voiceRun >= TRIGGER_SEC) { this.begin(); this.onTrigger?.(); }
    } else if (this.mode === 'recording') {
      if (rms < this.threshold * 0.7) {
        this.silenceRun += this.chunkSec;
      } else {
        if (this.silenceRun >= PAUSE_MIN_SEC) this.pauses.push(this.silenceRun);
        this.silenceRun = 0;
      }
    }
  }

  /** Returns the pauses measured during the speaking phase. */
  stop() {
    const pauses = this.mode === 'recording' ? this.pauses : [];
    this.mode = 'idle';
    return pauses;
  }

  close() {
    this.mode = 'idle';
    this.stream?.getTracks().forEach((t) => t.stop());
    this.ctx?.close().catch(() => {});
    this.ctx = this.stream = null;
  }
}
