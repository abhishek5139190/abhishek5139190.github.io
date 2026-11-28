# Speak30 – 30-Day Speaking Challenge (MVP)

Live at `/speak/`. Plain HTML/CSS/JS, no build step, no libraries, no external services.

## How it works
1. Pick a topic type (12 categories × 10 topics, or your own), a level, thinking time and speaking time.
2. Thinking countdown → "your turn" → the speaking timer starts on your first word.
3. The browser's built-in speech recognition (Web Speech API) writes the transcript live.
4. A rule-based coach scores pace, fillers, hedging, vocabulary, repetition, structure, sentence length (when punctuated), time used, pauses and topic focus.
5. History and the 30-day streak are stored in `localStorage`.

## Offline
- `sw.js` caches the whole app, so it opens and runs with no internet.
- Transcription depends on the browser:
  - Chrome/Edge normally need internet for speech recognition (the browser uses its own speech service).
  - Newer Chrome can recognise speech on-device. The "Check offline support" button asks the browser; if supported, the app uses it.
  - Firefox has no speech recognition. Sessions still work, and the report shows time and pauses only.

## Files
| File | Purpose |
|---|---|
| `js/app.js` | Screens, session flow, report rendering |
| `js/speech.js` | Browser speech recognition wrapper |
| `js/audio.js`, `js/recorder-worklet.js` | Mic volume: first-word detection, pauses, level meter (no audio stored) |
| `js/analyzer.js`, `js/lang/en.js` | Coach scoring; add `lang/hi.js` for Hindi later |
| `js/topics.js` | Topic library |
| `js/storage.js` | Settings, history, challenge |

After changing app files, bump `SHELL_VERSION` in `sw.js` so returning users get the update.
