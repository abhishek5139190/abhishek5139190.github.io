# Speak30 – 30-Day Speaking Challenge (MVP)

Live at `/speak/`. Plain HTML/CSS/JS, no build step.

## How it works
1. Pick a topic type (12 categories × 10 topics, or your own), a level, thinking time and speaking time.
2. Thinking countdown → "your turn" → the speaking timer starts on your first word (microphone volume detection).
3. Audio is recorded locally, then transcribed **on the device** by Whisper `tiny.en` (Transformers.js + ONNX Runtime WASM).
4. A rule-based coach scores pace, fillers, hedging, vocabulary, repetition, structure, sentence length, time used, pauses and topic focus.
5. History and the 30-day streak are stored in `localStorage`.

## Offline
- `sw.js` caches the app shell, `vendor/` runtime and `models/` files.
- Speech model weights (~41 MB) are downloaded once from Hugging Face on first use and kept in the browser cache.
- To self-host the weights instead (no Hugging Face request at all), put these files in
  `models/onnx-community/whisper-tiny.en/onnx/`:
  - `encoder_model_quantized.onnx` (~10 MB)
  - `decoder_model_merged_quantized.onnx` (~31 MB)

  from https://huggingface.co/onnx-community/whisper-tiny.en/tree/main/onnx. The app picks up local files automatically.

## Files
| File | Purpose |
|---|---|
| `js/app.js` | Screens, session flow, report rendering |
| `js/audio.js`, `js/recorder-worklet.js` | Mic, first-word detection, pauses, 16 kHz conversion |
| `js/stt-worker.js` | Whisper transcription in a Web Worker |
| `js/analyzer.js`, `js/lang/en.js` | Coach scoring; add `lang/hi.js` for Hindi later |
| `js/topics.js` | Topic library |
| `js/storage.js` | Settings, history, challenge |

After changing app files, bump `SHELL_VERSION` in `sw.js` so returning users get the update.
