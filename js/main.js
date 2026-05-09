/* ============================================
   Matura Lernplattform — Main JavaScript
   ============================================ */

'use strict';

// ============================================
// Constants
// ============================================

const SUBJECTS = ['nsvs', 'dbi', 'medt', 'syp', 'pos', 'wir', 'tinf'];
const SUBJECT_NAMES = {
  nsvs: 'Netzwerktechnik', dbi: 'Datenbanken', medt: 'Medientechnik',
  syp: 'System & Projektentwicklung', pos: 'Programmieren',
  wir: 'Wirtschaft & Recht', tinf: 'Technische Informatik'
};
const SUBJECT_ICONS = {
  nsvs: '🌐', dbi: '🗄️', medt: '🎨', syp: '📋', pos: '💻', wir: '⚖️', tinf: '🔌'
};
const SUBJECT_COLORS = {
  nsvs: '#FF3E96', dbi: '#f59e0b', medt: '#97FFFF',
  syp: '#C0FF3E', pos: '#1E90FF', wir: '#AB82FF', tinf: '#f87171'
};
const TOTAL_QUESTIONS_PER_SUBJECT = 8;

// ============================================
// localStorage — Quiz Scores
// ============================================

function getScore(subject) {
  return localStorage.getItem(`quiz_score_${subject}`) || null;
}

function setScore(subject, correct, total) {
  localStorage.setItem(`quiz_score_${subject}`, `${correct}/${total}`);
  localStorage.setItem(`quiz_completed_${subject}`, 'true');
}

function isCompleted(subject) {
  return localStorage.getItem(`quiz_completed_${subject}`) === 'true';
}

function parseScore(scoreStr) {
  if (!scoreStr) return null;
  const [correct, total] = scoreStr.split('/').map(Number);
  return { correct, total, percent: Math.round((correct / total) * 100) };
}

// ============================================
// localStorage — Quiz Progress (in-progress)
// ============================================

function saveQuizProgress(subject, questionIndex, score) {
  localStorage.setItem(`quiz_progress_${subject}`, JSON.stringify({ questionIndex, score }));
}

function getQuizProgress(subject) {
  const raw = localStorage.getItem(`quiz_progress_${subject}`);
  return raw ? JSON.parse(raw) : null;
}

function clearQuizProgress(subject) {
  localStorage.removeItem(`quiz_progress_${subject}`);
}

// ============================================
// localStorage — Flashcard Progress
// ============================================

function saveFlashcardProgress(subject, knownArray) {
  localStorage.setItem(`flashcard_known_${subject}`, JSON.stringify(knownArray));
}

function getFlashcardProgress(subject) {
  const raw = localStorage.getItem(`flashcard_known_${subject}`);
  return raw ? JSON.parse(raw) : [];
}

function resetFlashcardProgress(subject) {
  localStorage.removeItem(`flashcard_known_${subject}`);
}

// ============================================
// localStorage — Last Visited Pages
// ============================================

function trackVisit(subject) {
  let history = [];
  try { history = JSON.parse(localStorage.getItem('last_visited') || '[]'); } catch (_) {}
  history = history.filter(h => h.subject !== subject);
  history.unshift({ subject, name: SUBJECT_NAMES[subject] || subject, timestamp: Date.now() });
  history = history.slice(0, 5);
  localStorage.setItem('last_visited', JSON.stringify(history));
}

function getLastVisited() {
  try { return JSON.parse(localStorage.getItem('last_visited') || '[]'); } catch (_) { return []; }
}

// ============================================
// localStorage — Streak
// ============================================

function calculateStreak() {
  try {
    const lastActivity = localStorage.getItem('last_activity_date');
    const streak = parseInt(localStorage.getItem('study_streak') || '0', 10);
    const today = new Date().toDateString();
    const yesterday = new Date(Date.now() - 86400000).toDateString();
    if (!lastActivity) return streak;
    if (lastActivity === today || lastActivity === yesterday) return streak;
    return 0;
  } catch (_) { return 0; }
}

