# Adaptive Learning, Mastery, Knowledge Graph & Evaluation

## 1. Transparent Mastery Formula (`adaptive_service.py`)
`estimated_mastery` combines normalized `[0, 1]` components:
- Accuracy (`0.35`)
- Teach-Back Explanation (`0.25`)
- Retention (`0.20`)
- Application at difficulty >= 3 (`0.10`)
- Consistency across attempts (`0.10`)
Multiplied by a low-attempt confidence dampener (`0.45 + 0.55 * min(1, attempts / 3)`). Explicitly presented as an adaptive estimate, never a standardized intelligence measure.

## 2. Dynamic Difficulty & Shuhari
- Accuracy `>= 80%` increases topic difficulty (`max 5`); `< 55%` gently reduces difficulty (`min 1`) and routes to prerequisite review.
- **Shuhari Progression**: `SHU` -> `HA` (`mastery >= 0.55`, `attempts >= 2`) -> `RI` (`mastery >= 0.82`, `attempts >= 4`, `explanation >= 0.65`).

## 3. NetworkX Prerequisite Graph (`knowledge_graph.py`)
Represents directed prerequisite chains (`Arithmetic Foundations -> Fractions -> Percentages`, `Plant Cell -> Photosynthesis`, `Arrays -> Stacks and Queues -> Functions & Call Stack -> Recursion`). When a learner struggles on a downstream topic, weak ancestors are surfaced first.

## 4. Mistake Detective & Teach-Back AI (`evaluation_service.py`)
- Incorrect practice responses log structured `MisconceptionRecord` items with evidence, comparison points, and targeted interventions.
- **Teach-Back AI** evaluates Telugu/Hindi/English explanations across 6 rubric scores, ensuring verbose filler text without scientific/math concepts cannot score high.
