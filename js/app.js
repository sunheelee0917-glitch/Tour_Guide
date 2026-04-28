import * as flashcard from './flashcard.js';
import * as mockInterview from './mock-interview.js';
import * as favorites from './favorites.js';
import * as progress from './progress.js';
import { filterQuestions } from './search.js';

// ── State ─────────────────────────────────────────────────────────────────────
let currentLang = localStorage.getItem('lang') || 'ko';
let currentView = 'home'; // 'home' | 'practice' | 'mock' | 'favorites'
let categories = [];
let loadedQuestions = {}; // { categoryId: questions[] }
let allQuestionsCache = []; // flat list for mock interview / search
let searchDebounce = null;
let currentDifficulty = 'all';

// ── Language helper ────────────────────────────────────────────────────────────
export function t(obj) {
  if (!obj) return '';
  return obj[currentLang] || obj.ko || '';
}

function setLang(lang) {
  currentLang = lang;
  localStorage.setItem('lang', lang);
  document.documentElement.lang = lang;
  renderCurrentView();
  updateLangToggle();
}

function updateLangToggle() {
  const btn = document.getElementById('lang-toggle');
  if (btn) btn.textContent = currentLang === 'ko' ? 'EN' : '한국어';
  updateStaticLabels();
}

const LABELS = {
  ko: {
    logoText: '면접 준비',
    homeTitle: '2026 관광통역안내사 면접 준비',
    homeSubtitle: '카테고리를 선택하여 플래시카드 학습을 시작하세요',
    mockBtnLabel: '모의 면접 시작',
    favBtnLabel: '즐겨찾기 보기',
    backLabel: '홈으로',
    revealLabel: '정답 보기',
    nextLabel: '다음 문제',
    prevLabel: '이전',
    knownLabel: '알았어요',
    answerLabel: '정답',
    mockTitle: '🎙️ 모의 면접',
    mockAnswerLabel: '정답',
    mockRevealLabel: '정답 보기',
    mockNextLabel: '다음 문제',
    mockStopLabel: '면접 종료',
    favoritesTitle: '★ 즐겨찾기',
    navMockLabel: '모의 면접',
    navFavLabel: '즐겨찾기',
    keyboardHint: 'Space: 정답/다음 · ←→: 탐색 · K: 완료 표시 · Shift+D: 디버그',
  },
  en: {
    logoText: 'Exam Prep',
    homeTitle: '2026 Tourism Guide Exam Prep',
    homeSubtitle: 'Choose a category to start flashcard practice',
    mockBtnLabel: 'Start Mock Interview',
    favBtnLabel: 'View Favorites',
    backLabel: 'Home',
    revealLabel: 'Reveal Answer',
    nextLabel: 'Next',
    prevLabel: 'Prev',
    knownLabel: 'Got It',
    answerLabel: 'Answer',
    mockTitle: '🎙️ Mock Interview',
    mockAnswerLabel: 'Answer',
    mockRevealLabel: 'Reveal Answer',
    mockNextLabel: 'Next',
    mockStopLabel: 'End Interview',
    favoritesTitle: '★ Favorites',
    navMockLabel: 'Mock',
    navFavLabel: 'Favorites',
    keyboardHint: 'Space: reveal/next · ←→: navigate · K: mark known · Shift+D: debug',
  }
};