function recordActivity() {
  const today = new Date().toDateString();
  const lastActivity = localStorage.getItem('last_activity_date');
  const yesterday = new Date(Date.now() - 86400000).toDateString();
  let streak = parseInt(localStorage.getItem('study_streak') || '0', 10);
  if (lastActivity === today) {
    // already recorded
  } else if (lastActivity === yesterday) {
    streak += 1;
  } else {
    streak = 1;
  }
  localStorage.setItem('last_activity_date', today);
  localStorage.setItem('study_streak', String(streak));
}

// ============================================
// Stats Engine
// ============================================

function loadStats() {
  let completed = 0, totalScore = 0, scoreCount = 0, flashcardsDone = 0;
  SUBJECTS.forEach(subject => {
    if (isCompleted(subject)) completed++;
    const score = getScore(subject);
    if (score) {
      const parsed = parseScore(score);
      if (parsed) { totalScore += parsed.percent; scoreCount++; }
    }
    const known = getFlashcardProgress(subject);
    if (known.length >= TOTAL_QUESTIONS_PER_SUBJECT) flashcardsDone++;
  });
  return {
    total: SUBJECTS.length,
    completed,
    avgScore: scoreCount > 0 ? Math.round(totalScore / scoreCount) : 0,
    streak: calculateStreak(),
    flashcardsDone
  };
}

// ============================================
// Dashboard — Stats + Last Visited
// ============================================

function updateDashboardStats() {
  const stats = loadStats();
  const totalEl    = document.getElementById('stat-total');
  const completedEl = document.getElementById('stat-completed');
  const avgEl       = document.getElementById('stat-avg');
  const streakEl    = document.getElementById('stat-streak');

  if (totalEl)    animateNumber(totalEl, stats.total);
  if (completedEl) animateNumber(completedEl, stats.completed);
  if (avgEl)       setTimeout(() => { avgEl.textContent = stats.avgScore + '%'; }, 300);
  if (streakEl)    setTimeout(() => { streakEl.textContent = stats.streak + ' 🔥'; }, 400);
}

function updateLastVisited() {
  const section = document.getElementById('last-visited-section');
  const list    = document.getElementById('last-visited-list');
  if (!section || !list) return;

  const history = getLastVisited();
  if (history.length === 0) { section.style.display = 'none'; return; }

  section.style.display = 'block';
  list.innerHTML = history.map(entry => {
    const color  = SUBJECT_COLORS[entry.subject] || '#64748b';
    const icon   = SUBJECT_ICONS[entry.subject]  || '📚';
    const ago    = formatTimeAgo(entry.timestamp);
    return `
      <a href="${entry.subject}/index.html" class="lv-chip" style="--lv-color: ${color}">
        <span class="lv-icon">${icon}</span>
        <div class="lv-text">
          <span class="lv-code">${entry.subject.toUpperCase()}</span>
          <span class="lv-name">${entry.name}</span>
        </div>
        <span class="lv-time">${ago}</span>
      </a>`;
  }).join('');
}

function formatTimeAgo(ts) {
  const diff = Date.now() - ts;
  const m = Math.floor(diff / 60000);
  const h = Math.floor(m / 60);
  const d = Math.floor(h / 24);
  if (d > 0)  return d === 1 ? 'Gestern' : `vor ${d} Tagen`;
  if (h > 0)  return `vor ${h} Std.`;
  if (m > 0)  return `vor ${m} Min.`;
  return 'Gerade eben';
}

