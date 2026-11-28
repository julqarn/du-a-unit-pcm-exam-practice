import crypto from "crypto";
import questions from "../data/questions.json";

const SECRET = process.env.QUESTION_TOKEN_SECRET || "pcm-server-only-secret";
const LETTERS = ["a", "b", "c", "d"];
const OPTION_LABELS = ["ক", "খ", "গ", "ঘ"];
const SUBJECT_KEYS = ["physics", "chemistry", "math"];

export const NO_STORE = { "Cache-Control": "no-store" };

export function imageToken(id, purpose) {
  const exp = Math.floor(Date.now() / 1000) + 600;
  const sig = crypto.createHmac("sha256", SECRET).update(`img:${purpose}:${id}:${exp}`).digest("hex").slice(0, 24);
  return `${exp}.${sig}`;
}

export function verifyImageToken(id, purpose, token) {
  if (!token) return false;
  const [expText, sig] = String(token).split(".");
  const exp = Number(expText);
  if (!exp || exp < Math.floor(Date.now() / 1000)) return false;
  const expected = crypto.createHmac("sha256", SECRET).update(`img:${purpose}:${id}:${exp}`).digest("hex").slice(0, 24);
  return sig === expected;
}

export function questionImageUrl(id) {
  return `/api/img/question/${id}?t=${imageToken(id, "question")}`;
}

export function explanationImageUrl(id) {
  return `/api/img/explanation/${id}?t=${imageToken(id, "explanation")}`;
}

export function getQuestionById(id) {
  return questions.find((item) => item.id === id) || null;
}

export function optionKey(id, orig) {
  return crypto.createHmac("sha256", SECRET).update(`${id}:${orig}`).digest("hex").slice(0, 20);
}

function correctIndices(q) {
  const accept = q.accept && q.accept.length ? q.accept : [q.answer];
  return accept.map((letter) => LETTERS.indexOf(letter)).filter((i) => i >= 0);
}

