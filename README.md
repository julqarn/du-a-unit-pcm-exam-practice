# DU A Unit PCM Exam Practice

A modern Next.js quiz web app for Dhaka University A Unit Physics, Chemistry, and Higher Math past questions.

Live site: https://du-a-unit-pcm-exam-practice.vercel.app

## Tech stack

- Next.js (App Router) + React
- Question data kept server-side in `data/questions.json` and served through API routes (answers are only sent after submission or reveal)
- Hind Siliguri for Bengali text, Anek Bangla for numbering
- Deployed on Vercel with GitHub auto-deploy from `main`

## Contents

- 1,452 questions: 1,371 MCQ and 81 written questions
- Physics: 504 MCQ + 27 written
- Chemistry: 432 MCQ + 26 written
- Higher Math: 435 MCQ + 28 written

## Features

- Timed exam practice with subject, chapter, session, difficulty, question-count, and time settings
- Optional negative marking, question palette, mark-for-review, auto-submit on timeout
- Results with subject-wise breakdown, full review, and retry-wrong
- Instant-feedback quiz mode with running score
- Written-question practice with answer reveal and self-marking
- Searchable question bank with filters and solutions

## Run locally

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```