function animateNumber(el, target) {
  const duration = 600;
  const startTime = performance.now();
  function update(currentTime) {
    const progress = Math.min((currentTime - startTime) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.round(target * eased);
    if (progress < 1) requestAnimationFrame(update);
  }
  requestAnimationFrame(update);
}

// ============================================
// Progress Bars on Dashboard
// ============================================

function updateProgressBars() {
  SUBJECTS.forEach(subject => {
    const bar   = document.querySelector(`[data-subject="${subject}"] .progress-fill`);
    const label = document.querySelector(`[data-subject="${subject}"] .progress-label`);
    if (!bar) return;

    const color = SUBJECT_COLORS[subject] || '#64748b';
    bar.style.background = color;

    const score = getScore(subject);
    if (score) {
      const parsed = parseScore(score);
      if (parsed) {
        setTimeout(() => { bar.style.width = parsed.percent + '%'; }, 200);
        if (label) label.textContent = `${parsed.correct}/${parsed.total} richtig`;
      }
    } else {
      bar.style.width = '0%';
      if (label) label.textContent = 'Noch nicht gestartet';
    }
  });
}

// ============================================
// Quiz Engine
// ============================================

function renderQuiz(quizData, containerId, subject) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const color = SUBJECT_COLORS[subject] || '#64748b';

  // Restore in-progress state if available
  const saved = getQuizProgress(subject);
  let currentQuestion = saved ? saved.questionIndex : 0;
  let score = saved ? saved.score : 0;
  let answered = false;

  container.style.setProperty('--accent-color', color);

  // Show resume banner if resuming mid-quiz
  if (saved && saved.questionIndex > 0) {
    const banner = document.createElement('div');
    banner.className = 'quiz-resume-banner';
    banner.innerHTML = `<span>↩ Fortschritt wiederhergestellt — du warst bei Frage ${saved.questionIndex + 1}</span>
      <button onclick="this.parentElement.remove()" style="background:none;border:none;color:inherit;cursor:pointer;font-size:1rem">✕</button>`;
    banner.style.cssText = `background:${color}18;border:1px solid ${color}40;border-radius:8px;
      padding:.6rem 1rem;margin-bottom:1rem;display:flex;align-items:center;
      justify-content:space-between;font-size:.82rem;color:${color}`;
    container.parentElement.insertBefore(banner, container);
  }

  function render() {
    if (currentQuestion >= quizData.length) { showResult(); return; }

    const q        = quizData[currentQuestion];
    const progress = (currentQuestion / quizData.length) * 100;

    container.innerHTML = `
      <div class="quiz-header">
        <div class="quiz-title"><span>📝</span> Quiz</div>
        <div class="quiz-progress-text">Frage ${currentQuestion + 1} von ${quizData.length}</div>
      </div>
      <div class="quiz-progress-bar">
        <div class="quiz-progress-fill" style="width:${progress}%;background:${color}"></div>
      </div>
      <div class="quiz-question animate-fade-up">
        <div class="quiz-question-number">Frage ${currentQuestion + 1}</div>
        <div class="quiz-question-text">${q.question}</div>
      </div>
      <div class="quiz-options" id="quiz-options">
        ${q.options.map((opt, i) => `
          <div class="quiz-option" data-index="${i}" role="button" tabindex="0">
            <span class="option-letter">${String.fromCharCode(65 + i)}</span>
            <span>${opt}</span>
          </div>`).join('')}
      </div>
      <div class="quiz-nav">
        <button class="btn btn-primary" id="next-btn" disabled
          style="background:${color};opacity:.4">
          ${currentQuestion === quizData.length - 1 ? 'Ergebnis anzeigen' : 'Nächste Frage'} →
        </button>
      </div>`;

    answered = false;
    const options = container.querySelectorAll('.quiz-option');
    const nextBtn = container.querySelector('#next-btn');

    options.forEach(option => {
      option.addEventListener('click',   () => handleAnswer(option, options, nextBtn, q));
      option.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleAnswer(option, options, nextBtn, q); }
      });
    });

    nextBtn.addEventListener('click', () => { currentQuestion++; render(); });
  }

  function handleAnswer(selected, allOptions, nextBtn, q) {
    if (answered) return;
    answered = true;

    const idx       = parseInt(selected.dataset.index, 10);
    const isCorrect = idx === q.correctIndex;
    if (isCorrect) score++;

    allOptions.forEach((opt, i) => {
      opt.classList.add('disabled');
      if      (i === q.correctIndex)         opt.classList.add('correct');
      else if (i === idx && !isCorrect)      opt.classList.add('wrong');
      else                                   opt.classList.add('dimmed');
    });

    nextBtn.disabled    = false;
    nextBtn.style.opacity = '1';
    recordActivity();

    // Save in-progress state
    saveQuizProgress(subject, currentQuestion, score);
  }

  function showResult() {
    setScore(subject, score, quizData.length);
    clearQuizProgress(subject);
    recordActivity();

    const percent = Math.round((score / quizData.length) * 100);
    let emoji, message, scoreClass;
    if      (percent >= 90) { emoji = '🏆'; message = 'Ausgezeichnet! Du bist bereit für die Matura!'; scoreClass = ''; }
    else if (percent >= 75) { emoji = '🎉'; message = 'Sehr gut! Noch ein bisschen üben und du bist perfekt!'; scoreClass = ''; }
    else if (percent >= 50) { emoji = '👍'; message = 'Gut gemacht! Wiederhol die schwachen Stellen.'; scoreClass = 'medium'; }
    else                    { emoji = '📚'; message = 'Noch mehr Übung nötig — du schaffst das!'; scoreClass = 'poor'; }

    if (percent >= 75) launchConfetti(color);

    container.innerHTML = `
      <div class="quiz-result">
        <span class="quiz-result-emoji">${emoji}</span>
        <div class="quiz-result-score ${scoreClass}">${score}/${quizData.length}</div>
        <div class="quiz-result-message">${message}</div>
        <div class="quiz-result-sub">${percent}% richtig beantwortet</div>
        <div class="quiz-result-actions">
          <button class="btn btn-primary" id="retry-btn" style="background:${color}">🔄 Nochmal versuchen</button>
          <a href="../index.html" class="btn btn-secondary">🏠 Zurück zur Übersicht</a>
        </div>
      </div>`;

    updateProgressBars();
    container.querySelector('#retry-btn').addEventListener('click', () => {
      currentQuestion = 0; score = 0; answered = false;
      clearQuizProgress(subject);
      render();
    });
  }

  render();
}

