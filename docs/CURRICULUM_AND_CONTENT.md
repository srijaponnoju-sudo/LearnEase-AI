# Curriculum & Content Architecture

## Hierarchy & Isolation
`Education Level (education_level_id) → Board/Institution (board_id) → Class/Year (class_or_year) → Stream/Branch (stream_id) → Subject (subject_id) → Chapter → Topic → Learning Objective`

- Changing the education level during onboarding automatically clears incompatible downstream board, class/year, stream, and subject selections.
- `Document` and `DocumentChunk` store subject metadata; `rag_service.retrieve_relevant_chunks()` filters by `subject` when querying across documents so Biology passages cannot contaminate Mathematics or Engineering queries.

## Covered Pathways
1. **Nursery to Class 5**: Early Years (Nursery/LKG/UKG) + Primary (Classes 1–5): Language, Maths, EVS, General Science.
2. **Classes 6–10 (SSC State Board, CBSE NCERT, ICSE)**: Maths, Physics, Chemistry, Biology, History, Geography, Civics, English, Telugu, Hindi, Computer Science.
3. **Intermediate (+1 / +2)**: MPC, BiPC, CEC, MEC stream-isolated subjects.
4. **Diploma / Polytechnic (SBTET / AICTE)**: CSE, ECE, EEE, Mechanical, Civil.
5. **B.Tech / Engineering**: First-Year Common, CSE, AI & Data Science, ECE, EEE, Mechanical, Civil.

## Multi-Discipline Curated Sample Lessons
Verified curated samples exist for: **Mathematics** (Linear Equations), **Physics** (Newton's Laws of Motion), **Chemistry** (Atomic Structure), **Biology** (Human Digestive System), **History** (Indian Freedom Movement), **Geography** (Water Cycle), **Computer Science** (Data Structures & Recursion), **Engineering** (Database Fundamentals & 3NF), and **Primary Mathematics** (Shapes & Counting).
