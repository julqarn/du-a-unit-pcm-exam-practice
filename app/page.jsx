"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  OPTION_LABELS,
  SUBJECTS,
  bn,
  bnSession,
  formatClock,
  formatDuration,
} from "../lib/utils";

const COUNT_PRESETS = [10, 15, 25, 30, 50];
const DIFF_CLASS = { Easy: "easy", Moderate: "mod", Hard: "hard" };

function diffChip(q) {
  return <span className={`chip ${DIFF_CLASS[q.difficulty] || "easy"}`}>{q.difficulty_bn}</span>;
}

function QuestionMeta({ q, indexLabel }) {
  return (
    <div className="chips">
      {indexLabel ? <span className="chip qno num">{indexLabel}</span> : null}
      <span className="chip">{q.subject_bn}</span>
      <span className="chip">
        অধ্যায় <span className="num">{bn(q.chapter)}</span>
      </span>
      <span className="chip num">ঢাবি ‘ক’ {bnSession(q.session)}</span>
      {diffChip(q)}
      {q.repeat_note ? <span className="chip">{q.repeat_note}</span> : null}
      {q.flawed ? <span className="chip flawed">মূল প্রশ্নপত্রে ত্রুটি</span> : null}
    </div>
  );
}

function renderMath(text, keyPrefix = "m") {
  const pattern =
    /\^\(([^()]*)\)|\^\{([^{}]*)\}|\^([A-Za-z0-9+\-−]+)|_\(([^()]*)\)|_\{([^{}]*)\}|_([A-Za-z0-9]+)|√\(([^()]*)\)|\(([^()]{1,60})\)\/\(([^()]{1,60})\)|(?<![\w.])(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)(?![\w.])/g;
  const parts = [];
  let last = 0;
  let match;
  let i = 0;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    const key = `${keyPrefix}-${i++}`;
    if (match[1] !== undefined || match[2] !== undefined || match[3] !== undefined) {
      const inner = match[1] ?? match[2] ?? match[3];
      parts.push(<sup key={key}>{renderMath(inner, key)}</sup>);
    } else if (match[4] !== undefined || match[5] !== undefined || match[6] !== undefined) {
      const inner = match[4] ?? match[5] ?? match[6];
      parts.push(<sub key={key}>{renderMath(inner, key)}</sub>);
    } else if (match[7] !== undefined) {
      parts.push(
        <span key={key} className="sqrt">
          √<span className="sqrt-inner">{renderMath(match[7], key)}</span>
        </span>
      );
    } else if (match[8] !== undefined) {
      parts.push(
        <span key={key} className="frac">
          <span className="frac-num">{renderMath(match[8], key)}</span>
          <span className="frac-den">{renderMath(match[9], key)}</span>
        </span>
      );
    } else {
      parts.push(
        <span key={key} className="frac">
          <span className="frac-num">{match[10]}</span>
          <span className="frac-den">{match[11]}</span>
        </span>
      );
    }
    last = pattern.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

function MathText({ text }) {
  if (!text) return null;
  return <>{renderMath(String(text))}</>;
}

function Explanation({ data }) {
  if (!data) return null;
  return (
    <div>
      <p className={`answer-line${data.flawed ? " flawed" : ""}`}>
        সঠিক উত্তর: <MathText text={data.answerText} />
      </p>
      {data.answerNote ? <p className="small muted">{data.answerNote}</p> : null}
      {(data.sections || []).map((section) => (
        <p className="explain hand" key={section.label}>
          <b>{section.label}:</b> <MathText text={section.value} />
        </p>
      ))}
    </div>
  );
}

function Toggle({ label, checked, onChange }) {
  return (
    <div className="switch">
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className={`toggle${checked ? " on" : ""}`}
        onClick={() => onChange(!checked)}
      >
        <span className="toggle-knob" />
      </button>
    </div>
  );
}

export default function Home() {
  const [meta, setMeta] = useState(null);
  const [poolCount, setPoolCount] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [view, setView] = useState("home");
  const [theme, setTheme] = useState("light");
  const [devtoolsOpen, setDevtoolsOpen] = useState(false);

  useEffect(() => {
    const syncTheme = () => {
      const saved = localStorage.getItem("pcm-theme");
      const next = saved || document.documentElement.dataset.theme || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
      document.documentElement.dataset.theme = next;
      setTheme(next);
    };
    syncTheme();
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onMedia = () => {
      if (!localStorage.getItem("pcm-theme")) syncTheme();
    };
    const onStorage = (e) => {
      if (e.key === "pcm-theme") syncTheme();
    };
    media.addEventListener?.("change", onMedia);
    window.addEventListener("storage", onStorage);
    return () => {
      media.removeEventListener?.("change", onMedia);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("pcm-theme", next);
    } catch {}
  }


  useEffect(() => {
    const blockContextMenu = (e) => e.preventDefault();
    const blockKeys = (e) => {
      const key = (e.key || "").toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      if (
        e.key === "F12" ||
        (mod && e.shiftKey && ["i", "j", "c", "k"].includes(key)) ||
        (mod && ["u", "s"].includes(key))
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const detectDevtools = () => {
      const widthGap = window.outerWidth - window.innerWidth;
      const heightGap = window.outerHeight - window.innerHeight;
      setDevtoolsOpen(widthGap > 160 || heightGap > 160);
    };
    document.addEventListener("contextmenu", blockContextMenu);
    document.addEventListener("keydown", blockKeys, true);
    detectDevtools();
    const timer = setInterval(detectDevtools, 1000);
    window.addEventListener("resize", detectDevtools);
    return () => {
      document.removeEventListener("contextmenu", blockContextMenu);
      document.removeEventListener("keydown", blockKeys, true);
      clearInterval(timer);
      window.removeEventListener("resize", detectDevtools);
    };
  }, []);

  const [subjects, setSubjects] = useState(["physics", "chemistry", "math"]);
  const [chapters, setChapters] = useState([]);
  const [session, setSession] = useState("all");
  const [difficulty, setDifficulty] = useState("all");
  const [count, setCount] = useState(25);
  const [customCount, setCustomCount] = useState("");
  const [timeMode, setTimeMode] = useState("per30");
  const [customMinutes, setCustomMinutes] = useState(30);
  const [negative, setNegative] = useState(false);
  const [shuffleQ, setShuffleQ] = useState(true);
  const [shuffleO, setShuffleO] = useState(true);

  const [exam, setExam] = useState(null);
  const [quiz, setQuiz] = useState(null);
  const [writtenSubject, setWrittenSubject] = useState("all");
  const [writtenChapter, setWrittenChapter] = useState("all");
  const [writtenSession, setWrittenSession] = useState("all");
  const [writtenOpen, setWrittenOpen] = useState(null);
  const [writtenRevealed, setWrittenRevealed] = useState(false);
  const [writtenMarks, setWrittenMarks] = useState({});

  const [bankSearch, setBankSearch] = useState("");
  const [bankSubject, setBankSubject] = useState("all");
  const [bankChapter, setBankChapter] = useState("all");
  const [bankSession, setBankSession] = useState("all");
  const [bankDifficulty, setBankDifficulty] = useState("all");
  const [bankType, setBankType] = useState("all");
  const [bankPage, setBankPage] = useState(1);
  const [bankExpanded, setBankExpanded] = useState({});
  const [writtenList, setWrittenList] = useState([]);
  const [writtenExplanation, setWrittenExplanation] = useState(null);
  const [bankData, setBankData] = useState({ items: [], total: 0, page: 1, totalPages: 1 });
  const [explanations, setExplanations] = useState({});

  const timerRef = useRef(null);

  useEffect(() => {
    fetch("/api/meta")
      .then((r) => {
        if (!r.ok) throw new Error("data load failed");
        return r.json();
      })
      .then(setMeta)
      .catch(() => setLoadError("প্রশ্নের ডেটা লোড করা যায়নি। পেজটি আবার লোড করে দেখো।"));
    try {
      const saved = localStorage.getItem("pcm-written-marks");
      if (saved) setWrittenMarks(JSON.parse(saved));
    } catch {}
  }, []);

  const counts = meta?.counts || { physics: { mcq: 0, written: 0 }, chemistry: { mcq: 0, written: 0 }, math: { mcq: 0, written: 0 } };
  const chaptersBySubject = meta?.chaptersBySubject || {};
  const sessions = meta?.sessions || [];

  useEffect(() => {
    if (!meta) return;
    fetch("/api/pool", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subjects, chapters, session, difficulty }),
    })
      .then((r) => r.json())
      .then((data) => setPoolCount(data.count || 0))
      .catch(() => setPoolCount(0));
  }, [meta, subjects, chapters, session, difficulty]);

  const requestedCount = customCount ? Math.max(1, Number(customCount) || 1) : count;
  const effectiveCount = Math.min(requestedCount, poolCount);

  function toggleSubject(key) {
    setSubjects((prev) => {
      const next = prev.includes(key) ? prev.filter((s) => s !== key) : [...prev, key];
      return next.length ? next : prev;
    });
  }

  function toggleChapter(key) {
    setChapters((prev) => (prev.includes(key) ? prev.filter((c) => c !== key) : [...prev, key]));
  }

  function durationFor(n) {
    if (timeMode === "per30") return n * 30;
    if (timeMode === "per60") return n * 60;
    if (timeMode === "custom") return Math.max(1, Number(customMinutes) || 1) * 60;
    return 0;
  }

  async function startExam(wrongIds = null) {
    const body = wrongIds
      ? { ids: wrongIds, count: wrongIds.length, shuffleQ, shuffleO }
      : { subjects, chapters, session, difficulty, count: requestedCount, shuffleQ, shuffleO };
    const response = await fetch("/api/exam/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    const items = data.items || [];
    if (!items.length) return;
    const duration = durationFor(items.length);
    setExam({
      items,
      answers: Array(items.length).fill(null),
      marked: {},
      current: 0,
      duration,
      remaining: duration,
      startedAt: Date.now(),
      negative,
      result: null,
    });
    setView("exam");
  }

  async function submitExam(auto = false) {
    if (!exam || exam.result) return;
    const response = await fetch("/api/exam/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        negative: exam.negative,
        answers: exam.items.map((item, i) => ({ id: item.q.id, optionKey: exam.answers[i] })),
      }),
    });
    const result = await response.json().catch(() => null);
    if (!result) return;
    setExam((prev) => ({
      ...prev,
      result: { ...result, timeUsed: Math.round((Date.now() - prev.startedAt) / 1000), auto },
    }));
    setView("result");
  }

  useEffect(() => {
    if (view !== "exam" || !exam || exam.result || !exam.duration) return;
    timerRef.current = setInterval(() => {
      setExam((prev) => {
        if (!prev || prev.result) return prev;
        const remaining = prev.remaining - 1;
        return { ...prev, remaining: Math.max(0, remaining) };
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [view, exam?.duration, exam?.result]);

  useEffect(() => {
    if (view === "exam" && exam && exam.duration && exam.remaining === 0 && !exam.result) {
      submitExam(true);
    }
  }, [exam?.remaining, view]);

  async function startQuiz() {
    const response = await fetch("/api/quiz/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subjects, chapters, session, difficulty, count: requestedCount, shuffleQ, shuffleO }),
    });
    const data = await response.json().catch(() => ({}));
    const items = data.items || [];
    if (!items.length) return;
    setQuiz({ items, index: 0, selected: null, locked: false, answers: [], finished: false });
    setView("quiz");
  }

  async function answerQuiz(optionKey) {
    if (!quiz || quiz.locked) return;
    const item = quiz.items[quiz.index];
    const response = await fetch("/api/quiz/answer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.q.id, optionKey }),
    });
    const feedback = await response.json().catch(() => null);
    if (!feedback) return;
    setQuiz((prev) => ({
      ...prev,
      selected: optionKey,
      locked: true,
      answers: [...prev.answers, feedback],
    }));
  }

  function nextQuiz() {
    setQuiz((prev) => {
      if (!prev) return prev;
      if (prev.index + 1 >= prev.items.length) return { ...prev, finished: true };
      return { ...prev, index: prev.index + 1, selected: null, locked: false };
    });
  }

  useEffect(() => {
    if (!meta) return;
    const params = new URLSearchParams({ subject: writtenSubject, chapter: writtenChapter, session: writtenSession });
    fetch(`/api/written?${params}`)
      .then((r) => r.json())
      .then((data) => setWrittenList(data.items || []))
      .catch(() => setWrittenList([]));
  }, [meta, writtenSubject, writtenChapter, writtenSession]);

  function markWritten(id, value) {
    setWrittenMarks((prev) => {
      const next = { ...prev, [id]: value };
      try {
        localStorage.setItem("pcm-written-marks", JSON.stringify(next));
      } catch {}
      return next;
    });
  }

  useEffect(() => {
    if (!meta) return;
    const params = new URLSearchParams({
      search: bankSearch,
      subject: bankSubject,
      chapter: bankChapter,
      session: bankSession,
      difficulty: bankDifficulty,
      type: bankType,
      page: String(bankPage),
    });
    fetch(`/api/bank?${params}`)
      .then((r) => r.json())
      .then((data) => setBankData(data))
      .catch(() => setBankData({ items: [], total: 0, page: 1, totalPages: 1 }));
  }, [meta, bankSearch, bankSubject, bankChapter, bankSession, bankDifficulty, bankType, bankPage]);

  const bankList = bankData.items || [];
  const bankPages = bankData.totalPages || 1;
  const bankPageItems = bankList;

  async function loadExplanation(id) {
    if (explanations[id]) return explanations[id];
    const response = await fetch(`/api/question/${id}`);
    const data = await response.json().catch(() => ({}));
    if (data.explanation) {
      setExplanations((prev) => ({ ...prev, [id]: data.explanation }));
      return data.explanation;
    }
    return null;
  }

  function setupForm(mode) {
    return (
      <div className="card">
        <h2>{mode === "quiz" ? "কুইজ সেটআপ" : "পরীক্ষা সেটআপ"}</h2>
        <div className="field">
          <label>বিষয়</label>
          <div className="checks">
            {SUBJECTS.map((s) => (
              <button
                type="button"
                key={s.key}
                aria-pressed={subjects.includes(s.key)}
                className={`check${subjects.includes(s.key) ? " on" : ""}`}
                onClick={() => toggleSubject(s.key)}
              >
                {subjects.includes(s.key) ? "✓ " : ""}
                {s.bn}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <label>অধ্যায় (খালি রাখলে সব অধ্যায়)</label>
          <div className="checks">
            {subjects.flatMap((sk) =>
              (chaptersBySubject[sk] || []).map((ch) => {
                const key = `${sk}-${ch.n}`;
                return (
                  <button
                    type="button"
                    key={key}
                    aria-pressed={chapters.includes(key)}
                    className={`check${chapters.includes(key) ? " on" : ""}`}
                    onClick={() => toggleChapter(key)}
                  >
                    {chapters.includes(key) ? "✓ " : ""}
                    {SUBJECTS.find((s) => s.key === sk).bn} <span className="num">{bn(ch.n)}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>
        <div className="grid two">
          <div className="field">
            <label>সেশন</label>
            <select value={session} onChange={(e) => setSession(e.target.value)}>
              <option value="all">সব সেশন</option>
              {sessions.map((s) => (
                <option key={s} value={s}>
                  {bnSession(s)}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>কঠিনতা</label>
            <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
              <option value="all">সব</option>
              <option value="Easy">সহজ</option>
              <option value="Moderate">মাঝারি</option>
              <option value="Hard">কঠিন</option>
            </select>
          </div>
        </div>
        <div className="field">
          <label>প্রশ্ন সংখ্যা</label>
          <div className="preset-row">
            {COUNT_PRESETS.map((n) => (
              <button
                key={n}
                type="button"
                className={!customCount && count === n ? "active num" : "num"}
                onClick={() => {
                  setCount(n);
                  setCustomCount("");
                }}
              >
                {bn(n)}
              </button>
            ))}
          </div>
          <input
            type="number"
            min="1"
            placeholder="নিজের সংখ্যা লিখুন"
            value={customCount}
            onChange={(e) => setCustomCount(e.target.value)}
          />
        </div>
        {mode === "exam" ? (
          <>
            <div className="field">
              <label>সময়</label>
              <select value={timeMode} onChange={(e) => setTimeMode(e.target.value)}>
                <option value="per30">প্রতি প্রশ্নে ৩০ সেকেন্ড</option>
                <option value="per60">প্রতি প্রশ্নে ১ মিনিট</option>
                <option value="custom">নিজের মোট সময় (মিনিট)</option>
                <option value="none">টাইমার ছাড়া</option>
              </select>
              {timeMode === "custom" ? (
                <input type="number" min="1" value={customMinutes} onChange={(e) => setCustomMinutes(e.target.value)} />
              ) : null}
            </div>
            <div className="switches">
              <Toggle label="নেগেটিভ মার্কিং (−০.২৫)" checked={negative} onChange={setNegative} />
            </div>
          </>
        ) : null}
        <div className="switches mt">
          <Toggle label="প্রশ্ন শাফল" checked={shuffleQ} onChange={setShuffleQ} />
          <Toggle label="অপশন শাফল" checked={shuffleO} onChange={setShuffleO} />
        </div>
        <p className="muted">
          এই সেটিংয়ে পাওয়া যাবে <span className="num">{bn(poolCount)}</span>টি প্রশ্ন।
          {requestedCount > poolCount && poolCount ? " চাওয়া সংখ্যা বেশি হওয়ায় সব প্রশ্নই নেওয়া হবে।" : ""}
        </p>
        <button className="btn primary" disabled={!poolCount} onClick={() => (mode === "quiz" ? startQuiz() : startExam())}>
          {mode === "quiz" ? "কুইজ শুরু করুন" : "পরীক্ষা শুরু করুন"}
        </button>
      </div>
    );
  }

  if (loadError) {
    return (
      <main className="shell">
        <div className="hero">
          <h1>ঢাবি ‘ক’ PCM অনুশীলনী</h1>
        </div>
        <div className="card empty">{loadError}</div>
      </main>
    );
  }

  return (
    <main className="shell">
      {devtoolsOpen ? (
        <div className="devtools-overlay" role="alert">
          <div className="devtools-card">
            <h2>ডেভেলপার টুলস বন্ধ করুন</h2>
            <p>এই ওয়েবসাইটে ডেভেলপার মোড ব্যবহার করা যাবে না। ডেভেলপার টুলস বন্ধ করলেই পেজটি আবার দেখা যাবে।</p>
          </div>
        </div>
      ) : null}
      <header className="hero">
        <div className="kicker">ঢাকা বিশ্ববিদ্যালয় ‘ক’ ইউনিট</div>
        <h1>পদার্থবিজ্ঞান, রসায়ন ও উচ্চতর গণিত অনুশীলনী</h1>
        <p>
          মোট <span className="num">{bn(meta?.total || 0)}</span>টি প্রশ্ন — নিজের পছন্দমতো প্রশ্ন সংখ্যা ও সময় ঠিক করে
          পরীক্ষা প্র্যাকটিস, কুইজ আর লিখিত অনুশীলন করো।
        </p>
      </header>

      <nav className="nav">
        {[
          ["home", "হোম"],
          ["examSetup", "পরীক্ষা অনুশীলন"],
          ["quizSetup", "কুইজ"],
          ["written", "লিখিত অনুশীলন"],
          ["bank", "প্রশ্ন ব্যাংক"],
        ].map(([key, label]) => (
          <button key={key} className={view === key ? "active" : ""} onClick={() => setView(key)}>
            {label}
          </button>
        ))}
        <button className={`theme-toggle${theme === "dark" ? " on" : ""}`} onClick={toggleTheme} aria-label="থিম বদলান" aria-pressed={theme === "dark"}>
          {theme === "dark" ? "☀ লাইট মোড" : "☾ ডার্ক মোড"}
        </button>
      </nav>

      {!meta ? <div className="card empty">প্রশ্ন লোড হচ্ছে…</div> : null}

      {view === "home" && meta ? (
        <div className="grid">
          <div className="grid cards">
            {SUBJECTS.map((s) => (
              <div className="card" key={s.key}>
                <h3>{s.bn}</h3>
                <div className="stat-num num">{bn(counts[s.key].mcq)}</div>
                <p className="muted">MCQ • লিখিত <span className="num">{bn(counts[s.key].written)}</span>টি</p>
              </div>
            ))}
            <div className="card">
              <h3>সর্বমোট</h3>
              <div className="stat-num num">{bn(meta?.total || 0)}</div>
              <p className="muted">
                MCQ <span className="num">{bn(meta.mcq)}</span>টি • লিখিত{" "}
                <span className="num">{bn(meta.written)}</span>টি
              </p>
            </div>
          </div>
          <div className="grid two">
            <div className="card">
              <h3>পরীক্ষা অনুশীলন</h3>
              <p className="muted">টাইমারসহ আসল পরীক্ষার মতো অনুশীলন, শেষে স্কোর ও পূর্ণ রিভিউ।</p>
              <button className="btn primary" onClick={() => setView("examSetup")}>পরীক্ষা শুরু করুন</button>
            </div>
            <div className="card">
              <h3>কুইজ</h3>
              <p className="muted">উত্তর দিলেই সঙ্গে সঙ্গে সঠিক–ভুল ও সমাধান দেখা যাবে।</p>
              <button className="btn accent" onClick={() => setView("quizSetup")}>কুইজ শুরু করুন</button>
            </div>
          </div>
        </div>
      ) : null}

      {view === "examSetup" ? setupForm("exam") : null}
      {view === "quizSetup" ? setupForm("quiz") : null}

      {view === "exam" && exam ? (
        <div className="grid">
          <div className="card">
            <div className="exam-top">
              <strong>
                প্রশ্ন <span className="num">{bn(exam.current + 1)}</span> / <span className="num">{bn(exam.items.length)}</span>
              </strong>
              {exam.duration ? (
                <span className={`timer num${exam.remaining <= 60 ? " low" : ""}`}>{formatClock(exam.remaining)}</span>
              ) : (
                <span className="muted">টাইমার ছাড়া</span>
              )}
            </div>
            <div className="progressbar mt">
              <div style={{ width: `${(exam.answers.filter((a) => a !== null).length / exam.items.length) * 100}%` }} />
            </div>
            <QuestionMeta q={exam.items[exam.current].q} indexLabel={`প্রশ্ন ${bn(exam.current + 1)}`} />
            <p className="qtext"><MathText text={exam.items[exam.current].q.question} /></p>
            <div className="options">
              {exam.items[exam.current].options.map((opt, i) => (
                <button
                  key={i}
                  className={`option${exam.answers[exam.current] === opt.key ? " selected" : ""}`}
                  onClick={() =>
                    setExam((prev) => {
                      const answers = [...prev.answers];
                      answers[prev.current] = opt.key;
                      return { ...prev, answers };
                    })
                  }
                >
                  <b>({OPTION_LABELS[i]})</b> <MathText text={opt.text} />
                </button>
              ))}
            </div>
            <div className="row spread">
              <button className="btn" disabled={exam.current === 0} onClick={() => setExam((p) => ({ ...p, current: p.current - 1 }))}>
                ← আগের প্রশ্ন
              </button>
              <button
                className="btn"
                onClick={() =>
                  setExam((p) => ({ ...p, marked: { ...p.marked, [p.current]: !p.marked[p.current] } }))
                }
              >
                {exam.marked[exam.current] ? "রিভিউ মার্ক সরান" : "রিভিউয়ের জন্য মার্ক করুন"}
              </button>
              <button
                className="btn"
                disabled={exam.current === exam.items.length - 1}
                onClick={() => setExam((p) => ({ ...p, current: p.current + 1 }))}
              >
                পরের প্রশ্ন →
              </button>
            </div>
          </div>
          <div className="card">
            <h3>প্রশ্ন প্যালেট</h3>
            <div className="palette">
              {exam.items.map((_, i) => (
                <button
                  key={i}
                  className={`num${i === exam.current ? " current" : ""}${exam.answers[i] !== null ? " answered" : ""}${exam.marked[i] ? " marked" : ""}`}
                  onClick={() => setExam((p) => ({ ...p, current: i }))}
                >
                  {bn(i + 1)}
                </button>
              ))}
            </div>
            <p className="muted">
              উত্তর দেওয়া: <span className="num">{bn(exam.answers.filter((a) => a !== null).length)}</span> • বাকি:{" "}
              <span className="num">{bn(exam.answers.filter((a) => a === null).length)}</span>
            </p>
            <button
              className="btn primary"
              onClick={() => {
                const answered = exam.answers.filter((a) => a !== null).length;
                if (confirm(`জমা দেবেন? উত্তর দেওয়া ${answered}টি, বাকি ${exam.items.length - answered}টি।`)) submitExam(false);
              }}
            >
              পরীক্ষা জমা দিন
            </button>
          </div>
        </div>
      ) : null}

      {view === "result" && exam?.result ? (
        <div className="grid">
          <div className="card">
            <h2>ফলাফল{exam.result.auto ? " (সময় শেষ)" : ""}</h2>
            <div className="grid cards">
              <div><div className="stat-num num">{bn(exam.result.score)}</div><p className="muted">স্কোর</p></div>
              <div><div className="stat-num num">{bn(exam.result.correct)}</div><p className="muted">সঠিক</p></div>
              <div><div className="stat-num num">{bn(exam.result.wrong)}</div><p className="muted">ভুল</p></div>
              <div><div className="stat-num num">{bn(exam.result.skipped)}</div><p className="muted">বাদ</p></div>
              <div><div className="stat-num num">{bn(exam.result.accuracy)}%</div><p className="muted">সঠিকতার হার</p></div>
              <div><div className="stat-num num">{formatDuration(exam.result.timeUsed)}</div><p className="muted">সময় লেগেছে</p></div>
            </div>
            <h3 className="mt">বিষয়ভিত্তিক ফলাফল</h3>
            {Object.entries(exam.result.bySubject).map(([key, v]) => (
              <p key={key}>
                {SUBJECTS.find((s) => s.key === key)?.bn}: সঠিক <span className="num">{bn(v.correct)}</span>, ভুল{" "}
                <span className="num">{bn(v.wrong)}</span>, বাদ <span className="num">{bn(v.skipped)}</span> (মোট{" "}
                <span className="num">{bn(v.total)}</span>)
              </p>
            ))}
            <div className="row mt">
              <button
                className="btn accent"
                disabled={!exam.result.wrong}
                onClick={() => startExam(exam.result.wrongIds || [])}
              >
                ভুল প্রশ্নগুলো আবার অনুশীলন করুন
              </button>
              <button className="btn" onClick={() => setView("examSetup")}>নতুন পরীক্ষা</button>
            </div>
          </div>
          <div className="card">
            <h3>পূর্ণ রিভিউ</h3>
            {(exam.result.review || []).map((item, i) => (
              <div className="review-item" key={item.q.id}>
                <QuestionMeta q={item.q} indexLabel={`প্রশ্ন ${bn(i + 1)}`} />
                <p className="qtext"><MathText text={item.q.question} /></p>
                <p>
                  তোমার উত্তর: {item.skipped ? "দেওয়া হয়নি" : <MathText text={item.yourAnswerText} />}
                  {!item.skipped ? (item.isCorrect ? " ✓" : " ✗") : ""}
                </p>
                <Explanation data={item.explanation} />
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {view === "quiz" && quiz ? (
        quiz.finished ? (
          <div className="grid">
            <div className="card">
              <h2>কুইজ শেষ</h2>
              <p>
                সঠিক <span className="num">{bn(quiz.answers.filter((a) => a.isCorrect).length)}</span> /{" "}
                <span className="num">{bn(quiz.items.length)}</span>
              </p>
              <button className="btn primary" onClick={() => setView("quizSetup")}>আবার কুইজ দিন</button>
            </div>
            <div className="card">
              <h3>রিভিউ</h3>
              {quiz.items.map((item, i) => (
                <div className="review-item" key={item.q.id}>
                  <QuestionMeta q={item.q} indexLabel={`প্রশ্ন ${bn(i + 1)}`} />
                  <p className="qtext"><MathText text={item.q.question} /></p>
                  <Explanation data={quiz.answers[i]?.explanation} />
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="card">
            <div className="exam-top">
              <strong>
                প্রশ্ন <span className="num">{bn(quiz.index + 1)}</span> / <span className="num">{bn(quiz.items.length)}</span>
              </strong>
              <span>
                স্কোর: <span className="num">{bn(quiz.answers.filter((a) => a.isCorrect).length)}</span>
              </span>
            </div>
            <QuestionMeta q={quiz.items[quiz.index].q} indexLabel={`প্রশ্ন ${bn(quiz.index + 1)}`} />
            <p className="qtext"><MathText text={quiz.items[quiz.index].q.question} /></p>
            <div className="options">
              {quiz.items[quiz.index].options.map((opt, i) => {
                const item = quiz.items[quiz.index];
                const feedback = quiz.answers[quiz.answers.length - 1];
                const cls = quiz.locked
                  ? feedback?.correctKeys?.includes(opt.key)
                    ? " correct"
                    : quiz.selected === opt.key
                      ? " wrong"
                      : ""
                  : "";
                return (
                  <button key={i} className={`option${cls}`} disabled={quiz.locked} onClick={() => answerQuiz(opt.key)}>
                    <b>({OPTION_LABELS[i]})</b> <MathText text={opt.text} />
                  </button>
                );
              })}
            </div>
            {quiz.locked ? (
              <div>
                <p className={quiz.answers[quiz.answers.length - 1]?.isCorrect ? "answer-line" : "answer-line flawed"}>
                  {quiz.answers[quiz.answers.length - 1]?.isCorrect ? "সঠিক উত্তর!" : "ভুল উত্তর।"}
                </p>
                <Explanation data={quiz.answers[quiz.answers.length - 1]?.explanation} />
                <button className="btn primary" onClick={nextQuiz}>
                  {quiz.index + 1 >= quiz.items.length ? "ফলাফল দেখুন" : "পরের প্রশ্ন →"}
                </button>
              </div>
            ) : null}
          </div>
        )
      ) : null}

      {view === "written" ? (
        <div className="grid">
          <div className="card">
            <h2>লিখিত অনুশীলন</h2>
            <p className="muted">
              পারি মার্ক করা: <span className="num">{bn(Object.values(writtenMarks).filter((v) => v === "known").length)}</span> /{" "}
              <span className="num">{bn(meta.written)}</span>
            </p>
            <div className="toolbar">
              <select value={writtenSubject} onChange={(e) => setWrittenSubject(e.target.value)}>
                <option value="all">সব বিষয়</option>
                {SUBJECTS.map((s) => (
                  <option key={s.key} value={s.key}>{s.bn}</option>
                ))}
              </select>
              <select value={writtenChapter} onChange={(e) => setWrittenChapter(e.target.value)}>
                <option value="all">সব অধ্যায়</option>
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>অধ্যায় {bn(n)}</option>
                ))}
              </select>
              <select value={writtenSession} onChange={(e) => setWrittenSession(e.target.value)}>
                <option value="all">সব সেশন</option>
                {sessions.map((s) => (
                  <option key={s} value={s}>{bnSession(s)}</option>
                ))}
              </select>
            </div>
            {writtenList.map((q) => (
              <div className="list-item" key={q.id}>
                <QuestionMeta q={q} indexLabel={`লিখিত ${bn(q.q_no)}`} />
                <p className="qtext"><MathText text={q.question} /></p>
                <button
                  className="btn"
                  onClick={() => {
                    setWrittenOpen(writtenOpen === q.id ? null : q.id);
                    setWrittenRevealed(false);
                    setWrittenExplanation(null);
                  }}
                >
                  {writtenOpen === q.id ? "বন্ধ করুন" : "খুলুন"}
                </button>
                {writtenOpen === q.id ? (
                  <div className="mt">
                    {!writtenRevealed ? (
                      <button
                        className="btn primary"
                        onClick={async () => {
                          const data = await loadExplanation(q.id);
                          setWrittenExplanation(data);
                          setWrittenRevealed(true);
                        }}
                      >
                        উত্তর দেখুন
                      </button>
                    ) : (
                      <div>
                        <Explanation data={writtenExplanation} />
                        <div className="row">
                          <button className="btn accent" onClick={() => markWritten(q.id, "known")}>পারি</button>
                          <button className="btn" onClick={() => markWritten(q.id, "unknown")}>পারিনি</button>
                          {writtenMarks[q.id] ? <span className="chip">{writtenMarks[q.id] === "known" ? "পারি" : "পারিনি"}</span> : null}
                        </div>
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            ))}
            {!writtenList.length ? <p className="empty">এই ফিল্টারে কোনো লিখিত প্রশ্ন নেই।</p> : null}
          </div>
        </div>
      ) : null}

      {view === "bank" ? (
        <div className="card">
          <h2>প্রশ্ন ব্যাংক</h2>
          <div className="toolbar">
            <input className="search" type="text" placeholder="প্রশ্ন খুঁজুন…" value={bankSearch} onChange={(e) => { setBankSearch(e.target.value); setBankPage(1); }} />
            <select value={bankSubject} onChange={(e) => { setBankSubject(e.target.value); setBankPage(1); }}>
              <option value="all">সব বিষয়</option>
              {SUBJECTS.map((s) => (<option key={s.key} value={s.key}>{s.bn}</option>))}
            </select>
            <select value={bankChapter} onChange={(e) => { setBankChapter(e.target.value); setBankPage(1); }}>
              <option value="all">সব অধ্যায়</option>
              {[1, 2, 3, 4, 5, 6].map((n) => (<option key={n} value={n}>অধ্যায় {bn(n)}</option>))}
            </select>
            <select value={bankSession} onChange={(e) => { setBankSession(e.target.value); setBankPage(1); }}>
              <option value="all">সব সেশন</option>
              {sessions.map((s) => (<option key={s} value={s}>{bnSession(s)}</option>))}
            </select>
            <select value={bankDifficulty} onChange={(e) => { setBankDifficulty(e.target.value); setBankPage(1); }}>
              <option value="all">সব কঠিনতা</option>
              <option value="Easy">সহজ</option>
              <option value="Moderate">মাঝারি</option>
              <option value="Hard">কঠিন</option>
            </select>
            <select value={bankType} onChange={(e) => { setBankType(e.target.value); setBankPage(1); }}>
              <option value="all">MCQ + লিখিত</option>
              <option value="mcq">শুধু MCQ</option>
              <option value="written">শুধু লিখিত</option>
            </select>
          </div>
          <p className="muted">পাওয়া গেছে <span className="num">{bn(bankData.total || 0)}</span>টি প্রশ্ন।</p>
          {bankPageItems.map((q) => (
            <div className="list-item" key={q.id}>
              <QuestionMeta q={q} indexLabel={q.type === "mcq" ? `প্রশ্ন ${bn(q.q_no)}` : `লিখিত ${bn(q.q_no)}`} />
              <p className="qtext"><MathText text={q.question} /></p>
              {q.type === "mcq" ? (
                <div className="options">
                  {(q.options || []).map((opt, i) => (
                    <div className="option" key={i}><b>({OPTION_LABELS[i]})</b> <MathText text={opt} /></div>
                  ))}
                </div>
              ) : null}
              <button
                className="btn"
                onClick={async () => {
                  if (!bankExpanded[q.id]) await loadExplanation(q.id);
                  setBankExpanded((p) => ({ ...p, [q.id]: !p[q.id] }));
                }}
              >
                {bankExpanded[q.id] ? "উত্তর লুকান" : "উত্তর ও সমাধান দেখুন"}
              </button>
              {bankExpanded[q.id] ? <Explanation data={explanations[q.id]} /> : null}
            </div>
          ))}
          <div className="row spread mt">
            <button className="btn" disabled={bankPage <= 1} onClick={() => setBankPage((p) => p - 1)}>← আগের পৃষ্ঠা</button>
            <span className="num">{bn(bankPage)} / {bn(bankPages)}</span>
            <button className="btn" disabled={bankPage >= bankPages} onClick={() => setBankPage((p) => p + 1)}>পরের পৃষ্ঠা →</button>
          </div>
        </div>
      ) : null}
    </main>
  );
}