// ============================================
// Flashcard Engine
// ============================================

function renderFlashcards(cardsData, containerId, subject) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const color = SUBJECT_COLORS[subject] || '#64748b';
  const knownSet = new Set(getFlashcardProgress(subject));

  let deck     = cardsData.map((_, i) => i).filter(i => !knownSet.has(i));
  let cursor   = 0;
  let flipped  = false;

  function persistKnown() {
    saveFlashcardProgress(subject, Array.from(knownSet));
  }

  function render() {
    const total    = cardsData.length;
    const known    = knownSet.size;
    const remaining = deck.length;

    if (remaining === 0) { showAllDone(total); return; }

    const cardIdx = deck[cursor % remaining];
    const card    = cardsData[cardIdx];
    flipped = false;

    const pct = Math.round((known / total) * 100);

    container.innerHTML = `
      <div class="fc-header">
        <div class="fc-counters">
          <span class="fc-counter fc-counter-known">✓ ${known} gewusst</span>
          <span class="fc-counter-sep">·</span>
          <span class="fc-counter fc-counter-left" style="color:${color}">↻ ${remaining} noch lernen</span>
        </div>
        <div class="fc-bar"><div class="fc-bar-fill" style="width:${pct}%;background:${color}"></div></div>
      </div>

      <div class="flashcard" id="fc-card" title="Klicken zum Umdrehen">
        <div class="flashcard-inner${flipped ? ' flipped' : ''}" id="fc-inner">
          <div class="flashcard-front" style="border-top:3px solid ${color}">
            <div class="fc-side-label" style="color:${color}">Begriff / Frage</div>
            <div class="fc-content">${card.front}</div>
            <div class="fc-flip-hint">↻ klicken zum Umdrehen</div>
          </div>
          <div class="flashcard-back" style="border-top:3px solid ${color};background:${color}0d">
            <div class="fc-side-label" style="color:${color}">Erklärung</div>
            <div class="fc-content">${card.back}</div>
          </div>
        </div>
      </div>

      <div class="fc-card-num">Karte ${(cursor % remaining) + 1} von ${remaining}</div>

      <div class="fc-actions">
        <button class="fc-btn fc-btn-wrong"   id="fc-wrong">✗ Noch lernen</button>
        <button class="fc-btn fc-btn-flip"    id="fc-flip" style="border-color:${color};color:${color}">↻ Umdrehen</button>
        <button class="fc-btn fc-btn-correct" id="fc-correct">✓ Gewusst!</button>
      </div>`;

    container.querySelector('#fc-card').addEventListener('click', doFlip);
    container.querySelector('#fc-flip').addEventListener('click',    doFlip);
    container.querySelector('#fc-wrong').addEventListener('click',   () => markCard(false));
    container.querySelector('#fc-correct').addEventListener('click', () => markCard(true));
  }

  function doFlip() {
    flipped = !flipped;
    const inner = document.getElementById('fc-inner');
    if (inner) inner.classList.toggle('flipped', flipped);
  }

  function markCard(isKnown) {
    const idx = deck[cursor % deck.length];
    if (isKnown) {
      knownSet.add(idx);
      deck = deck.filter(i => i !== idx);
      persistKnown();
      if (deck.length === 0) { showAllDone(cardsData.length); return; }
      if (cursor >= deck.length) cursor = 0;
    } else {
      cursor = (cursor + 1) % deck.length;
    }
    render();
  }

  function showAllDone(total) {
    container.innerHTML = `
      <div class="fc-done">
        <div class="fc-done-emoji">🎉</div>
        <div class="fc-done-title">Alle Karten gemeistert!</div>
        <div class="fc-done-sub">Du hast alle ${total} Karteikarten gewusst!</div>
        <button class="btn btn-primary fc-reset-btn" style="background:${color};margin-top:1.25rem">
          ↺ Nochmal üben
        </button>
      </div>`;
    container.querySelector('.fc-reset-btn').addEventListener('click', () => {
      knownSet.clear();
      persistKnown();
      deck   = cardsData.map((_, i) => i);
      cursor = 0;
      render();
    });
  }

  render();
}

