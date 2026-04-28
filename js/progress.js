// sessionStorage-based progress tracker (resets per study session)
const KEY = 'tourguide_progress';

function load() {
  try { return JSON.parse(sessionStorage.getItem(KEY)) || {}; }
  catch { return {}; }
}

function save(data) {
  sessionStorage.setItem(KEY, JSON.stringify(data));
}

export function markSeen(categoryId, questionId) {
  const data = load();
  if (!data[categoryId]) data[categoryId] = { seen: [], known: [] };
  if (!data[categoryId].seen.includes(questionId)) {
    data[categoryId].seen.push(questionId);
  }
  save(data);
}

export function markKnown(categoryId, questionId) {
  const data = load();
  if (!data[categoryId]) data[categoryId] = { seen: [], known: [] };
  if (!data[categoryId].seen.includes(questionId)) {
    data[categoryId].seen.push(questionId);
  }
  if (!data[categoryId].known.includes(questionId)) {
    data[categoryId].known.push(questionId);
  }
  save(data);
}

export function getStats(categoryId) {
  const data = load();
  const cat = data[categoryId] || { seen: [], known: [] };
  return { seen: cat.seen.length, known: cat.known.length };
}

export function getOverallStats() {
  const data = load();
  let seen = 0, known = 0;
  for (const cat of Object.values(data)) {
    seen += cat.seen.length;
    known += cat.known.length;
  }
  return { seen, known };
}

export function reset() {
  sessionStorage.removeItem(KEY);
}
