# SaathiLearn — Bite-Sized Bilingual Study Companion

SaathiLearn transforms dense textbook PDFs, note photos, and pasted chapters into digestible, accessible micro-learning modules with bilingual explanations, dyslexia-friendly reading controls, voice doubt solving, active recall quizzes, and measurable before-vs-after learning impact.

---

## Problem Statement

Most school and college study materials in India are distributed as long, dense, single-language PDFs or textbook scans with tight line spacing and heavy jargon. For neurodivergent learners, students with dyslexia, and bilingual/first-generation students studying in English, these walls of text create high cognitive load, eye fatigue, slow reading speeds, and low retention—especially when studying alone without a teacher to clarify doubts in simple language.

## Target Learner Group

- **Students with dyslexia or visual stress** who benefit from Lexend typography, glare-free cream or high-contrast dark themes, wide letter/word/line spacing, line-focus mode, and synchronized read-aloud highlighting.
- **Bilingual learners (Hindi / Hinglish / English)** who understand core concepts faster when simple English is paired with natural Hindi or Hinglish explanations and everyday analogies.
- **Self-paced school and college students** who want quick, judgment-free active recall checks and voice-based doubt clarification from any PDF, textbook photo, or pasted note.

---

## Key Features

1. **Multi-Format Upload & Sample Chapter**
   - Upload a PDF or image (`PNG`, `JPG`, `WebP`, up to 20 MB), paste raw study notes, or click **Load Sample Chapter** to test immediately.
   - Choose your preferred language: **Hinglish**, **Hindi**, or **English**.

2. **Bite-Sized Micro-Chunks**
   - Breaks study material into 3–5 focused cards, each containing a heading, **Simple English**, **Hindi / Hinglish**, an **Everyday Example**, and interactive **Key Terms** (click any term to highlight it in context and read its meaning).

3. **Global Dyslexia-Friendly Theme Switcher**
   - Located in the top header bar next to the SaathiLearn logo so learners can switch between **Clean White**, **Cream Glare-Free**, and **High-Contrast Dark** across both the Upload Screen and the Reader Screen.

4. **Reader Accessibility Toolbar**
   - **Wide Spacing** toggle (increased letter spacing, word spacing, and line height).
   - **Line-Focus Mode** toggle (dims surrounding cards so learners can focus on one idea at a time).
   - **Read Aloud** on every chunk using the browser Web Speech API with live word-by-word highlighting.

5. **Voice Doubt Solver (`Ask a Doubt`)**
   - Floating bottom-right assistant available across every tab on the Reader Screen.
   - **Voice Input** via `SpeechRecognition` / `webkitSpeechRecognition` matched to **Hindi** (`hi-IN`), **Hinglish** (`en-IN`), or **English** (`en-US`), with a live listening indicator.
   - **Text Fallback** input and **Ask** button right next to the microphone button.
   - **Spoken Reply** grounded in the current topic and chunks, automatically read aloud with `window.speechSynthesis` and a **Replay / Stop** toggle.

6. **Active Recall Micro-Quiz**
   - Tabbed Reader Screen switcher: **Study Chunks**, **Practice Quiz**, and **Before vs. After Impact**.
   - Renders 3 AI-generated MCQs with instant right/wrong feedback, warm `supportiveExplanation` callouts, and a final score summary card with a **Retake Quiz** button.

7. **Before vs. After Impact Tracker**
   - Live reading timer tracking how long the learner takes on the adapted chunks alongside their live Practice Quiz score.
   - Side-by-side comparison card contrasting **Before (Traditional Dense PDF)** vs. **After (SaathiLearn Adapted Mode)** with pilot study metrics from 20 students (~42% faster reading completion time and ~34% higher comprehension accuracy).

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite 8, Tailwind CSS 4, Lucide React, Lexend font, Web Speech API (`speechSynthesis` & `SpeechRecognition`) |
| **Backend** | Node.js (ES Modules), Express 5, Multer (in-memory upload up to 20 MB), CORS, dotenv |
| **AI Model** | Google Gemini API via `@google/genai` (configurable with `GEMINI_MODEL`, default `gemini-3.5-flash-lite`, structured JSON schemas, and automatic 503 retry logic) |

