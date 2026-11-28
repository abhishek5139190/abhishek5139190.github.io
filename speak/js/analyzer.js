// Rule-based communication coach. Runs fully offline.
// Inputs: transcript text + audio stats from the recorder. Output: scores + feedback.
// Thresholds are practical rules of thumb, noted inline where a source exists.

import en from './lang/en.js';

const LANGS = { en };

const clamp = (n, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));
const round = (n, d = 0) => Math.round(n * 10 ** d) / 10 ** d;

function tokenize(text) {
  return text
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9'\s-]/g, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^'+|'+$/g, '').replace(/^-+|-+$/g, ''))
    .filter(Boolean);
}

// Count non-overlapping occurrences of a phrase (array of tokens) in the token list.
function countPhrase(tokens, phrase) {
  const p = phrase.split(' ');
  let n = 0;
  for (let i = 0; i <= tokens.length - p.length; i++) {
    let ok = true;
    for (let j = 0; j < p.length; j++) if (tokens[i + j] !== p[j]) { ok = false; break; }
    if (ok) { n++; i += p.length - 1; }
  }
  return n;
}

function countList(tokens, list) {
  const found = {};
  let total = 0;
  for (const phrase of list) {
    const c = countPhrase(tokens, phrase);
    if (c) { found[phrase] = c; total += c; }
  }
  return { total, found };
}

// "like" is only a filler when set off by commas, e.g. "it was, like, huge".
function countFillerLike(text) {
  const m = text.toLowerCase().match(/(,\s*like\b)|(\blike\s*,)/g);
  return m ? m.length : 0;
}

// Moving-Average Type-Token Ratio (Covington & McFall, 2010): vocabulary variety
// that does not drop just because the talk is longer.
function mattr(tokens, win = 50) {
  if (tokens.length < 10) return null;
  if (tokens.length <= win) return new Set(tokens).size / tokens.length;
  let sum = 0, n = 0;
  const counts = new Map();
  let unique = 0;
  for (let i = 0; i < tokens.length; i++) {
    const add = tokens[i];
    counts.set(add, (counts.get(add) || 0) + 1);
    if (counts.get(add) === 1) unique++;
    if (i >= win) {
      const rem = tokens[i - win];
      counts.set(rem, counts.get(rem) - 1);
      if (counts.get(rem) === 0) unique--;
    }
    if (i >= win - 1) { sum += unique / win; n++; }
  }
  return sum / n;
}

function splitSentences(text) {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => tokenize(s).length > 0);
}

function stem(w) {
  return w.replace(/(ing|ed|es|s|ly)$/, '');
}

/**
 * @param {object} p
 * @param {string} p.transcript
 * @param {number} p.speakSec      actual seconds spoken (first word -> stop)
 * @param {number} p.targetSec     configured speaking time
 * @param {number[]} p.pauses      silence gaps (seconds) longer than ~1.5s
 * @param {{text:string, keywords:string[]}} p.topic
 */
