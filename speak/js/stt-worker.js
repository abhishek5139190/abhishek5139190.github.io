// Speech-to-text worker: runs Whisper (tiny.en) on-device with Transformers.js + ONNX Runtime (WASM).
// Model files load from ../models/ if present, otherwise are downloaded once from Hugging Face
// and kept in the browser cache, so later runs work offline.

import { pipeline, env } from '../vendor/transformers.min.js';

const MODEL_ID = 'onnx-community/whisper-tiny.en';

env.allowLocalModels = true;
env.localModelPath = new URL('../models/', import.meta.url).href;
env.allowRemoteModels = true;
env.useBrowserCache = true;
env.backends.onnx.wasm.wasmPaths = new URL('../vendor/', import.meta.url).href;
// GitHub Pages is not cross-origin isolated, so multi-threading is unavailable; be explicit.
if (!self.crossOriginIsolated) env.backends.onnx.wasm.numThreads = 1;

let transcriber = null;
let loading = null;

function load() {
  if (loading) return loading;
  const files = {};
  loading = pipeline('automatic-speech-recognition', MODEL_ID, {
    device: 'wasm',
    dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' },
    progress_callback: (p) => {
      if (p.status === 'progress' && p.total) {
        files[p.file] = { loaded: p.loaded, total: p.total };
        const loaded = Object.values(files).reduce((s, f) => s + f.loaded, 0);
        const total = Object.values(files).reduce((s, f) => s + f.total, 0);
        self.postMessage({ type: 'progress', loaded, total });
      }
    },
  })
    .then((t) => { transcriber = t; self.postMessage({ type: 'ready' }); return t; })
    .catch((err) => {
      loading = null;
      self.postMessage({ type: 'load-error', message: String(err?.message || err) });
      throw err;
    });
  return loading;
}

self.onmessage = async (e) => {
  const { type, id, audio } = e.data;
  if (type === 'load') {
    load().catch(() => {});
  } else if (type === 'transcribe') {
    try {
      const t = transcriber || (await load());
      const t0 = performance.now();
      const out = await t(audio, { chunk_length_s: 30, stride_length_s: 5, return_timestamps: true });
      self.postMessage({
        type: 'result', id,
        text: (out.text || '').trim(),
        chunks: out.chunks || [],
        ms: Math.round(performance.now() - t0),
      });
    } catch (err) {
      self.postMessage({ type: 'error', id, message: String(err?.message || err) });
    }
  }
};
