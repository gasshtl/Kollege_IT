/* ============================================
   Matura Lernplattform — Main JavaScript
   ============================================ */

'use strict';

// ============================================
// Constants
// ============================================

const SUBJECTS = ['nsvs', 'dbi', 'medt', 'syp', 'pos', 'wir', 'tinf'];
const SUBJECT_COLORS = {
  nsvs: '#FF3E96',
  dbi: '#f59e0b',
  medt: '#97FFFF',
  syp: '#C0FF3E',
  pos: '#1E90FF',
  wir: '#AB82FF',
  tinf: '#f87171'
};
const TOTAL_QUESTIONS_PER_SUBJECT = 8;

// ============================================
// localStorage Utilities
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
// Stats Engine
// ============================================

function loadStats() {
  let completed = 0;
  let totalScore = 0;
  let scoreCount = 0;

  SUBJECTS.forEach(subject => {
    const score = getScore(subject);
    if (isCompleted(subject)) completed++;
    if (score) {
      const parsed = parseScore(score);
      if (parsed) {
        totalScore += parsed.percent;
        scoreCount++;
      }
    }
  });

  const avgScore = scoreCount > 0 ? Math.round(totalScore / scoreCount) : 0;
  const streak = calculateStreak();

  return {
    total: SUBJECTS.length,
    completed,
    avgScore,
    streak
  };
}

function calculateStreak() {
  // Simple streak: number of days in a row with activity
  const lastActivity = localStorage.getItem('last_activity_date');
  const streak = parseInt(localStorage.getItem('study_streak') || '0', 10);

  const today = new Date().toDateString();
  const yesterday = new Date(Date.now() - 86400000).toDateString();

  if (!lastActivity) {
    return streak;
  }

  if (lastActivity === today) {
    return streak;
  } else if (lastActivity === yesterday) {
    return streak;
  } else {
    return 0;
  }
}

function recordActivity() {
  const today = new Date().toDateString();
  const lastActivity = localStorage.getItem('last_activity_date');
  const yesterday = new Date(Date.now() - 86400000).toDateString();

  let streak = parseInt(localStorage.getItem('study_streak') || '0', 10);

  if (lastActivity === today) {
    // Already recorded today
  } else if (lastActivity === yesterday) {
    // Consecutive day
    streak += 1;
  } else {
    // Streak broken or new
    streak = 1;
  }

  localStorage.setItem('last_activity_date', today);
  localStorage.setItem('study_streak', String(streak));
}

// ============================================
// Dashboard Stats Update
// ============================================

function updateDashboardStats() {
  const stats = loadStats();

  const totalEl = document.getElementById('stat-total');
  const completedEl = document.getElementById('stat-completed');
  const avgEl = document.getElementById('stat-avg');
  const streakEl = document.getElementById('stat-streak');

  if (totalEl) animateNumber(totalEl, stats.total);
  if (completedEl) animateNumber(completedEl, stats.completed);
  if (avgEl) {
    setTimeout(() => {
      avgEl.textContent = stats.avgScore + '%';
    }, 300);
  }
  if (streakEl) {
    setTimeout(() => {
      streakEl.textContent = stats.streak + ' 🔥';
    }, 400);
  }
}

function animateNumber(el, target) {
  const duration = 600;
  const start = 0;
  const startTime = performance.now();

  function update(currentTime) {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.round(start + (target - start) * eased);
    if (progress < 1) requestAnimationFrame(update);
  }

  requestAnimationFrame(update);
}

// ============================================
// Progress Bars on Dashboard
// ============================================