export function analyze({ transcript, speakSec, targetSec, pauses = [], topic, lang = 'en' }) {
  const L = LANGS[lang] || en;
  const text = (transcript || '').trim();
  const tokens = tokenize(text);
  const words = tokens.length;
  const minutes = Math.max(speakSec, 1) / 60;

  const result = {
    words,
    speakSec: round(speakSec, 1),
    targetSec,
    metrics: {},
    score: 0,
    strengths: [],
    fixes: [],
    exercise: null,
    highlights: {},
    tooShort: words < 25,
  };

  // ---- Pace ----
  // Conversational English is ~150 wpm; 120–160 is a common target for clear speaking
  // (National Center for Voice and Speech).
  const wpm = words / minutes;
  let paceScore;
  if (wpm >= 120 && wpm <= 160) paceScore = 100;
  else if (wpm < 120) paceScore = clamp(100 - (120 - wpm) * 1.5);
  else paceScore = clamp(100 - (wpm - 160) * 1.5);
  result.metrics.pace = {
    label: 'Pace', value: `${Math.round(wpm)} wpm`, score: paceScore, raw: wpm,
    note: wpm < 120 ? 'A bit slow. Aim for 120–160 words per minute.'
      : wpm > 160 ? 'Fast. Slow down so key points land.'
      : 'Comfortable, clear pace.',
  };

  // ---- Fillers & crutch words ----
  const fillers = countList(tokens, L.fillers);
  const likeCount = countFillerLike(text);
  if (likeCount) { fillers.found['like (filler)'] = likeCount; fillers.total += likeCount; }
  const crutch = countList(tokens, L.crutches);
  const fillerTotal = fillers.total + crutch.total;
  const fpm = fillerTotal / minutes;
  // Rule of thumb: under ~3 per minute sounds polished; 8+ per minute is distracting.
  const fillerScore = clamp(100 - Math.max(0, fpm - 1) * 14);
  result.metrics.fillers = {
    label: 'Filler words', value: `${fillerTotal} (${round(fpm, 1)}/min)`, score: fillerScore, raw: fpm,
    found: { ...fillers.found, ...crutch.found },
    note: fpm <= 3 ? 'Clean delivery.' : 'Replace fillers with a short silent pause.',
  };

  // ---- Hedging ----
  const hedges = countList(tokens, L.hedges);
  const hpm = hedges.total / minutes;
  const hedgeScore = clamp(100 - Math.max(0, hpm - 1.5) * 20);
  result.metrics.confidence = {
    label: 'Confidence', value: `${hedges.total} hedges`, score: hedgeScore, raw: hpm,
    found: hedges.found,
    note: hpm <= 1.5 ? 'You sound sure of your points.' : 'Too many "I think / maybe". State your view directly.',
  };

  // ---- Vocabulary variety ----
  const contentTokens = tokens.filter((t) => !L.stopwords.has(t));
  const m = mattr(tokens);
  // Heuristic bands for spoken English with a 50-word window.
  const vocabScore = m == null ? 50 : clamp(((m - 0.5) / 0.25) * 100);
  result.metrics.vocabulary = {
    label: 'Vocabulary', value: m == null ? '—' : `${Math.round(m * 100)}% variety`, score: vocabScore, raw: m,
    note: vocabScore >= 70 ? 'Good word variety.' : 'You reuse the same words a lot. Reach for specific words.',
  };

  // ---- Repetition ----
  const freq = new Map();
  for (const t of contentTokens) if (t.length > 2) freq.set(t, (freq.get(t) || 0) + 1);
  const repeated = [...freq.entries()]
    .filter(([, c]) => c >= 3 && c / Math.max(words, 1) > 0.02)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([word, count]) => ({ word, count, alternatives: L.synonyms[word] || null }));
  const overused = repeated.filter((r) => r.alternatives);
  const repeatScore = clamp(100 - overused.reduce((s, r) => s + (r.count - 2) * 8, 0));
  result.metrics.repetition = {
    label: 'Word repetition', value: repeated.length ? repeated.slice(0, 3).map((r) => `${r.word}×${r.count}`).join(', ') : 'None',
    score: repeatScore, repeated,
    note: overused.length ? 'Swap your most repeated words for stronger ones.' : 'No overused weak words.',
  };

  // ---- Structure ----
  const trans = countList(tokens, L.transitions);
  const ex = countList(tokens, L.examples);
  const lastPart = tokens.slice(Math.floor(tokens.length * 0.75));
  const hasConclusion = countList(lastPart, L.conclusions).total > 0;
  const transPerMin = trans.total / minutes;
  const structureScore = clamp(
    Math.min(transPerMin / 3, 1) * 50 + (ex.total > 0 ? 25 : 0) + (hasConclusion ? 25 : 0),
  );
  result.metrics.structure = {
    label: 'Structure', score: structureScore,
    value: [ex.total ? 'examples ✓' : 'no example', hasConclusion ? 'conclusion ✓' : 'no conclusion'].join(' · '),
    transitions: trans.found, hasExample: ex.total > 0, hasConclusion,
    note: structureScore >= 75 ? 'Clear flow with examples and a wrap-up.'
      : !ex.total ? 'Add at least one concrete example or story.'
      : !hasConclusion ? 'End with a clear one-line conclusion.'
      : 'Use signposts like "first", "however", "because" to guide the listener.',
  };

  // ---- Sentence clarity ----
  // Only scored when the transcript has punctuation (many browsers return none).
  const sentences = splitSentences(text);
  const punctuated = /[.!?]/.test(text) && sentences.length >= 2;
  if (punctuated) {
    const lens = sentences.map((s) => tokenize(s).length);
    const avgLen = lens.reduce((a, b) => a + b, 0) / lens.length;
    const longCount = lens.filter((l) => l > 30).length;
    // Plain-language guidance commonly targets ~15–20 words per sentence.
    let clarityScore = avgLen <= 22 && avgLen >= 8 ? 100 : avgLen > 22 ? clamp(100 - (avgLen - 22) * 5) : clamp(100 - (8 - avgLen) * 10);
    clarityScore = clamp(clarityScore - longCount * 5);
    result.metrics.clarity = {
      label: 'Sentence clarity', value: `${round(avgLen, 1)} words/sentence`, score: clarityScore, raw: avgLen,
      note: avgLen > 22 ? 'Sentences run long. Break them up.' : avgLen < 8 ? 'Very short, choppy sentences. Connect ideas.' : 'Sentence length is easy to follow.',
    };
  }

  // ---- Time used ----
  const used = targetSec ? speakSec / targetSec : 1;
  const timeScore = clamp(used >= 0.9 ? 100 : (used / 0.9) * 100);
  result.metrics.time = {
    label: 'Time used', value: `${Math.round(used * 100)}%`, score: timeScore, raw: used,
    note: used >= 0.9 ? 'You filled the time.' : 'You stopped early. Practise expanding with reasons and examples.',
  };

  // ---- Pauses ----
  const longPauses = pauses.filter((p) => p >= 3);
  const pauseScore = clamp(100 - longPauses.length * 15);
  result.metrics.pauses = {
    label: 'Long pauses', value: `${longPauses.length} over 3s`, score: pauseScore,
    longest: pauses.length ? round(Math.max(...pauses), 1) : 0,
    note: longPauses.length === 0 ? 'Smooth flow, no long gaps.' : 'Long gaps suggest losing the thread. Plan 3 points before you start.',
  };

  // ---- Topic focus (rough signal) ----
  if (topic) {
    const topicWords = tokenize(topic.text).filter((t) => !L.stopwords.has(t) && t.length > 3);
    const kw = [...new Set([...topicWords, ...(topic.keywords || [])].map(stem))];
    const spoken = new Set(contentTokens.map(stem));
    const hits = kw.filter((k) => spoken.has(k));
    const ratio = kw.length ? hits.length / Math.min(kw.length, 8) : 1;
    const focusScore = clamp(ratio * 100);
    result.metrics.focus = {
      label: 'Topic focus', value: `${hits.length} key ideas`, score: focusScore,
      note: focusScore >= 60 ? 'You stayed on topic.' : 'Link back to the topic more directly.',
    };
  }

  // ---- Overall score ----
  const weights = { pace: 15, fillers: 20, confidence: 10, vocabulary: 10, repetition: 5, structure: 15, clarity: 10, time: 10, pauses: 5 };
  if (result.metrics.focus) weights.focus = 5;
  let total = 0, wsum = 0;
  for (const [k, w] of Object.entries(weights)) { if (!result.metrics[k]) continue; total += result.metrics[k].score * w; wsum += w; }
  result.score = Math.round(total / wsum);
  if (result.tooShort) result.score = Math.min(result.score, 40);

  // ---- Feedback ----
  const ranked = Object.entries(result.metrics).sort((a, b) => b[1].score - a[1].score);
  result.strengths = ranked.filter(([, v]) => v.score >= 75).slice(0, 3).map(([k, v]) => ({ key: k, label: v.label, note: v.note }));
  result.fixes = ranked.slice().reverse().filter(([, v]) => v.score < 75).slice(0, 3).map(([k, v]) => ({ key: k, label: v.label, note: v.note }));

  const weakest = result.fixes[0]?.key;
  result.exercise = EXERCISES[weakest] || EXERCISES.default;

  result.highlights = {
    fillers: [...L.fillers, ...L.crutches],
    hedges: L.hedges,
  };

  return result;
}

const EXERCISES = {
  fillers: 'Pause drill: speak for 60 seconds and every time you feel an "um" coming, close your mouth and pause for one second instead.',
  confidence: 'Opinion drill: answer 5 quick questions starting with "I believe…" or "My view is…", with no "maybe" or "I think".',
  pace: 'Read a news paragraph aloud while timing yourself. Adjust until 150 words takes about one minute.',
  vocabulary: 'Pick 3 new words before your next session and use each one at least once.',
  repetition: 'Before speaking, write down 2 alternatives for the word you repeated most today.',
  structure: 'Use the PREP pattern: Point → Reason → Example → Point again. Try it on today’s topic.',
  clarity: 'One idea per sentence. Retell today’s answer using sentences of 15 words or fewer.',
  time: 'Expand drill: for each point, add "because…" and "for example…". It roughly doubles your content.',
  pauses: 'Before speaking, note 3 bullet points during thinking time. Glance at them when you get stuck.',
  focus: 'Repeat the topic question in your opening line, and link each point back to it.',
  default: 'Great session. Next time pick a harder level or a shorter thinking time.',
};
