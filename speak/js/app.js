import { CATEGORIES, LEVELS, findCategory, pickTopic } from './topics.js';
import { analyze } from './analyzer.js';
import { store, dayKey } from './storage.js';
import { Mic } from './audio.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (sec) => { sec = Math.max(0, Math.ceil(sec)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };

const MODEL_FILES = ['onnx/encoder_model_quantized.onnx', 'onnx/decoder_model_merged_quantized.onnx'];
const MODEL_REMOTE = 'https://huggingface.co/onnx-community/whisper-tiny.en/resolve/main/';
const MODEL_LOCAL = new URL('../models/onnx-community/whisper-tiny.en/', import.meta.url).href;
const VENDOR_CACHE = 'speak30-vendor-v1';
const VENDOR_FILES = ['vendor/transformers.min.js', 'vendor/ort-wasm-simd-threaded.jsep.mjs', 'vendor/ort-wasm-simd-threaded.jsep.wasm'];

/* ------------------------------------------------------------------ */
/* Speech-to-text worker                                               */
/* ------------------------------------------------------------------ */

const stt = {
  worker: null,
  status: 'unknown', // unknown | missing | loading | ready | error
  error: '',
  progress: 0,
  pending: new Map(),
  seq: 0,
  listeners: new Set(),

  init() {
    this.worker = new Worker(new URL('./stt-worker.js', import.meta.url), { type: 'module' });
    this.worker.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'progress') { this.status = 'loading'; this.progress = m.total ? m.loaded / m.total : 0; }
      else if (m.type === 'ready') { this.status = 'ready'; this.progress = 1; ensureVendorCached(); }
      else if (m.type === 'load-error') { this.status = 'error'; this.error = m.message; }
      else if (m.type === 'result' || m.type === 'error') {
        const p = this.pending.get(m.id);
        this.pending.delete(m.id);
        if (p) m.type === 'result' ? p.resolve(m) : p.reject(new Error(m.message));
      }
      this.listeners.forEach((fn) => fn());
    };
  },
  load() {
    if (this.status === 'ready' || this.status === 'loading') return;
    this.status = 'loading';
    this.progress = 0;
    this.worker.postMessage({ type: 'load' });
    this.listeners.forEach((fn) => fn());
  },
  transcribe(audio) {
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.worker.postMessage({ type: 'transcribe', id, audio }, [audio.buffer]);
    });
  },
  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
};

async function isModelCached() {
  try {
    const c = await caches.open('transformers-cache');
    for (const f of MODEL_FILES) {
      if (!(await c.match(MODEL_REMOTE + f)) && !(await c.match(MODEL_LOCAL + f))) return false;
    }
    return true;
  } catch { return false; }
}

// Make sure the ONNX runtime files are stored for offline use even if the
// service worker was not yet controlling the page when they were first fetched.
async function ensureVendorCached() {
  try {
    const c = await caches.open(VENDOR_CACHE);
    for (const f of VENDOR_FILES) {
      const url = new URL(f, location.href).href;
      if (!(await c.match(url))) await c.add(url);
    }
  } catch (e) { console.warn('Vendor cache failed', e); }
}

/* ------------------------------------------------------------------ */
/* Routing                                                             */
/* ------------------------------------------------------------------ */

const SCREENS = ['home', 'setup', 'session', 'processing', 'report', 'history'];

function show(name) {
  SCREENS.forEach((s) => { $(`#screen-${s}`).hidden = s !== name; });
  window.scrollTo(0, 0);
}

function go(hash) {
  if (location.hash === `#${hash}`) route(); else location.hash = hash;
}

function route() {
  const [name, arg] = location.hash.slice(1).split('/');
  if (session && name !== 'session') cancelSession();
  switch (name) {
    case 'setup': renderSetup(); show('setup'); break;
    case 'history': renderHistory(); show('history'); break;
    case 'report': {
      const s = store.getSession(arg);
      if (s) { renderReport(s); show('report'); } else go('home');
      break;
    }
    case 'processing': if (!processing) go('home'); else show('processing'); break;
    case 'session': if (!session) go('home'); else show('session'); break;
    default: renderHome(); show('home');
  }
}