function updateProgressBars() {
  SUBJECTS.forEach(subject => {
    const bar = document.querySelector(`[data-subject="${subject}"] .progress-fill`);
    const label = document.querySelector(`[data-subject="${subject}"] .progress-label`);

    if (!bar) return;

    const score = getScore(subject);
    const color = SUBJECT_COLORS[subject] || '#64748b';
    bar.style.setProperty('--accent-color', color);
    bar.style.background = color;

    if (score) {
      const parsed = parseScore(score);
      if (parsed) {
        setTimeout(() => {
          bar.style.width = parsed.percent + '%';
        }, 200);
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

/**
 * renderQuiz - Main quiz engine
 * @param {Array} quizData - Array of question objects
 * @param {string} containerId - ID of container element
 * @param {string} subject - Subject key (e.g. 'nsvs')
 */
function renderQuiz(quizData, containerId, subject) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const color = SUBJECT_COLORS[subject] || '#64748b';
  let currentQuestion = 0;
  let score = 0;
  let answered = false;

  // Set CSS variable for accent color on container
  container.style.setProperty('--accent-color', color);

  function render() {
    if (currentQuestion >= quizData.length) {
      showResult();
      return;
    }

    const q = quizData[currentQuestion];
    const progress = ((currentQuestion) / quizData.length) * 100;

    container.innerHTML = `
      <div class="quiz-header">
        <div class="quiz-title">
          <span>📝</span> Quiz
        </div>
        <div class="quiz-progress-text">
          Frage ${currentQuestion + 1} von ${quizData.length}
        </div>
      </div>
      <div class="quiz-progress-bar">
        <div class="quiz-progress-fill" style="width: ${progress}%; background: ${color}"></div>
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
          </div>
        `).join('')}
      </div>
      <div class="quiz-nav">
        <button class="btn btn-primary" id="next-btn" disabled style="background: ${color}; opacity: 0.4">
          ${currentQuestion === quizData.length - 1 ? 'Ergebnis anzeigen' : 'Nächste Frage'} →
        </button>
      </div>
    `;

    answered = false;

    // Attach event listeners
    const options = container.querySelectorAll('.quiz-option');
    const nextBtn = container.querySelector('#next-btn');

    options.forEach(option => {
      option.addEventListener('click', () => handleAnswer(option, options, nextBtn, q));
      option.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleAnswer(option, options, nextBtn, q);
        }
      });
    });

    nextBtn.addEventListener('click', () => {
      currentQuestion++;
      render();
    });
  }

  function handleAnswer(selected, allOptions, nextBtn, q) {
    if (answered) return;
    answered = true;

    const selectedIndex = parseInt(selected.dataset.index, 10);
    const isCorrect = selectedIndex === q.correctIndex;

    if (isCorrect) score++;

    // Mark options
    allOptions.forEach((opt, i) => {
      opt.classList.add('disabled');
      if (i === q.correctIndex) {
        opt.classList.add('correct');
      } else if (i === selectedIndex && !isCorrect) {
        opt.classList.add('wrong');
      } else {
        opt.classList.add('dimmed');
      }
    });

    // Enable next button
    nextBtn.disabled = false;
    nextBtn.style.opacity = '1';

    // Record activity
    recordActivity();
  }

  function showResult() {
    // Save score
    setScore(subject, score, quizData.length);
    recordActivity();

    const percent = Math.round((score / quizData.length) * 100);
    let emoji, message, scoreClass;

    if (percent >= 90) {
      emoji = '🏆';
      message = 'Ausgezeichnet! Du bist bereit für die Matura!';
      scoreClass = '';
    } else if (percent >= 75) {
      emoji = '🎉';
      message = 'Sehr gut! Noch ein bisschen üben und du bist perfekt!';
      scoreClass = '';
    } else if (percent >= 50) {
      emoji = '👍';
      message = 'Gut gemacht! Wiederhol die schwachen Stellen.';
      scoreClass = 'medium';
    } else {
      emoji = '📚';
      message = 'Noch mehr Übung nötig — du schaffst das!';
      scoreClass = 'poor';
    }

    // Trigger confetti if score >= 75%
    if (percent >= 75) {
      launchConfetti(color);
    }

    container.innerHTML = `
      <div class="quiz-result">
        <span class="quiz-result-emoji">${emoji}</span>
        <div class="quiz-result-score ${scoreClass}">${score}/${quizData.length}</div>
        <div class="quiz-result-message">${message}</div>
        <div class="quiz-result-sub">${percent}% richtig beantwortet</div>
        <div class="quiz-result-actions">
          <button class="btn btn-primary" id="retry-btn" style="background: ${color}">
            🔄 Nochmal versuchen
          </button>
          <a href="../index.html" class="btn btn-secondary">
            🏠 Zurück zur Übersicht
          </a>
        </div>
      </div>
    `;

    // Update progress bars if on dashboard
    updateProgressBars();

    container.querySelector('#retry-btn').addEventListener('click', () => {
      currentQuestion = 0;
      score = 0;
      answered = false;
      render();
    });
  }

  render();
}

// ============================================
// Confetti Effect
// ============================================

function launchConfetti(primaryColor) {
  const container = document.createElement('div');
  container.className = 'confetti-container';
  document.body.appendChild(container);

  const colors = [primaryColor, '#FF3E96', '#f59e0b', '#22c55e', '#3b82f6', '#c084fc', '#f87171'];
  const pieces = 80;

  for (let i = 0; i < pieces; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';

    const color = colors[Math.floor(Math.random() * colors.length)];
    const left = Math.random() * 100;
    const delay = Math.random() * 3;
    const duration = 2 + Math.random() * 3;
    const size = 6 + Math.random() * 8;
    const rotation = Math.random() > 0.5 ? 'border-radius: 50%' : '';

    piece.style.cssText = `
      left: ${left}%;
      background: ${color};
      animation-duration: ${duration}s;
      animation-delay: ${delay}s;
      width: ${size}px;
      height: ${size}px;
      ${rotation}
    `;

    container.appendChild(piece);
  }

  // Remove after animation
  setTimeout(() => {
    if (container.parentNode) {
      container.parentNode.removeChild(container);
    }
  }, 6000);
}

// ============================================
// Copy to Clipboard
// ============================================

function initCopyButtons() {
  document.querySelectorAll('.copy-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const pre = btn.closest('.code-block-wrapper').querySelector('pre');
      const text = pre.innerText || pre.textContent;

      navigator.clipboard.writeText(text).then(() => {
        btn.textContent = '✓ Kopiert!';
        btn.classList.add('copied');
        setTimeout(() => {
          btn.textContent = 'Kopieren';
          btn.classList.remove('copied');
        }, 2000);
      }).catch(() => {
        // Fallback for older browsers
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        btn.textContent = '✓ Kopiert!';
        btn.classList.add('copied');
        setTimeout(() => {
          btn.textContent = 'Kopieren';
          btn.classList.remove('copied');
        }, 2000);
      });
    });
  });
}

// ============================================
// Tabs
// ============================================

function initTabs() {
  document.querySelectorAll('.tabs').forEach(tabGroup => {
    const buttons = tabGroup.querySelectorAll('.tab-btn');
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
// Subject Page Init
// ============================================

function initSubjectPage(subject) {
  const color = SUBJECT_COLORS[subject] || '#64748b';

  // Set accent color on body/root for subject-specific styling
  document.documentElement.style.setProperty('--accent-color', color);

  // Update back-to-top behavior
  recordActivity();
}

// ============================================
// Dashboard Init
// ============================================

function initDashboard() {
  updateDashboardStats();
  updateProgressBars();
}

// ============================================
// DOM Ready
// ============================================

document.addEventListener('DOMContentLoaded', () => {
  // Init copy buttons if present
  initCopyButtons();

  // Init tabs if present
  initTabs();

  // Check if we're on dashboard
  if (document.getElementById('dashboard-page')) {
    initDashboard();
  }
});