function updateStaticLabels() {
  const L = LABELS[currentLang];
  const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  set('logo-text', L.logoText);
  set('home-title', L.homeTitle);
  set('home-subtitle', L.homeSubtitle);
  set('mock-btn-label', L.mockBtnLabel);
  set('fav-btn-label', L.favBtnLabel);
  set('back-label', L.backLabel);
  set('reveal-label', L.revealLabel);
  set('next-label', L.nextLabel);
  set('prev-label', L.prevLabel);
  set('known-label', L.knownLabel);
  set('answer-label', L.answerLabel);
  set('mock-title', L.mockTitle);
  set('mock-answer-label', L.mockAnswerLabel);
  set('mock-reveal-label', L.mockRevealLabel);
  set('mock-next-label', L.mockNextLabel);
  set('mock-stop-label', L.mockStopLabel);
  set('favorites-title', L.favoritesTitle);
  set('keyboard-hint', L.keyboardHint);
  const mockNav = document.querySelector('.nav-mock-label');
  if (mockNav) mockNav.textContent = L.navMockLabel;
  const favNav = document.querySelector('.nav-fav-label');
  if (favNav) favNav.textContent = L.navFavLabel;
  const searchInput = document.getElementById('practice-search');
  if (searchInput) searchInput.placeholder = currentLang === 'ko' ? '🔍 검색...' : '🔍 Search...';
  const favEmpty = document.getElementById('favorites-empty');
  if (favEmpty) favEmpty.textContent = currentLang === 'ko'
    ? '즐겨찾기한 문항이 없습니다. 학습 중 ☆ 버튼으로 추가하세요.'
    : 'No favorites yet. Click ☆ while studying to add questions.';
}

// ── Error logging ──────────────────────────────────────────────────────────────
const LOG_KEY = 'tourguide_errorlog';
function logError(context, err) {
  try {
    const logs = JSON.parse(localStorage.getItem(LOG_KEY) || '[]');
    logs.unshift({ ts: new Date().toISOString(), context, message: err?.message || String(err) });
    localStorage.setItem(LOG_KEY, JSON.stringify(logs.slice(0, 50)));
  } catch { /* silently ignore */ }
}
window.onerror = (msg, src, line, col, err) => logError('window.onerror', err || msg);
window.addEventListener('unhandledrejection', e => logError('unhandledrejection', e.reason));

// ── View switcher ──────────────────────────────────────────────────────────────
function showView(id) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  const el = document.getElementById('view-' + id);
  if (el) el.classList.add('active');
}

function renderCurrentView() {
  if (currentView === 'home') renderHome();
  else if (currentView === 'practice') renderPractice();
  else if (currentView === 'mock') renderMock();
  else if (currentView === 'favorites') renderFavorites();
}

// ── Home view ──────────────────────────────────────────────────────────────────
function renderHome() {
  showView('home');
  currentView = 'home';
  const grid = document.getElementById('category-grid');
  if (!grid) return;

  grid.innerHTML = categories.map(cat => `
    <div class="category-card" data-id="${cat.id}">
      <div class="cat-icon">${cat.icon}</div>
      <div class="cat-label">${t(cat.label)}</div>
      <div class="cat-desc">${t(cat.description)}</div>
      <div class="cat-stats">${getCatProgressBadge(cat.id)}</div>
    </div>
  `).join('');

  grid.querySelectorAll('.category-card').forEach(card => {
    card.addEventListener('click', () => openCategory(card.dataset.id));
  });

  updateOverallProgress();
}

function getCatProgressBadge(catId) {
  const stats = progress.getStats(catId);
  if (stats.seen === 0) return currentLang === 'ko' ? '아직 시작 안 함' : 'Not started';
  return currentLang === 'ko'
    ? `${stats.seen}문항 학습 · ${stats.known}문항 완료`
    : `${stats.seen} seen · ${stats.known} known`;
}

function updateOverallProgress() {
  const stats = progress.getOverallStats();
  const el = document.getElementById('overall-progress');
  if (!el) return;
  el.textContent = currentLang === 'ko'
    ? `전체 진도: ${stats.seen}문항 학습`
    : `Overall: ${stats.seen} studied`;
}

// ── Load category data ─────────────────────────────────────────────────────────
async function loadCategory(catId) {
  if (loadedQuestions[catId]) return loadedQuestions[catId];
  const cat = categories.find(c => c.id === catId);
  if (!cat) return [];
  try {
    const res = await fetch(cat.file);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    loadedQuestions[catId] = data.questions || [];
    // update flat cache
    allQuestionsCache = Object.values(loadedQuestions).flat();
    return loadedQuestions[catId];
  } catch (err) {
    logError('loadCategory:' + catId, err);
    return [];
  }
}