/* ------------------------------------------------------------------ */
/* Home                                                                */
/* ------------------------------------------------------------------ */

function renderHome() {
  const ch = store.challenge();
  $('#challenge-label').textContent = ch.started
    ? (ch.finished ? 'Challenge complete 🎉' : `Day ${ch.dayNumber} of 30`)
    : '30-day challenge';
  $('#challenge-title').textContent = !ch.started
    ? 'Speak on a random topic every day for 30 days.'
    : ch.doneToday ? 'Done for today. Want another round?' : 'Your daily session is waiting.';
  $('#stat-done').textContent = ch.completed;
  $('#stat-streak').textContent = ch.streak;
  const scores = store.sessions.map((s) => s.analysis?.score).filter((n) => typeof n === 'number');
  $('#stat-best').textContent = scores.length ? Math.max(...scores) : '–';
  $('#grid').innerHTML = ch.cells
    .map((c) => `<div class="cell ${c.done ? 'done' : ''} ${c.today ? 'today' : ''} ${c.future ? 'future' : ''}" title="${c.day}">${c.done ? '✓' : c.n}</div>`)
    .join('');
  renderModelCard();
}

function renderModelCard() {
  const card = $('#model-card');
  const btn = $('#model-btn');
  const text = $('#model-text');
  const bar = $('#model-progress');
  card.hidden = stt.status === 'ready' || stt.status === 'unknown';
  bar.hidden = stt.status !== 'loading';
  bar.firstElementChild.style.width = `${Math.round(stt.progress * 100)}%`;
  btn.hidden = stt.status === 'loading';
  if (stt.status === 'loading') text.textContent = `Downloading speech engine… ${Math.round(stt.progress * 100)}%`;
  else if (stt.status === 'error') {
    text.textContent = navigator.onLine
      ? `Couldn't load the speech engine (${stt.error}). Try again.`
      : 'You’re offline. Connect once to download the speech engine (~41 MB). After that it works offline.';
    btn.textContent = 'Retry';
  } else {
    text.innerHTML = 'Download once (~41&nbsp;MB) to transcribe your voice on this device, even without internet. Audio never leaves your device.';
    btn.textContent = 'Download';
  }
}

/* ------------------------------------------------------------------ */
/* Setup                                                               */
/* ------------------------------------------------------------------ */

function renderSetup() {
  const s = store.settings;
  const cats = [{ id: 'random', label: 'Random', icon: '🎲' }, ...CATEGORIES, { id: 'custom', label: 'My own topic', icon: '✍️' }];
  $('#cat-list').innerHTML = cats
    .map((c) => `<button class="chip" data-cat="${c.id}" aria-pressed="${s.category === c.id}">${c.icon} ${esc(c.label)}</button>`)
    .join('');
  const levels = [{ id: 'any', label: 'Any' }, ...LEVELS];
  $('#level-list').innerHTML = levels
    .map((l) => `<button data-level="${l.id}" aria-pressed="${s.level === l.id}">${l.label}</button>`)
    .join('');
  $('#custom-topic').hidden = s.category !== 'custom';
  $('#custom-topic').value = s.customTopic || '';
  $('#level-list').closest('.field').hidden = s.category === 'custom';
  $('#think-sec').value = s.thinkSec;
  $('#speak-sec').value = s.speakSec;
  $$('.presets').forEach((p) => {
    const input = $(`#${p.dataset.target}`);
    p.innerHTML = p.dataset.values.split(',')
      .map((v) => `<button type="button" data-v="${v}" class="${Number(input.value) === Number(v) ? 'on' : ''}">${v >= 60 ? `${v / 60} min` : `${v}s`}</button>`)
      .join('');
  });
}

