# SkillLens Architecture

## High-Level Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                        BROWSER (Client-Side)                     │
│                                                                  │
│  ┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐   │
│  │  Screen 1 │───▶│ Loading  │───▶│ Screen 2 │───▶│ Screen 3 │   │
│  │  INPUT    │    │ Analysis │    │ ASSESS   │    │ REPORT   │   │
│  └──────────┘    └──────────┘    └──────────┘    └──────────┘   │
│       │               │               │               │         │
│       │          ┌────┴────┐     ┌────┴────┐    ┌────┴────┐    │
│       │          │Phase 1+2│     │ Phase 3 │    │Phase 4+5│    │
│       ▼          │ JD Parse│     │  Chat   │    │Gap+Plan │    │
│  ┌─────────┐     │+Resume  │     │  Loop   │    │         │    │
│  │ pdf.js  │     └────┬────┘     └────┬────┘    └────┬────┘    │
│  │ Parser  │          │               │              │          │
│  └─────────┘          ▼               ▼              ▼          │
│                  ┌─────────────────────────────────────┐        │
│                  │        Gemini API Service            │        │
│                  │    (src/services/claude.js)          │        │
│                  └──────────────┬──────────────────────┘        │
│                                 │                                │
└─────────────────────────────────┼────────────────────────────────┘
                                  │ HTTPS
                                  ▼
                    ┌──────────────────────────┐
                    │    Google Gemini API      │
                    │    gemini-2.0-flash       │
                    └──────────────────────────┘
```

## Agent Phases

```
Phase 1: JD Parser          → Extract skills + required levels from JD
Phase 2: Resume Analyzer    → Estimate claimed proficiency from resume
Phase 3: Conversational     → Interactive Q&A to assess real skill (LOOP)
Phase 4: Gap Analyzer       → Compare required vs assessed scores
Phase 5: Learning Planner   → Generate personalised study resources
```

## State Machine

```
input ──▶ analyzing ──▶ assessing ──▶ report
  ▲                                     │
  └─────────────── restart ─────────────┘
```

## Directory Structure

```
skilllens/
├── public/
│   └── favicon.svg
├── src/
│   ├── components/
│   │   ├── InputScreen.jsx      # JD + Resume upload
│   │   ├── AssessmentScreen.jsx  # Conversational chat UI
│   │   ├── ReportScreen.jsx      # Scores + learning plan
│   │   └── LoadingScreen.jsx     # Loading state
│   ├── services/
│   │   ├── claude.js             # All Gemini API calls
│   │   └── pdfParser.js          # Client-side PDF parsing
│   ├── App.jsx                   # Main app + state machine
│   ├── main.jsx                  # Entry point
│   └── index.css                 # Design system + Tailwind
├── samples/
│   ├── sample-jd.txt
│   └── sample-resume.txt
├── docs/
│   └── architecture.md
├── .env.example
├── README.md
└── vite.config.js
```