// ── Practice view ──────────────────────────────────────────────────────────────
async function openCategory(catId, searchQuery = '', diff = 'all') {
  const questions = await loadCategory(catId);
  currentDifficulty = diff;
  flashcard.loadDeck(catId, questions, searchQuery, diff);
  currentView = 'practice';
  showView('practice');
  renderPractice();
}

function renderPractice() {
  showView('practice');

  const catId = flashcard.getCategoryId();
  const cat = categories.find(c => c.id === catId) || {};
  const card = flashcard.getCurrentCard();
  const stats = flashcard.getStats();
  const face = flashcard.getFace();

  // Header
  const catLabel = document.getElementById('practice-cat-label');
  if (catLabel) catLabel.textContent = `${cat.icon || ''} ${t(cat.label)}`;

  // Progress bar
  const progressBar = document.getElementById('practice-progress-bar');
  const progressText = document.getElementById('practice-progress-text');
  const pct = stats.total > 0 ? Math.round((stats.known / stats.total) * 100) : 0;
  if (progressBar) progressBar.style.width = pct + '%';
  if (progressText) progressText.textContent = `${stats.known} / ${stats.total}`;

  // Search box
  const searchInput = document.getElementById('practice-search');

  // Difficulty filter
  renderDifficultyFilter(catId);

  // Card
  if (flashcard.isFinished()) {
    renderPracticeFinished(stats);
    return;
  }

  if (!card) return;
  progress.markSeen(catId, card.id);

  const questionEl = document.getElementById('card-question');
  const answerEl = document.getElementById('card-answer');
  const revealBtn = document.getElementById('btn-reveal');
  const nextBtn = document.getElementById('btn-next');
  const prevBtn = document.getElementById('btn-prev');
  const knownBtn = document.getElementById('btn-known');
  const favBtn = document.getElementById('btn-fav');
  const cardEl = document.getElementById('flashcard');
  const diffBadge = document.getElementById('card-difficulty');
  const cardNum = document.getElementById('card-number');

  if (questionEl) questionEl.textContent = t(card.q);
  if (answerEl) answerEl.textContent = t(card.a);
  if (cardNum) cardNum.textContent = `${stats.cursor + 1} / ${stats.remaining}`;

  if (diffBadge) {
    diffBadge.textContent = card.difficulty || '';
    diffBadge.className = 'difficulty-badge ' + (card.difficulty || '');
  }

  if (cardEl) cardEl.classList.toggle('flipped', face === 'answer');
  if (revealBtn) revealBtn.style.display = face === 'question' ? 'inline-flex' : 'none';
  if (nextBtn) nextBtn.style.display = face === 'answer' ? 'inline-flex' : 'none';
  if (knownBtn) knownBtn.style.display = face === 'answer' ? 'inline-flex' : 'none';

  if (favBtn) {
    const isFav = favorites.isFavorite(card.id);
    favBtn.textContent = isFav ? '★' : '☆';
    favBtn.title = isFav
      ? (currentLang === 'ko' ? '즐겨찾기 해제' : 'Remove favorite')
      : (currentLang === 'ko' ? '즐겨찾기 추가' : 'Add to favorites');
    favBtn.classList.toggle('favorited', isFav);
  }
}

