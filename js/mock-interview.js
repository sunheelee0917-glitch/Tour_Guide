// Mock interview mode — timed random questions from all categories
import { filterQuestions } from './search.js';

const QUESTION_TIME = 120; // seconds per question
let questions = [];
let cursor = 0;
let face = 'question';
let timer = null;
let secondsLeft = QUESTION_TIME;
let onTick = null;
let onTimeUp = null;

export function setup(allQuestions, count = 8) {
  const shuffled = shuffle([...allQuestions]);
  questions = shuffled.slice(0, count);
  cursor = 0;
  face = 'question';
}

export function start(tickCb, timeUpCb) {
  onTick = tickCb;
  onTimeUp = timeUpCb;
  resetTimer();
}

export function getCurrentCard() {
  return questions[cursor] || null;
}

export function getFace() {
  return face;
}

export function reveal() {
  face = 'answer';
  stopTimer();
}

export function next() {
  cursor++;
  face = 'question';
  resetTimer();
  return cursor < questions.length;
}

export function stop() {
  stopTimer();
}

export function getProgress() {
  return { current: cursor + 1, total: questions.length, secondsLeft };
}

export function isLastCard() {
  return cursor === questions.length - 1;
}

function resetTimer() {
  stopTimer();
  secondsLeft = QUESTION_TIME;
  timer = setInterval(() => {
    secondsLeft--;
    if (onTick) onTick(secondsLeft);
    if (secondsLeft <= 0) {
      stopTimer();
      if (onTimeUp) onTimeUp();
    }
  }, 1000);
}

function stopTimer() {
  if (timer) { clearInterval(timer); timer = null; }
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
