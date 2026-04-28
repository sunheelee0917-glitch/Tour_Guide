// Flashcard state machine — pure data, no DOM access
import { filterQuestions } from './search.js';

let questions = [];
let deck = [];
let cursor = 0;
let face = 'question'; // 'question' | 'answer'
let knownIds = new Set();
let categoryId = '';
let difficultyFilter = 'all'; // 'all' | 'easy' | 'medium' | 'hard'

export function loadDeck(categoryIdVal, questionsArray, searchQuery = '', diff = 'all') {
  categoryId = categoryIdVal;
  difficultyFilter = diff;
  questions = questionsArray;
  knownIds = new Set();
  cursor = 0;
  face = 'question';

  let filtered = filterQuestions(questionsArray, searchQuery, getCurrentLang());
  if (diff !== 'all') filtered = filtered.filter(q => q.difficulty === diff);

  deck = shuffle([...filtered]);
}

export function getCurrentCard() {
  return deck[cursor] || null;
}

export function getFace() {
  return face;
}

export function getCategoryId() {
  return categoryId;
}

export function reveal() {
  face = 'answer';
}

export function next() {
  if (deck.length === 0) return;
  cursor = (cursor + 1) % deck.length;
  face = 'question';
}

export function prev() {
  if (deck.length === 0) return;
  cursor = (cursor - 1 + deck.length) % deck.length;
  face = 'question';
}

export function markKnownCurrent() {
  const card = getCurrentCard();
  if (!card) return;
  knownIds.add(card.id);
  deck.splice(cursor, 1);
  if (deck.length === 0) return;
  if (cursor >= deck.length) cursor = 0;
  face = 'question';
}

export function getStats() {
  return {
    total: deck.length + knownIds.size,
    remaining: deck.length,
    known: knownIds.size,
    cursor
  };
}

export function getDeck() {
  return deck;
}

export function isFinished() {
  return deck.length === 0;
}

function getCurrentLang() {
  return localStorage.getItem('lang') || 'ko';
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
