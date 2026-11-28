// Speech-to-text using ONLY the browser's built-in Web Speech API.
// No libraries, no downloads, no API keys.
// Note: where the browser supports on-device recognition (recent Chrome), we ask for it,
// so it works offline. Otherwise the browser uses its own built-in service.

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
export const LANG = 'en-IN';

export function sttSupported() { return !!SR; }

// 'available' | 'downloadable' | 'downloading' | 'unavailable' | 'unknown'
export async function onDeviceStatus() {
  if (!SR || typeof SR.available !== 'function') return 'unknown';
  try { return await SR.available({ langs: [LANG], processLocally: true }); } catch { return 'unknown'; }
}

// Asks the browser to fetch its own offline speech pack (handled by the browser, not this site).
export async function installOnDevice() {
  if (!SR || typeof SR.install !== 'function') return false;
  try { return await SR.install({ langs: [LANG], processLocally: true }); } catch { return false; }
}

const FATAL = ['not-allowed', 'service-not-allowed', 'network', 'language-not-supported', 'audio-capture'];

export class Transcriber {
  constructor({ local = false, onText, onFirstWord, onError } = {}) {
    this.local = local;
    this.onText = onText;
    this.onFirstWord = onFirstWord;
    this.onError = onError;
    this.finals = [];
    this.interim = '';
    this.active = false;
    this.heard = false;
    this.error = null;
  }

  get text() { return [...this.finals, this.interim].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim(); }

  start() {
    if (!SR) return;
    this.active = true;
    this.error = null;
    this._spawn();
  }

  // Chrome ends continuous recognition after silence or ~1 minute, so restart until stopped.
  _spawn() {
    const r = new SR();
    r.lang = LANG;
    r.continuous = true;
    r.interimResults = true;
    r.maxAlternatives = 1;
    if (this.local && 'processLocally' in r) r.processLocally = true;

    r.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) this.finals.push(res[0].transcript.trim());
        else interim += res[0].transcript;
      }
      this.interim = interim.trim();
      if (!this.heard && this.text) { this.heard = true; this.onFirstWord?.(); }
      this.onText?.(this.text);
    };
    r.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      if (FATAL.includes(e.error)) this.error = e.error;
      this.onError?.(e.error);
    };
    r.onend = () => {
      if (this.interim) { this.finals.push(this.interim); this.interim = ''; }
      if (this.active && !this.error) {
        try { this._spawn(); } catch { this._done?.(); }
      } else {
        this._done?.();
      }
    };
    this.rec = r;
    r.start();
  }

  // Restart after a recoverable problem (e.g. mic was busy).
  retry() { this.error = null; if (this.active) { try { this._spawn(); } catch { /* ignore */ } } }

  /** Stops listening and resolves with the final transcript (waits briefly for last results). */
  stop() {
    return new Promise((resolve) => {
      const finish = () => resolve(this.text);
      this.active = false;
      if (!this.rec) return finish();
      this._done = finish;
      setTimeout(finish, 2500);
      try { this.rec.stop(); } catch { finish(); }
    });
  }

  abort() {
    this.active = false;
    try { this.rec?.abort(); } catch { /* ignore */ }
  }
}