function renderDifficultyFilter(catId) {
  const filterEl = document.getElementById('difficulty-filter');
  if (!filterEl) return;
  const labels = {
    all: { ko: '전체', en: 'All' },
    easy: { ko: '쉬움', en: 'Easy' },
    medium: { ko: '보통', en: 'Medium' },
    hard: { ko: '어려움', en: 'Hard' }
  };
  filterEl.innerHTML = ['all', 'easy', 'medium', 'hard'].map(d => `
    <button class="diff-btn${currentDifficulty === d ? ' active' : ''}" data-diff="${d}">
      ${labels[d][currentLang]}
    </button>
  `).join('');

  filterEl.querySelectorAll('.diff-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const searchInput = document.getElementById('practice-search');
      openCategory(catId, searchInput?.value || '', btn.dataset.diff);
    });
  });
}

function renderPracticeFinished(stats) {
  const cardArea = document.getElementById('card-area');
  if (!cardArea) return;
  const pct = stats.total > 0 ? Math.round((stats.known / stats.total) * 100) : 0;
  cardArea.innerHTML = `
    <div class="finished-screen">
      <div class="finished-icon">🎉</div>
      <h2>${currentLang === 'ko' ? '학습 완료!' : 'Session Complete!'}</h2>
      <p>${currentLang === 'ko' ? `${stats.total}문항 중 ${stats.known}문항 완료 (${pct}%)` : `Completed ${stats.known} of ${stats.total} (${pct}%)`}</p>
      <button class="btn-primary" id="btn-restart">${currentLang === 'ko' ? '다시 시작' : 'Restart'}</button>
    </div>
  `;
  document.getElementById('btn-restart')?.addEventListener('click', () => {
    const catId = flashcard.getCategoryId();
    openCategory(catId, '', 'all');
  });
}

// ── Mock Interview view ────────────────────────────────────────────────────────
async function openMockInterview() {
  // Load all categories if not loaded
  await Promise.all(categories.map(c => loadCategory(c.id)));
  mockInterview.setup(allQuestionsCache, 8);
  currentView = 'mock';
  showView('mock');
  renderMock();

  mockInterview.start(
    (secsLeft) => {
      const timerEl = document.getElementById('mock-timer');
      if (timerEl) {
        timerEl.textContent = formatTime(secsLeft);
        timerEl.classList.toggle('warning', secsLeft <= 30);
      }
    },
    () => {
      const timerEl = document.getElementById('mock-timer');
      if (timerEl) timerEl.textContent = currentLang === 'ko' ? '시간 초과!' : 'Time up!';
      mockInterview.reveal();
      renderMock();
    }
  );
}

function renderMock() {
  showView('mock');
  const card = mockInterview.getCurrentCard();
  const prog = mockInterview.getProgress();
  const face = mockInterview.getFace();

  const numEl = document.getElementById('mock-question-num');
  const qEl = document.getElementById('mock-question');
  const aEl = document.getElementById('mock-answer');
  const revealBtn = document.getElementById('mock-btn-reveal');
  const nextBtn = document.getElementById('mock-btn-next');
  const cardEl = document.getElementById('mock-flashcard');
  const timerEl = document.getElementById('mock-timer');

  if (numEl) numEl.textContent = `${prog.current} / ${prog.total}`;
  if (timerEl && face === 'question') timerEl.textContent = formatTime(prog.secondsLeft);

  if (!card) {
    renderMockFinished();
    return;
  }

  if (qEl) qEl.textContent = t(card.q);
  if (aEl) aEl.textContent = t(card.a);
  if (cardEl) cardEl.classList.toggle('flipped', face === 'answer');
  if (revealBtn) revealBtn.style.display = face === 'question' ? 'inline-flex' : 'none';
  if (nextBtn) {
    nextBtn.style.display = face === 'answer' ? 'inline-flex' : 'none';
    nextBtn.textContent = mockInterview.isLastCard()
      ? (currentLang === 'ko' ? '결과 보기' : 'See Results')
      : (currentLang === 'ko' ? '다음 문제' : 'Next');
  }
}