function shuffle(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function publicQuestion(q) {
  return {
    id: q.id,
    subject: q.subject,
    subject_bn: q.subject_bn,
    chapter: q.chapter,
    chapter_bn: q.chapter_bn,
    session: q.session,
    difficulty: q.difficulty,
    difficulty_bn: q.difficulty_bn,
    type: q.type,
    q_no: q.q_no,
    image: questionImageUrl(q.id),
    repeat_note: q.repeat_note || "",
    flawed: Boolean(q.flawed),
  };
}

export function explanationFor(q) {
  let answerText;
  if (q.type === "written") answerText = q.answer_text || "";
  else if (q.flawed) answerText = q.answer_text || "সঠিক উত্তর নেই";
  else {
    answerText = correctIndices(q)
      .map((i) => `(${OPTION_LABELS[i]}) ${(q.options || [])[i] || ""}`)
      .join(" / ");
  }
  const sections = [
    ["ধারণা", q.concept],
    ["ধাপে ধাপে সমাধান", q.solution],
    ["শর্টকাট", q.shortcut],
    ["বিশেষজ্ঞ মন্তব্য", q.expert],
    ["বিকল্প পদ্ধতি", q.alternative],
    ["উন্নত জ্ঞান", q.advanced],
  ]
    .filter(([, value]) => value)
    .map(([label, value]) => ({ label, value }));
  return { answerText, flawed: Boolean(q.flawed), answerNote: q.answer_note || "", sections };
}

export function getMeta() {
  const counts = {};
  const chaptersBySubject = {};
  for (const key of SUBJECT_KEYS) {
    counts[key] = {
      mcq: questions.filter((q) => q.subject === key && q.type === "mcq").length,
      written: questions.filter((q) => q.subject === key && q.type === "written").length,
    };
    const seen = new Map();
    for (const q of questions) {
      if (q.subject === key && !seen.has(q.chapter)) seen.set(q.chapter, q.chapter_bn);
    }
    chaptersBySubject[key] = [...seen.entries()].sort((a, b) => a[0] - b[0]).map(([n, title]) => ({ n, title }));
  }
  return {
    total: questions.length,
    mcq: questions.filter((q) => q.type === "mcq").length,
    written: questions.filter((q) => q.type === "written").length,
    counts,
    chaptersBySubject,
    sessions: [...new Set(questions.map((q) => q.session))].sort(),
  };
}

export function filterPool({ subjects = [], chapters = [], session = "all", difficulty = "all", ids = null } = {}) {
  if (ids && ids.length) {
    const wanted = new Set(ids);
    return questions.filter((q) => wanted.has(q.id) && q.type === "mcq" && !q.flawed);
  }
  return questions.filter((q) => {
    if (q.type !== "mcq" || q.flawed) return false;
    if (subjects.length && !subjects.includes(q.subject)) return false;
    if (chapters.length && !chapters.includes(`${q.subject}-${q.chapter}`)) return false;
    if (session !== "all" && q.session !== session) return false;
    if (difficulty !== "all" && q.difficulty !== difficulty) return false;
    return true;
  });
}

export function buildItems(pool, count, shuffleQuestions = true, shuffleOptions = true) {
  const selected = (shuffleQuestions ? shuffle(pool) : [...pool]).slice(0, Math.max(0, count));
  return selected.map((q) => {
    const base = (q.options || []).map((_, orig) => ({ key: optionKey(q.id, orig) }));
    return { q: publicQuestion(q), options: shuffleOptions ? shuffle(base) : base };
  });
}

function origFromKey(q, key) {
  if (!key) return null;
  for (let orig = 0; orig < (q.options || []).length; orig += 1) {
    if (optionKey(q.id, orig) === key) return orig;
  }
  return null;
}

export function gradeExam(answers = [], negative = false) {
  let correct = 0;
  let wrong = 0;
  let skipped = 0;
  const bySubject = {};
  const review = answers.map(({ id, optionKey: key }) => {
    const q = questions.find((item) => item.id === id);
    if (!q) return null;
    const orig = origFromKey(q, key);
    const isCorrect = orig !== null && correctIndices(q).includes(orig);
    bySubject[q.subject] = bySubject[q.subject] || { correct: 0, wrong: 0, skipped: 0, total: 0 };
    bySubject[q.subject].total += 1;
    if (orig === null) {
      skipped += 1;
      bySubject[q.subject].skipped += 1;
    } else if (isCorrect) {
      correct += 1;
      bySubject[q.subject].correct += 1;
    } else {
      wrong += 1;
      bySubject[q.subject].wrong += 1;
    }
    return {
      q: publicQuestion(q),
      yourAnswerLabel: orig === null ? "" : OPTION_LABELS[orig],
      isCorrect,
      skipped: orig === null,
      explanation: { image: explanationImageUrl(q.id) },
    };
  }).filter(Boolean);
  const answered = correct + wrong;
  return {
    correct,
    wrong,
    skipped,
    score: correct - (negative ? wrong * 0.25 : 0),
    accuracy: answered ? Math.round((correct / answered) * 100) : 0,
    bySubject,
    review,
    wrongIds: review.filter((r) => !r.isCorrect && !r.skipped).map((r) => r.q.id),
  };
}

export function answerQuiz(id, key) {
  const q = questions.find((item) => item.id === id);
  if (!q) return null;
  const orig = origFromKey(q, key);
  const correct = correctIndices(q);
  return {
    isCorrect: orig !== null && correct.includes(orig),
    correctKeys: correct.map((i) => optionKey(q.id, i)),
    explanation: { image: explanationImageUrl(q.id) },
  };
}

export function listWritten({ subject = "all", chapter = "all", session = "all" } = {}) {
  return questions
    .filter((q) => {
      if (q.type !== "written") return false;
      if (subject !== "all" && q.subject !== subject) return false;
      if (chapter !== "all" && String(q.chapter) !== String(chapter)) return false;
      if (session !== "all" && q.session !== session) return false;
      return true;
    })
    .map(publicQuestion);
}

export function listBank({ search = "", subject = "all", chapter = "all", session = "all", difficulty = "all", type = "all", page = 1, pageSize = 20 } = {}) {
  const term = String(search).trim().toLowerCase();
  const filtered = questions.filter((q) => {
    if (subject !== "all" && q.subject !== subject) return false;
    if (chapter !== "all" && String(q.chapter) !== String(chapter)) return false;
    if (session !== "all" && q.session !== session) return false;
    if (difficulty !== "all" && q.difficulty !== difficulty) return false;
    if (type !== "all" && q.type !== type) return false;
    if (term) {
      const hay = `${q.question} ${q.concept} ${q.solution} ${(q.options || []).join(" ")}`.toLowerCase();
      if (!hay.includes(term)) return false;
    }
    return true;
  });
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const items = filtered.slice((safePage - 1) * pageSize, safePage * pageSize).map((q) => publicQuestion(q));
  return { items, total: filtered.length, page: safePage, totalPages };
}

export function explanationById(id) {
  const q = questions.find((item) => item.id === id);
  return q ? { image: explanationImageUrl(q.id) } : null;
}