function readSetup() {
  const think = Math.min(600, Math.max(0, Math.round(Number($('#think-sec').value) || 0)));
  const speak = Math.min(600, Math.max(15, Math.round(Number($('#speak-sec').value) || 120)));
  store.saveSettings({ thinkSec: think, speakSec: speak, customTopic: $('#custom-topic').value.trim() });
  return store.settings;
}

/* ------------------------------------------------------------------ */
/* Session                                                             */
/* ------------------------------------------------------------------ */

let session = null;    // active session state
let processing = false;
let lastTopic = null;

const RING = 2 * Math.PI * 52;

function setRing(fraction) {
  $('#ring-fg').style.strokeDashoffset = String(RING * (1 - Math.max(0, Math.min(1, fraction))));
}

function setPhase(phase) {
  const el = $('#screen-session');
  el.classList.remove('thinking', 'waiting', 'speaking');
  el.classList.add(phase);
  session.phase = phase;
  $('#skip-btn').hidden = phase !== 'thinking';
  $('#start-now-btn').hidden = phase !== 'waiting';
  $('#stop-btn').hidden = phase !== 'speaking';
  const labels = { thinking: 'Thinking', waiting: 'Your turn', speaking: 'Speaking' };
  const hints = {
    thinking: 'Plan 3 points: an opening, an example, a conclusion.',
    waiting: 'Start speaking. The timer begins with your first word.',
    speaking: 'Keep going. Pause instead of saying “um”.',
  };
  $('#phase-label').textContent = labels[phase];
  $('#phase-hint').textContent = hints[phase];
}

function countdown(seconds, onTick, onDone) {
  const start = performance.now();
  clearInterval(session.timer);
  session.timer = setInterval(() => {
    const left = seconds - (performance.now() - start) / 1000;
    onTick(left);
    if (left <= 0) { clearInterval(session.timer); onDone(); }
  }, 100);
  onTick(seconds);
}

async function startSession(topic) {
  const settings = store.settings;
  lastTopic = topic;
  session = { topic, thinkSec: settings.thinkSec, speakSec: settings.speakSec, phase: null, timer: null, mic: new Mic() };

  const cat = findCategory(topic.category);
  $('#topic-meta').textContent = cat ? `${cat.icon} ${cat.label} · ${topic.level}` : '✍️ Your topic';
  $('#topic-text').textContent = topic.text;
  $('#timer').textContent = fmt(session.thinkSec);
  setRing(1);
  location.hash = 'session';

  // Kick off model loading in the background so it's ready when we finish.
  if (stt.status === 'missing' || stt.status === 'error') { if (navigator.onLine) stt.load(); }

  try {
    await session.mic.open();
  } catch (e) {
    const s = session; session = null; s?.mic.close();
    alert('Microphone access is needed to practise. Please allow the microphone and try again.');
    go('setup');
    return;
  }
  if (!session) return; // cancelled meanwhile

  session.mic.onLevel = (rms, voice) => {
    const bar = $('#meter-bar');
    bar.style.width = `${Math.min(100, Math.sqrt(rms) * 260)}%`;
    bar.classList.toggle('voice', voice);
  };
  session.mic.onTrigger = () => startSpeaking();

  requestWakeLock();

  if (session.thinkSec > 0) {
    setPhase('thinking');
    session.mic.calibrate();
    countdown(session.thinkSec, (left) => { $('#timer').textContent = fmt(left); setRing(left / session.thinkSec); }, startWaiting);
  } else {
    startWaiting();
  }
}

function startWaiting() {
  if (!session) return;
  clearInterval(session.timer);
  setPhase('waiting');
  $('#timer').textContent = fmt(session.speakSec);
  setRing(1);
  session.mic.arm();
}

function startSpeaking() {
  if (!session || session.phase === 'speaking') return;
  setPhase('speaking');
  countdown(session.speakSec, (left) => { $('#timer').textContent = fmt(left); setRing(left / session.speakSec); }, finishSession);
}