function renderMockFinished() {
  const area = document.getElementById('mock-card-area');
  if (!area) return;
  area.innerHTML = `
    <div class="finished-screen">
      <div class="finished-icon">🎯</div>
      <h2>${currentLang === 'ko' ? '모의 면접 완료!' : 'Mock Interview Complete!'}</h2>
      <p>${currentLang === 'ko' ? '수고하셨습니다! 실제 면접도 잘 하실 수 있을 거예요.' : 'Well done! You\'re ready for the real interview.'}</p>
      <button class="btn-primary" id="mock-btn-again">${currentLang === 'ko' ? '다시 도전' : 'Try Again'}</button>
      <button class="btn-secondary" id="mock-btn-home">${currentLang === 'ko' ? '홈으로' : 'Home'}</button>
    </div>
  `;
  document.getElementById('mock-btn-again')?.addEventListener('click', openMockInterview);
  document.getElementById('mock-btn-home')?.addEventListener('click', () => renderHome());
}

function formatTime(secs) {
  const m = Math.floor(secs / 60).toString().padStart(2, '0');
  const s = (secs % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

// ── Favorites view ─────────────────────────────────────────────────────────────
async function renderFavorites() {
  showView('favorites');
  currentView = 'favorites';
  // Load all categories to have data
  await Promise.all(categories.map(c => loadCategory(c.id)));

  const favIds = favorites.getAll();
  const favQuestions = allQuestionsCache.filter(q => favIds.includes(q.id));

  const list = document.getElementById('favorites-list');
  const emptyEl = document.getElementById('favorites-empty');
  if (!list) return;

  if (favQuestions.length === 0) {
    list.innerHTML = '';
    if (emptyEl) emptyEl.style.display = 'block';
    return;
  }
  if (emptyEl) emptyEl.style.display = 'none';

  list.innerHTML = favQuestions.map(q => `
    <div class="fav-item">
      <div class="fav-q">${t(q.q)}</div>
      <div class="fav-a fav-a-hidden">${t(q.a)}</div>
      <div class="fav-actions">
        <button class="fav-toggle-ans" data-id="${q.id}">${currentLang === 'ko' ? '정답 보기' : 'Show Answer'}</button>
        <button class="fav-remove" data-id="${q.id}">✕</button>
      </div>
    </div>
  `).join('');

  list.querySelectorAll('.fav-toggle-ans').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.fav-item');
      const ansEl = item.querySelector('.fav-a');
      const hidden = ansEl.classList.toggle('fav-a-hidden');
      btn.textContent = hidden
        ? (currentLang === 'ko' ? '정답 보기' : 'Show Answer')
        : (currentLang === 'ko' ? '정답 숨기기' : 'Hide Answer');
    });
  });

  list.querySelectorAll('.fav-remove').forEach(btn => {
    btn.addEventListener('click', () => {
      favorites.toggle(btn.dataset.id);
      renderFavorites();
    });
  });
}

// ── Debug panel (Shift+D) ──────────────────────────────────────────────────────
function showDebugPanel() {
  let panel = document.getElementById('debug-panel');
  if (panel) { panel.remove(); return; }
  const logs = JSON.parse(localStorage.getItem('tourguide_errorlog') || '[]');
  panel = document.createElement('div');
  panel.id = 'debug-panel';
  panel.innerHTML = `
    <div class="debug-header">Error Log (last 50) <button id="debug-close">✕</button></div>
    <div class="debug-body">${logs.length === 0 ? '<em>No errors</em>' : logs.map(l =>
      `<div class="debug-entry"><span class="debug-ts">${l.ts}</span> [${l.context}] ${l.message}</div>`
    ).join('')}</div>
  `;
  document.body.appendChild(panel);
  document.getElementById('debug-close')?.addEventListener('click', () => panel.remove());
}

