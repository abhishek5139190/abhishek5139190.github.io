// Microphone capture, voice-activity detection (first word + pauses) and 16 kHz conversion.
// Works offline: uses only the Web Audio API.

const PREROLL_SEC = 0.5;      // keep this much audio before the detected first word
const TRIGGER_SEC = 0.15;     // voice must last this long to count as the first word
const PAUSE_MIN_SEC = 1.5;    // silences longer than this are recorded as pauses

export class Mic {
  constructor() {
    this.ctx = null;
    this.stream = null;
    this.node = null;
    this.mode = 'idle';
    this.noise = [];
    this.threshold = 0.015;
    this.onLevel = null;  // (rms, isVoice) => void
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
    this.node = new AudioWorkletNode(this.ctx, 'recorder-processor', { numberOfInputs: 1, numberOfOutputs: 1 });
    const mute = this.ctx.createGain();
    mute.gain.value = 0;
    src.connect(this.node).connect(mute).connect(this.ctx.destination);
    this.node.port.onmessage = (e) => this._chunk(e.data);
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    this.sampleRate = this.ctx.sampleRate;
    this.chunkSec = 2048 / this.sampleRate;
  }

  calibrate() { this.mode = 'calibrate'; this.noise = []; }

  arm() {
    this._computeThreshold();
    this.mode = 'armed';
    this.preroll = [];
    this.voiceRun = 0;
    this.chunks = [];
  }

  // Manual start (user pressed "Start now") — skips waiting for voice.
  forceStart() {
    if (this.mode !== 'armed') return;
    this._startRecording();
  }

  _computeThreshold() {
    if (this.noise.length < 5) { this.threshold = 0.015; return; }
    const sorted = [...this.noise].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    this.threshold = Math.min(0.08, Math.max(0.012, median * 3.5));
  }

  _startRecording() {
    this.mode = 'recording';
    this.chunks = [...this.preroll];
    this.preroll = [];
    this.recStart = performance.now();
    this.silenceRun = 0;
    this.pauses = [];
    this.voicedSec = 0;
    this.onTrigger?.();
  }

  _chunk({ pcm, rms }) {
    const voice = rms > this.threshold;
    this.onLevel?.(rms, voice, this.threshold);

    if (this.mode === 'calibrate') {
      this.noise.push(rms);
      if (this.noise.length > 600) this.noise.shift();
    } else if (this.mode === 'armed') {
      this.preroll.push(pcm);
      const maxPre = Math.ceil(PREROLL_SEC / this.chunkSec);
      if (this.preroll.length > maxPre) this.preroll.shift();
      // Collect noise floor during the first moments if no thinking time was given.
      if (this.noise.length < 10 && !voice) { this.noise.push(rms); if (this.noise.length >= 10) this._computeThreshold(); }
      this.voiceRun = voice ? this.voiceRun + this.chunkSec : 0;
      if (this.voiceRun >= TRIGGER_SEC) this._startRecording();
    } else if (this.mode === 'recording') {
      this.chunks.push(pcm);
      const quiet = rms < this.threshold * 0.7;
      if (quiet) {
        this.silenceRun += this.chunkSec;
      } else {
        if (this.silenceRun >= PAUSE_MIN_SEC) this.pauses.push(this.silenceRun);
        this.silenceRun = 0;
        this.voicedSec += this.chunkSec;
      }
    }
  }

  /** Stops recording and returns 16 kHz mono audio + stats. */
  async stop() {
    const wasRecording = this.mode === 'recording';
    this.mode = 'idle';
    if (!wasRecording) return null;
    const speakSec = (performance.now() - this.recStart) / 1000;
    const total = this.chunks.reduce((n, c) => n + c.length, 0);
    const merged = new Float32Array(total);
    let off = 0;
    for (const c of this.chunks) { merged.set(c, off); off += c.length; }
    this.chunks = [];
    const audio = await resampleTo16k(merged, this.sampleRate);
    return { audio, speakSec, pauses: this.pauses, voicedSec: this.voicedSec };
  }

  close() {
    this.mode = 'idle';
    this.stream?.getTracks().forEach((t) => t.stop());
    this.ctx?.close().catch(() => {});
    this.ctx = this.stream = this.node = null;
  }
}

async function resampleTo16k(pcm, rate) {
  if (rate === 16000) return pcm;
  const len = Math.ceil((pcm.length * 16000) / rate);
  const off = new OfflineAudioContext(1, len, 16000);
  const buf = off.createBuffer(1, pcm.length, rate);
  buf.copyToChannel(pcm, 0);
  const src = off.createBufferSource();
  src.buffer = buf;
  src.connect(off.destination);
  src.start();
  const out = await off.startRendering();
  return out.getChannelData(0);
}