async function finishSession() {
  if (!session) return;
  const s = session;
  session = null;
  clearInterval(s.timer);
  releaseWakeLock();
  const rec = await s.mic.stop();
  s.mic.close();
  if (!rec) { go('home'); return; }

  processing = true;
  location.hash = 'processing';
  const unsub = stt.onChange(updateProcessing);
  updateProcessing();

  let transcript = '';
  let sttError = null;
  let sttMs = null;
  try {
    if (stt.status !== 'ready' && stt.status !== 'loading') {
      if (!navigator.onLine && !(await isModelCached())) throw new Error('offline-no-model');
      stt.load();
    }
    const out = await stt.transcribe(rec.audio);
    transcript = cleanTranscript(out.text);
    sttMs = out.ms;
  } catch (e) {
    sttError = e.message === 'offline-no-model'
      ? 'The speech engine isn’t downloaded yet and you’re offline. Connect once to download it.'
      : `Transcription failed: ${e.message}`;
  }
  unsub();

  const analysis = transcript
    ? analyze({
      transcript, speakSec: rec.speakSec, targetSec: s.speakSec, pauses: rec.pauses,
      topic: { text: s.topic.text, keywords: findCategory(s.topic.category)?.keywords || [] },
    })
    : null;

  const record = {
    id: Date.now().toString(36),
    day: dayKey(),
    date: new Date().toISOString(),
    topic: s.topic,
    thinkSec: s.thinkSec,
    targetSec: s.speakSec,
    speakSec: rec.speakSec,
    pauses: rec.pauses,
    transcript,
    sttError,
    sttMs,
    analysis,
  };
  store.addSession(record);
  processing = false;
  location.hash = `report/${record.id}`;
}

function updateProcessing() {
  const loading = stt.status === 'loading';
  $('#proc-title').textContent = loading ? 'Preparing the speech engine…' : 'Transcribing on your device…';
  $('#proc-text').textContent = loading
    ? 'First time only. Downloading ~41 MB, then it works offline.'
    : 'This can take 10–60 seconds. Your audio never leaves this device.';
  $('#proc-progress').hidden = !loading;
  $('#proc-progress').firstElementChild.style.width = `${Math.round(stt.progress * 100)}%`;
}

function cancelSession() {
  if (!session) return;
  clearInterval(session.timer);
  session.mic.close();
  session = null;
  releaseWakeLock();
}

function cleanTranscript(text) {
  return (text || '')
    .replace(/\[[^\]]*\]|\([^)]*\)|♪/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

let wakeLock = null;
async function requestWakeLock() { try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { /* optional */ } }
function releaseWakeLock() { wakeLock?.release().catch(() => {}); wakeLock = null; }

/* ------------------------------------------------------------------ */
/* Report                                                              */
/* ------------------------------------------------------------------ */

function scoreClass(n) { return n >= 75 ? 'good' : n >= 55 ? 'mid' : 'bad'; }
function barColor(n) { return n >= 75 ? 'var(--good)' : n >= 55 ? 'var(--mid)' : 'var(--bad)'; }

function highlight(text, fillers, hedges) {
  const toRe = (list) => list.slice().sort((a, b) => b.length - a.length).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+')).join('|');
  const re = new RegExp(`\\b(${toRe(fillers)})\\b|\\b(${toRe(hedges)})\\b|(,\\s*like\\b)`, 'gi');
  return esc(text).replace(re, (m, f, h, like) => (f || like ? `<mark class="f">${m}</mark>` : `<mark class="h">${m}</mark>`));
}