// ============================================
// Confetti Effect
// ============================================

function launchConfetti(primaryColor) {
  const wrap = document.createElement('div');
  wrap.className = 'confetti-container';
  document.body.appendChild(wrap);
  const colors = [primaryColor, '#FF3E96', '#f59e0b', '#22c55e', '#3b82f6', '#c084fc', '#f87171'];
  for (let i = 0; i < 80; i++) {
    const p = document.createElement('div');
    p.className = 'confetti-piece';
    const color    = colors[Math.floor(Math.random() * colors.length)];
    const size     = 6 + Math.random() * 8;
    p.style.cssText = `left:${Math.random()*100}%;background:${color};
      animation-duration:${2+Math.random()*3}s;animation-delay:${Math.random()*3}s;
      width:${size}px;height:${size}px;${Math.random()>.5?'border-radius:50%':''}`;
    wrap.appendChild(p);
  }
  setTimeout(() => { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); }, 6000);
}

// ============================================
// Copy to Clipboard
// ============================================

function initCopyButtons() {
  document.querySelectorAll('.copy-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const pre  = btn.closest('.code-block-wrapper').querySelector('pre');
      const text = pre.innerText || pre.textContent;
      const done = () => {
        btn.textContent = '✓ Kopiert!';
        btn.classList.add('copied');
        setTimeout(() => { btn.textContent = 'Kopieren'; btn.classList.remove('copied'); }, 2000);
      };
      if (navigator.clipboard) {
        navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
      } else {
        fallbackCopy(text, done);
      }
    });
  });
}

function fallbackCopy(text, callback) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.cssText = 'position:fixed;opacity:0';
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  document.body.removeChild(ta);
  callback();
}

// ============================================
// Tabs
// ============================================

function initTabs() {
  document.querySelectorAll('.tabs').forEach(tabGroup => {
    const buttons  = tabGroup.querySelectorAll('.tab-btn');
    const contents = tabGroup.closest('.tab-wrapper')?.querySelectorAll('.tab-content');
    if (!contents) return;
    buttons.forEach((btn, i) => {
      btn.addEventListener('click', () => {
        buttons.forEach(b => b.classList.remove('active'));
        contents.forEach(c => c.classList.remove('active'));
        btn.classList.add('active');
        if (contents[i]) contents[i].classList.add('active');
      });
    });
  });
}

// ============================================
// Study Time Tracking (Minuten heute)
// ============================================

let _studyStart = null;

