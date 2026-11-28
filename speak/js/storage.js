// Local-only persistence: settings, session history, 30-day challenge.
const KEY = 'speak30:v1';
const MAX_SESSIONS = 200;

const defaults = () => ({
  settings: { category: 'random', level: 'any', thinkSec: 30, speakSec: 120, customTopic: '' },
  sessions: [],
  challengeStart: null, // YYYY-MM-DD
});

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaults();
    const d = JSON.parse(raw);
    return { ...defaults(), ...d, settings: { ...defaults().settings, ...d.settings } };
  } catch {
    return defaults();
  }
}

let state = load();

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.warn('Save failed', e); }
}

export const dayKey = (d = new Date()) => {
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
};

const parseDay = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const daysBetween = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 86400000);

export const store = {
  get settings() { return state.settings; },
  saveSettings(s) { state.settings = { ...state.settings, ...s }; save(); },

  get sessions() { return state.sessions; },
  addSession(session) {
    if (!state.challengeStart) state.challengeStart = session.day;
    state.sessions.unshift(session);
    state.sessions = state.sessions.slice(0, MAX_SESSIONS);
    save();
  },
  getSession(id) { return state.sessions.find((s) => s.id === id); },
  recentTopicIds(n = 30) { return state.sessions.slice(0, n).map((s) => s.topic.id).filter(Boolean); },

  challenge() {
    const today = dayKey();
    const doneDays = new Set(state.sessions.map((s) => s.day));
    const start = state.challengeStart || today;
    const dayNumber = Math.min(daysBetween(start, today) + 1, 30);
    const cells = Array.from({ length: 30 }, (_, i) => {
      const d = parseDay(start); d.setDate(d.getDate() + i);
      const k = dayKey(d);
      return { n: i + 1, day: k, done: doneDays.has(k), today: k === today, future: k > today };
    });
    // Streak: consecutive days with a session, ending today (or yesterday if today not done yet).
    let streak = 0;
    const cur = new Date();
    if (!doneDays.has(dayKey(cur))) cur.setDate(cur.getDate() - 1);
    while (doneDays.has(dayKey(cur))) { streak++; cur.setDate(cur.getDate() - 1); }
    return {
      started: !!state.challengeStart,
      dayNumber,
      completed: cells.filter((c) => c.done).length,
      finished: daysBetween(start, today) >= 30,
      cells, streak, doneToday: doneDays.has(today),
    };
  },
  resetChallenge() { state.challengeStart = null; save(); },
  restartChallengeToday() { state.challengeStart = dayKey(); save(); },
  clearAll() { state = defaults(); save(); },
};