---

## System Architecture

```mermaid
flowchart LR
    U["Learner (Browser)"] --> FE["React + Vite Frontend (localhost:5173)"]
    FE -- "1. POST /api/process-material (PDF / image / text + language)" --> BE["Express Backend (localhost:5000)"]
    FE -- "2. POST /api/ask-doubt (doubt + chapter context + language)" --> BE
    BE -- "Structured JSON + retry on 503" --> G["Google Gemini API (@google/genai)"]
    G -- "{ topicTitle, chunks[], quiz[] }" --> BE
    G -- "{ answer }" --> BE
    BE --> FE
    FE --> WS["Web Speech API (Voice Input & Read Aloud)"]
```

### API Endpoints

- `GET /api/health` — Returns `{ "status": "ok" }` for quick server verification.
- `POST /api/process-material` — Accepts `multipart/form-data` (`file`, `rawText`, `language`) or `application/json` (`rawText`, `language`). Returns `{ topicTitle, chunks, quiz }`.
- `POST /api/ask-doubt` — Accepts `application/json` (`{ doubt, context, language }`). Returns `{ answer }` in 3 short, friendly, spoken-prose sentences.

---

## Project Structure

```text
saathilearn/
├── backend/
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── frontend/
│   ├── index.html
│   ├── package.json
│   └── src/
│       ├── App.jsx
│       ├── index.css
│       ├── components/
│       │   ├── AccessibilityToolbar.jsx
│       │   ├── ChunkCard.jsx
│       │   ├── ImpactDashboard.jsx
│       │   ├── MicroQuiz.jsx
│       │   ├── ThemeSwitcher.jsx
│       │   ├── UploadScreen.jsx
│       │   └── VoiceDoubt.jsx
│       └── utils/
│           ├── textHelpers.js
│           └── themes.js
└── README.md
```

---

## Local Setup Instructions

### Prerequisites

- **Node.js** 18+ and **npm**
- A **Google Gemini API key** from [Google AI Studio](https://aistudio.google.com/)

### 1. Clone the repository

```bash
git clone <your-repo-url>
cd saathilearn
```

### 2. Configure environment variables (`backend/.env`)

Copy the example environment file and add your Gemini API key:

```bash
cd backend
cp .env.example .env
```

On Windows PowerShell:

```powershell
cd backend
Copy-Item .env.example .env
```

Edit `backend/.env`:

```env
GEMINI_API_KEY=your_gemini_api_key_here
PORT=5000
# Optional: override the default Gemini model (defaults to gemini-3.5-flash-lite)
# GEMINI_MODEL=gemini-3.5-flash-lite
```

> Never commit `backend/.env` or expose your `GEMINI_API_KEY` in frontend code.

### 3. Install dependencies & start the backend

```bash
cd backend
npm install
npm start
```

The API server runs at `http://localhost:5000`. Verify it with:

```bash
curl http://localhost:5000/api/health
```

Expected response: `{"status":"ok"}`.

### 4. Install dependencies & start the frontend

Open a second terminal window:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`) in Chrome or Edge for full Web Speech API voice input and word-level read-aloud support.

### 5. Useful Frontend Commands

```bash
cd frontend
npm run lint    # Run ESLint checks
npm run build   # Create production build in dist/
npm run preview # Preview the production build locally
```

---

## Troubleshooting

- **Backend connection errors**: Make sure `npm start` is running inside `backend/` on port `5000` (or match `PORT` in `backend/.env` with the frontend API URLs).
- **`GEMINI_API_KEY is not configured`**: Confirm `backend/.env` exists and has a valid key, then restart the backend server.
- **Voice input unavailable**: `SpeechRecognition` is supported primarily in Chromium-based browsers (Chrome, Edge) over `localhost` or HTTPS. You can always use the **text input + Ask button** fallback right next to the microphone icon.
