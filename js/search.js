// Client-side question filter — pure data, no DOM
export function filterQuestions(questions, query, lang) {
  if (!query || !query.trim()) return questions;
  const q = query.trim().toLowerCase();
  return questions.filter(item => {
    const text = [
      item.q?.[lang], item.q?.ko, item.q?.en,
      item.a?.[lang], item.a?.ko, item.a?.en,
      ...(item.tags || [])
    ].join(' ').toLowerCase();
    return text.includes(q);
  });
}
