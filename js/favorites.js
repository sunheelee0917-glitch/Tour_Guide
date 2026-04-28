// localStorage-based favorites (persists across sessions)
const KEY = 'tourguide_favorites';

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || []; }
  catch { return []; }
}

function save(list) {
  localStorage.setItem(KEY, JSON.stringify(list));
}

export function toggle(questionId) {
  const list = load();
  const idx = list.indexOf(questionId);
  if (idx === -1) list.push(questionId);
  else list.splice(idx, 1);
  save(list);
  return idx === -1; // returns true if now favorited
}

export function isFavorite(questionId) {
  return load().includes(questionId);
}

export function getAll() {
  return load();
}

export function count() {
  return load().length;
}