function renderReport(s) {
  const a = s.analysis;
  const cat = findCategory(s.topic.category);
  const when = new Date(s.date).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  let html = '';

  if (!a) {
    html += `
      <div class="card">
        <p class="eyebrow">${esc(when)}</p>
        <h2>${esc(s.topic.text)}</h2>
        <p>You spoke for <strong>${fmt(s.speakSec)}</strong>${s.pauses?.length ? ` with ${s.pauses.filter((p) => p >= 3).length} long pauses` : ''}. Today counts toward your challenge ✅</p>
        <p class="muted">${esc(s.sttError || 'No speech was detected in the recording.')}</p>
      </div>`;
    $('#report').innerHTML = html;
    return;
  }

  const summary = a.tooShort
    ? 'Too short to judge well. Aim to speak for at least 30–60 seconds.'
    : a.score >= 80 ? 'Strong session. You’re communicating clearly.'
    : a.score >= 60 ? 'Solid base. Fix the items below and you’ll level up fast.'
    : 'Good start. Focus on one fix at a time.';

  html += `
    <div class="card">
      <div class="score-head">
        <div class="score-badge ${scoreClass(a.score)}">${a.score}<small>/ 100</small></div>
        <div>
          <p class="eyebrow">${cat ? `${cat.icon} ${esc(cat.label)} · ${esc(s.topic.level)}` : '✍️ Your topic'} · ${esc(when)}</p>
          <h2>${esc(s.topic.text)}</h2>
          <p class="muted" style="margin:0">${esc(summary)} · ${a.words} words in ${fmt(a.speakSec)}</p>
        </div>
      </div>
    </div>`;

  if (a.strengths.length) {
    html += `<div class="card"><h3>✅ What went well</h3><ul class="list">${a.strengths.map((x) => `<li><strong>${esc(x.label)}:</strong> ${esc(x.note)}</li>`).join('')}</ul></div>`;
  }
  if (a.fixes.length) {
    html += `<div class="card"><h3>🎯 Fix next</h3><ul class="list">${a.fixes.map((x) => `<li><strong>${esc(x.label)}:</strong> ${esc(x.note)}</li>`).join('')}</ul></div>`;
  }
  html += `<div class="card"><h3>🏋️ Try this next time</h3><p style="margin:0">${esc(a.exercise)}</p></div>`;

  html += `<div class="card"><h3>📊 Breakdown</h3><div class="metrics">${Object.values(a.metrics).map((m) => `
      <div class="metric">
        <div class="top"><span>${esc(m.label)}</span><span>${Math.round(m.score)}</span></div>
        <div class="val">${esc(m.value)}</div>
        <div class="bar"><div style="width:${Math.round(m.score)}%;background:${barColor(m.score)}"></div></div>
        <p>${esc(m.note)}</p>
      </div>`).join('')}</div></div>`;

  const found = { ...a.metrics.fillers.found, ...a.metrics.confidence.found };
  const rep = a.metrics.repetition.repeated.filter((r) => r.alternatives);
  if (Object.keys(found).length || rep.length) {
    html += '<div class="card"><h3>🔍 Word habits</h3>';
    if (Object.keys(found).length) {
      html += `<p style="margin:0 0 8px">${Object.entries(found).sort((x, y) => y[1] - x[1]).map(([w, n]) => `<span class="tag">“${esc(w)}” × ${n}</span>`).join('')}</p>`;
    }
    if (rep.length) {
      html += `<ul class="list">${rep.map((r) => `<li>You said <strong>“${esc(r.word)}”</strong> ${r.count} times. Try: ${r.alternatives.map(esc).join(', ')}</li>`).join('')}</ul>`;
    }
    html += '</div>';
  }

  html += `
    <div class="card">
      <h3>📝 Transcript</h3>
      <p class="legend"><mark class="f">filler</mark> <mark class="h">hedge</mark></p>
      <div class="transcript">${highlight(s.transcript, a.highlights.fillers, a.highlights.hedges)}</div>
      <p class="note">Transcribed on your device${s.sttMs ? ` in ${(s.sttMs / 1000).toFixed(1)}s` : ''}. The speech engine tends to drop “um/uh”, so the real filler count may be higher.</p>
    </div>`;

  $('#report').innerHTML = html;
  lastTopic = s.topic;
}

/* ------------------------------------------------------------------ */
/* History                                                             */
/* ------------------------------------------------------------------ */