// ── Event wiring ───────────────────────────────────────────────────────────────
function wireEvents() {
  // Language toggle
  document.getElementById('lang-toggle')?.addEventListener('click', () => {
    setLang(currentLang === 'ko' ? 'en' : 'ko');
  });

  // Nav: home
  document.getElementById('nav-home')?.addEventListener('click', () => {
    mockInterview.stop();
    renderHome();
  });

  // Nav: mock interview
  document.getElementById('nav-mock')?.addEventListener('click', openMockInterview);
  document.getElementById('home-btn-mock')?.addEventListener('click', openMockInterview);

  // Nav: favorites
  document.getElementById('nav-favorites')?.addEventListener('click', renderFavorites);
  document.getElementById('home-btn-favorites')?.addEventListener('click', renderFavorites);

  // Practice: reveal
  document.getElementById('btn-reveal')?.addEventListener('click', () => {
    flashcard.reveal();
    renderPractice();
  });

  // Practice: next
  document.getElementById('btn-next')?.addEventListener('click', () => {
    flashcard.next();
    renderPractice();
  });

  // Practice: prev
  document.getElementById('btn-prev')?.addEventListener('click', () => {
    flashcard.prev();
    renderPractice();
  });

  // Practice: mark known
  document.getElementById('btn-known')?.addEventListener('click', () => {
    const card = flashcard.getCurrentCard();
    if (card) progress.markKnown(flashcard.getCategoryId(), card.id);
    flashcard.markKnownCurrent();
    renderPractice();
  });

  // Practice: favorite
  document.getElementById('btn-fav')?.addEventListener('click', () => {
    const card = flashcard.getCurrentCard();
    if (card) {
      favorites.toggle(card.id);
      renderPractice();
    }
  });

  // Practice: back to home
  document.getElementById('btn-back-home')?.addEventListener('click', () => {
    renderHome();
  });

  // Practice: search
  const searchInput = document.getElementById('practice-search');
  searchInput?.addEventListener('input', () => {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => {
      const catId = flashcard.getCategoryId();
      openCategory(catId, searchInput.value, currentDifficulty);
    }, 250);
  });

  // Mock interview buttons
  document.getElementById('mock-btn-reveal')?.addEventListener('click', () => {
    mockInterview.reveal();
    renderMock();
  });

  document.getElementById('mock-btn-next')?.addEventListener('click', () => {
    const hasNext = mockInterview.next();
    if (hasNext) renderMock();
    else renderMockFinished();
  });

  document.getElementById('mock-btn-stop')?.addEventListener('click', () => {
    mockInterview.stop();
    renderHome();
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', e => {
    if (e.shiftKey && e.key === 'D') { showDebugPanel(); return; }

    if (currentView === 'practice') {
      if (e.key === ' ') {
        e.preventDefault();
        if (flashcard.getFace() === 'question') { flashcard.reveal(); }
        else { flashcard.next(); }
        renderPractice();
      } else if (e.key === 'ArrowRight') {
        flashcard.next(); renderPractice();
      } else if (e.key === 'ArrowLeft') {
        flashcard.prev(); renderPractice();
      } else if (e.key.toLowerCase() === 'k' && flashcard.getFace() === 'answer') {
        const card = flashcard.getCurrentCard();
        if (card) progress.markKnown(flashcard.getCategoryId(), card.id);
        flashcard.markKnownCurrent();
        renderPractice();
      }
    }

    if (currentView === 'mock') {
      if (e.key === ' ') {
        e.preventDefault();
        if (mockInterview.getFace() === 'question') {
          mockInterview.reveal(); renderMock();
        } else {
          const hasNext = mockInterview.next();
          if (hasNext) renderMock(); else renderMockFinished();
        }
      }
    }
  });
}

// ── Bootstrap ─────────────────────────────────────────────────────────────────
async function init() {
  document.documentElement.lang = currentLang;
  updateLangToggle();
  updateStaticLabels();

  try {
    const res = await fetch('data/categories.json');
    categories = await res.json();
  } catch (err) {
    logError('init:fetchCategories', err);
    categories = [];
  }

  wireEvents();
  renderHome();
}

document.addEventListener('DOMContentLoaded', init);
