# SkillLens

> **"Beyond the resume."**

AI-powered skill assessment that goes deeper than keyword matching. SkillLens takes a job description and a candidate's resume, conversationally assesses real skill proficiency through an AI interviewer, identifies gaps, and generates a personalised learning plan.

![SkillLens](https://img.shields.io/badge/AI-Powered-6366f1?style=for-the-badge&logo=google&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)

---

## ✨ Features

- **🔍 Smart JD Parsing** — Automatically extracts required skills and proficiency levels from any job description
- **📄 Client-Side Resume Parsing** — PDF parsing happens entirely in the browser using pdf.js — nothing leaves your machine
- **💬 Conversational Assessment** — AI interviewer adapts follow-up questions based on response quality
- **📊 Gap Analysis** — Color-coded skill gap identification (None / Minor / Major)
- **📋 Personalised Learning Plan** — Curated resources with time estimates for each skill gap
- **🌙 Premium Dark Mode UI** — Glassmorphism, smooth animations, and modern design

---

## 🏗 Architecture

SkillLens runs entirely in the browser with no backend. All AI logic is powered by Google's Gemini API (free tier).

```
User Input → JD Parser → Resume Analyzer → Conversational Assessment → Gap Analysis → Learning Plan
```

**5 AI Agent Phases:**

| Phase | Purpose | I/O |
|-------|---------|-----|
| 1. JD Parser | Extract skills from job description | JD text → Skills JSON |
| 2. Resume Analyzer | Estimate claimed proficiency | Resume + Skills → Claimed levels |
| 3. Conversational Assessor | Interactive skill probing (loop) | Chat history → Score per skill |
| 4. Gap Analyzer | Compare required vs assessed | Skills + Scores → Gap severity |
| 5. Learning Plan Generator | Personalised study resources | Gaps → Resources with links |

See [docs/architecture.md](docs/architecture.md) for detailed diagrams.

---

## 🚀 Getting Started

### Prerequisites

- Node.js 18+ 
- A free [Google Gemini API key](https://aistudio.google.com/apikey)

### Setup

```bash
# 1. Clone the repository
git clone <repo-url>
cd skilllens

# 2. Install dependencies
npm install

# 3. Set up environment variables
cp .env.example .env
# Edit .env and add your Gemini API key:
# VITE_GEMINI_API_KEY=your-gemini-api-key-here

# 4. Start the dev server
npm run dev
```

The app will be available at `http://localhost:5173`

### Deploy to Vercel

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel

# Set environment variable in Vercel dashboard:
# VITE_GEMINI_API_KEY = your-gemini-api-key
```

---

## 📂 Project Structure

```
skilllens/
├── src/
│   ├── components/
│   │   ├── InputScreen.jsx      # Screen 1: JD + Resume upload
│   │   ├── AssessmentScreen.jsx  # Screen 2: Conversational chat
│   │   ├── ReportScreen.jsx      # Screen 3: Scores + learning plan
│   │   └── LoadingScreen.jsx     # Transition loading state
│   ├── services/
│   │   ├── claude.js             # All 5 Gemini API phases
│   │   └── pdfParser.js          # Client-side PDF text extraction
│   ├── App.jsx                   # Main app state machine
│   ├── main.jsx                  # Entry point
│   └── index.css                 # Design system (Tailwind v3)
├── samples/                      # Sample JD and resume for testing
├── docs/                         # Architecture documentation
├── .env.example                  # Environment template
└── vite.config.js                # Vite + Tailwind configuration
```

---

## 🧪 Sample Inputs & Outputs

### Sample Input — Job Description

See [`samples/sample-jd.txt`](samples/sample-jd.txt) for a complete Senior Full-Stack Engineer JD.

### Sample Input — Resume

See [`samples/sample-resume.txt`](samples/sample-resume.txt) for a matching candidate resume.

### Sample Output — Phase 1 (JD Parser)

```json
[
  { "skill": "React", "required_level": "advanced" },
  { "skill": "Node.js", "required_level": "advanced" },
  { "skill": "PostgreSQL", "required_level": "intermediate" },
  { "skill": "AWS", "required_level": "intermediate" },
  { "skill": "TypeScript", "required_level": "advanced" }
]
```

### Sample Output — Phase 4 (Gap Analysis)

```json
[
  { "skill": "React", "score": 8, "required": "advanced", "gap": "none" },
  { "skill": "Node.js", "score": 7, "required": "advanced", "gap": "none" },
  { "skill": "PostgreSQL", "score": 6, "required": "intermediate", "gap": "minor" },
  { "skill": "AWS", "score": 5, "required": "intermediate", "gap": "minor" },
  { "skill": "TypeScript", "score": 4, "required": "advanced", "gap": "minor" }
]
```

### Sample Output — Phase 5 (Learning Plan)

```json
[
  {
    "skill": "PostgreSQL",
    "gap": "minor",
    "resource": "PostgreSQL Tutorial — Advanced Queries & Performance",
    "link": "https://www.postgresql.org/docs/current/tutorial.html",
    "time_estimate": "2 weeks",
    "priority": 1
  },
  {
    "skill": "AWS",
    "gap": "minor",
    "resource": "AWS Solutions Architect Course — Stephane Maarek",
    "link": "https://www.udemy.com/course/aws-certified-solutions-architect-associate/",
    "time_estimate": "3 weeks",
    "priority": 2
  }
]
```

---

## 🔧 Tech Stack

| Technology | Purpose |
|-----------|---------|
| **React** (Vite) | Frontend UI framework |
| **Tailwind CSS v3** | Utility-first styling |
| **Google Gemini** (2.0 Flash) | AI engine for all assessment logic (free tier) |
| **pdf.js** | Client-side PDF text extraction |

---

## 🔐 Security Notes

- Your API key is bundled into the client-side build. This is acceptable for prototyping but **not recommended for production**
- PDF parsing happens entirely in the browser — no data is sent to any server except Google's Gemini API
- For production, wrap the Gemini API calls in a serverless function (Vercel Edge Functions, etc.)

---

## 📄 License

MIT