function renderHistory() {
  const list = store.sessions;
  if (!list.length) { $('#history-list').innerHTML = '<p class="empty">No sessions yet. Your reports will appear here.</p>'; return; }
  $('#history-list').innerHTML = list.map((s) => {
    const cat = findCategory(s.topic.category);
    const d = new Date(s.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    const score = s.analysis?.score;
    return `<button class="hist-item" data-report="${s.id}">
      <div><strong>${esc(s.topic.text)}</strong><small>${d} · ${cat ? esc(cat.label) : 'Custom'} · ${fmt(s.speakSec)}</small></div>
      <div class="hist-score" style="color:${typeof score === 'number' ? barColor(score) : 'var(--muted)'}">${typeof score === 'number' ? score : '–'}</div>
    </button>`;
  }).join('');
}

/* ------------------------------------------------------------------ */
/* Events                                                              */
/* ------------------------------------------------------------------ */

function bindEvents() {
  document.addEventListener('click', (e) => {
    const goBtn = e.target.closest('[data-go]');
    if (goBtn) { go(goBtn.dataset.go); return; }
    const rep = e.target.closest('[data-report]');
    if (rep) { location.hash = `report/${rep.dataset.report}`; return; }

    const chip = e.target.closest('[data-cat]');
    if (chip) { store.saveSettings({ category: chip.dataset.cat }); readSetup(); renderSetup(); if (chip.dataset.cat === 'custom') $('#custom-topic').focus(); return; }
    const lvl = e.target.closest('[data-level]');
    if (lvl) { store.saveSettings({ level: lvl.dataset.level }); readSetup(); renderSetup(); return; }
    const preset = e.target.closest('.presets button');
    if (preset) { $(`#${preset.parentElement.dataset.target}`).value = preset.dataset.v; readSetup(); renderSetup(); }
  });

  $('#think-sec').addEventListener('change', () => { readSetup(); renderSetup(); });
  $('#speak-sec').addEventListener('change', () => { readSetup(); renderSetup(); });

  $('#begin-btn').addEventListener('click', () => {
    const s = readSetup();
    let topic;
    if (s.category === 'custom') {
      if (!s.customTopic) { $('#custom-topic').focus(); return; }
      topic = { id: null, text: s.customTopic, category: 'custom', level: 'custom' };
    } else {
      topic = pickTopic({ category: s.category, level: s.level }, store.recentTopicIds());
    }
    startSession(topic);
  });

  $('#skip-btn').addEventListener('click', () => startWaiting());
  $('#start-now-btn').addEventListener('click', () => session?.mic.forceStart());
  $('#stop-btn').addEventListener('click', () => finishSession());
  $('#cancel-btn').addEventListener('click', () => { cancelSession(); go('setup'); });
  $('#again-btn').addEventListener('click', () => { if (lastTopic) startSession(lastTopic); });
  $('#model-btn').addEventListener('click', () => stt.load());
  $('#reset-btn').addEventListener('click', () => {
    if (confirm('Restart the 30-day challenge? Your session history stays.')) { store.resetChallenge(); go('home'); }
  });

  const net = () => { $('#offline-badge').hidden = navigator.onLine; };
  addEventListener('online', net); addEventListener('offline', net); net();
  addEventListener('hashchange', route);
}

/* ------------------------------------------------------------------ */
/* Boot                                                                */
/* ------------------------------------------------------------------ */

async function boot() {
  bindEvents();

  const problems = [];
  if (!Mic.supported()) problems.push('This browser can’t record audio. Please use a recent Chrome, Edge, Safari or Firefox.');
  if (!window.Worker || typeof WebAssembly !== 'object') problems.push('This browser can’t run the on-device speech engine.');
  if (!window.isSecureContext) problems.push('The microphone only works over HTTPS.');
  if (problems.length) { $('#support-warning').hidden = false; $('#support-warning').innerHTML = problems.map(esc).join('<br>'); }

  stt.init();
  stt.onChange(() => { if (!$('#screen-home').hidden) renderModelCard(); });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch((e) => console.warn('SW failed', e));
  }
  navigator.storage?.persist?.().catch(() => {});

  // If the model was downloaded before, warm it up silently. Otherwise offer a download.
  if (await isModelCached()) stt.load();
  else stt.status = 'missing';

  route();
}

boot();
