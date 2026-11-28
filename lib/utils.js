export const OPTION_LABELS = ["ক", "খ", "গ", "ঘ"];
export const LETTERS = ["a", "b", "c", "d"];

export const SUBJECTS = [
  { key: "physics", bn: "পদার্থবিজ্ঞান", en: "Physics" },
  { key: "chemistry", bn: "রসায়ন", en: "Chemistry" },
  { key: "math", bn: "উচ্চতর গণিত", en: "Higher Math" },
];

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

export function bn(value) {
  return String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
}

export function bnSession(session) {
  if (!session) return "";
  const [y, s] = String(session).split("-");
  return s ? `${bn(y)}–${bn(s)}` : bn(session);
}

export function formatClock(totalSeconds) {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${bn(m)}:${bn(String(s).padStart(2, "0"))}`;
}

export function formatDuration(totalSeconds) {
  const sec = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m === 0) return `${bn(s)} সেকেন্ড`;
  return s ? `${bn(m)} মিনিট ${bn(s)} সেকেন্ড` : `${bn(m)} মিনিট`;
}

export function shuffle(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function correctIndices(question) {
  const accept = question.accept && question.accept.length ? question.accept : [question.answer];
  return accept.map((letter) => LETTERS.indexOf(letter)).filter((i) => i >= 0);
}

export function buildRunItems(pool, count, shuffleQuestions, shuffleOptions) {
  const selected = (shuffleQuestions ? shuffle(pool) : [...pool]).slice(0, count);
  return selected.map((q) => {
    const base = (q.options || []).map((text, orig) => ({ text, orig }));
    return {
      q,
      options: shuffleOptions ? shuffle(base) : base,
      correct: correctIndices(q),
    };
  });
}

export function correctAnswerText(question) {
  if (question.type === "written") return question.answer_text || "";
  if (question.flawed) return question.answer_text || "সঠিক উত্তর নেই";
  const idx = correctIndices(question);
  return idx
    .map((i) => `(${OPTION_LABELS[i]}) ${(question.options || [])[i] || ""}`)
    .join(" / ");
}