function startStudyTimer() {
  _studyStart = Date.now();

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      _flushStudyTime();
    } else {
      _studyStart = Date.now();
    }
  });

  window.addEventListener('pagehide',     _flushStudyTime);
  window.addEventListener('beforeunload', _flushStudyTime);

  // Flush every 60 s so the counter stays current while the page is open
  setInterval(() => {
    _flushStudyTime();
    _studyStart = Date.now();
    updateHeaderStats();
  }, 60000);
}

function _flushStudyTime() {
  if (_studyStart === null) return;
  const minutes = Math.floor((Date.now() - _studyStart) / 60000);
  _studyStart = null;
  if (minutes <= 0) return;
  const key = `study_minutes_${_todayKey()}`;
  const cur = parseInt(localStorage.getItem(key) || '0', 10);
  localStorage.setItem(key, String(cur + minutes));
}

function _todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function _weekKey() {
  const d   = new Date();
  const day = d.getDay() || 7;           // Mon=1 … Sun=7
  d.setDate(d.getDate() - day + 1);
  return d.toISOString().slice(0, 10);   // Monday of current ISO week
}

function getTodayMinutes() {
  try {
    return parseInt(localStorage.getItem(`study_minutes_${_todayKey()}`) || '0', 10);
  } catch (_) { return 0; }
}

// ============================================
// Weekly Visit Counter
// ============================================

function recordWeeklyVisit() {
  try {
    const key = `weekly_visits_${_weekKey()}`;
    localStorage.setItem(key, String(parseInt(localStorage.getItem(key) || '0', 10) + 1));
  } catch (_) {}
}

function getWeeklyVisits() {
  try {
    return parseInt(localStorage.getItem(`weekly_visits_${_weekKey()}`) || '0', 10);
  } catch (_) { return 0; }
}

// ============================================
// GoatCounter — Total Visits
// ============================================

async function fetchGoatCounterTotal() {
  try {
    const res = await fetch('https://mortilein.goatcounter.com/counter/%2F.json', {
      mode: 'cors', cache: 'no-cache'
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.count || null;   // GoatCounter returns "1,234" string
  } catch (_) {
    return null;
  }
}

// ============================================
// Header Stats (streak, visits, minutes, GC)
// ============================================

function updateHeaderStats() {
  // Wrapped in try/catch so a localStorage error never silently kills the display
  try {
    const s = document.getElementById('hstat-streak');
    const v = document.getElementById('hstat-visits');
    const m = document.getElementById('hstat-minutes');
    if (s) s.textContent = calculateStreak() + ' 🔥';
    if (v) v.textContent = getWeeklyVisits();
    if (m) m.textContent = getTodayMinutes();
  } catch (_) {}
}

// ============================================
// Subject Page Init
// ============================================

function initSubjectPage(subject) {
  const color = SUBJECT_COLORS[subject] || '#64748b';
  document.documentElement.style.setProperty('--accent-color', color);
  trackVisit(subject);
  recordActivity();
}

// ============================================
// Dashboard Init
// ============================================

function initDashboard() {
  updateDashboardStats();
  updateProgressBars();
  updateLastVisited();
}

// ============================================
// DOM Ready
// ============================================

document.addEventListener('DOMContentLoaded', () => {
  initCopyButtons();
  initTabs();

  // Each step gets its own try/catch so one failure cannot block the next
  try { recordActivity();    } catch (_) {}  // streak (also needed on dashboard)
  try { recordWeeklyVisit(); } catch (_) {}  // weekly counter

  try { startStudyTimer(); } catch (_) {}

  // Synchronous stats update — guaranteed to run regardless of GoatCounter
  updateHeaderStats();

  // GoatCounter is async and entirely independent
  fetchGoatCounterTotal().then(function (count) {
    if (!count) return;
    var gcEl   = document.getElementById('hstat-gc');
    var gcWrap = document.getElementById('hstat-gc-wrap');
    if (gcEl)   gcEl.textContent  = count;
    if (gcWrap) gcWrap.style.display = '';
  }).catch(function () {});

  if (document.getElementById('dashboard-page')) {
    initDashboard();
  }
});
