# LearnEase AI — Local Windows Demo Guide

This guide walks you through running LearnEase AI locally in **VS Code on Windows 10/11** and exploring the full learning journey without needing any paid API keys.

When no LLM key is configured in `.env`, LearnEase AI runs in **Deterministic Development Mode** (`deterministic_development`), which is clearly badged in the UI and `/health` endpoint.

---

## 1. Local URLs
- **Frontend Web App**: `http://localhost:5173`
- **Backend Health Check**: `http://127.0.0.1:8000/health`
- **Backend Interactive API Docs (Swagger)**: `http://127.0.0.1:8000/docs`

---

## 2. Register, Onboard, and Explore

1. Open `http://localhost:5173` in **Microsoft Edge**.
2. Click **Get Started** on the Landing Page (or **Sign In** if you already created an account).
3. On `/auth`, fill in **Full Name**, **Email Address**, **Password**, choose role **Student**, and click **Create Account**.
4. On `/onboarding`:
   - **Path A (Fastest)**: Click **Start Learning Immediately** -> enter your preferred language/topic or click **Skip Optional Questions & Enter Workspace**.
   - **Path B (Optional Academic Profile)**: Choose **Personalise My Learning** to select an education level, board, class/year, or stream.
5. You will land on `/dashboard` (**Dashboard**), where you can see **"What would you like to learn today?"**.

---

## 3. Demo Learning Journey (No Document Upload Required)

1. From `/dashboard` or `/tutor` (**AI Tutor**), type any general topic—no PDF upload is needed:
   - `"I want to learn Python programming from zero."`
   - `"Teach me Linear Equations step by step."`
   - `"Explain Newton's Laws of Motion with everyday examples."`
   - `"Teach me Atomic Structure."`
2. Click **Learn with AI Tutor** (or **Send**).
3. Inspect the **AI Provider Status** badge (**Deterministic Dev Mode** when no live key is configured).
4. Use the interactive follow-up buttons or prompts:
   - Ask `"Explain more simply"` or `"Give me a real-world example"`.
   - Switch teaching modes (`Patient Teacher`, `Visual Explainer`, `Exam Coach`, `Socratic Tutor`, `Practical Mentor`).
   - Switch language (`English`, `తెలుగు (TE)`, `हिन्दी (HI)`) or ask in Telugu/Hindi, e.g. `"పైథాన్ వేరియబుల్స్ అంటే ఏమిటి?"` or `"लीनियर इक्वेशन आसान भाषा में समझाओ"`.
5. Complete the **Quick Knowledge Check** inline practice question and click **Check Answer** to see immediate feedback and your updated topic-specific mastery estimate (`Est. Mastery`, `Confidence`, `Demonstrated`).
6. Click **Save Lesson** to store it in your library, and verify **Saved Sessions** persists across page reloads.

---

## 4. Document-Grounded RAG, Accessibility & Settings

1. **My Library (`/library`)**: Select a discipline under **Choose discipline sample to seed** (e.g., `Mathematics`, `Physics`, `Computer Science`) or upload your own `.pdf`, `.pptx`, `.docx`, `.txt`, `.md`, or image file.
2. Return to **AI Tutor (`/tutor`)**, pick the document in **Document Context**, and ask `"What does my uploaded textbook say about linear equations?"` to see **Verified Source Citations** with page/chapter references.
3. **Accessibility (`/accessibility`)**: Toggle **Light**, **Dark**, or **High Contrast** themes, font scaling (`100%–150%`), reduced motion, and browser **Read Aloud (TTS)** Play/Pause/Resume/Stop controls.
4. **Settings (`/settings`)**: Review **Persistent Learning Memory**, update **Learning Pace**, and inspect the **AI Provider Status** panel (**Active Provider**, **Selected Model**, **Connection Status**, **Last Health Check**).
