"""Secure, typed ToolRegistry & ToolExecutor providing 30+ real executable learning, assessment, document, progress, and accessibility tools."""

import asyncio
import logging
import re
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Callable, Dict, List, Optional, Type

from pydantic import BaseModel, Field, ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.models import (
    Document,
    DocumentChunk,
    DocumentPage,
    MisconceptionRecord,
    StudyPlanTask,
    TopicMastery,
)
from app.services.adaptive_service import (
    build_mastery_evidence_summary,
    compute_mastery_confidence,
    compute_mastery_estimate,
    derive_topic_knowledge_level,
    generate_learning_recommendations,
    get_or_create_topic_mastery,
)
from app.services.agent.memory_service import learning_memory
from app.services.agent.schemas import ToolCallRecord
from app.services.cross_lingual import CONCEPT_LEXICON, detect_script_language, normalize_text
from app.services.curriculum_catalog import get_questions_for_selection
from app.services.evaluation_service import _classify_mistake
from app.services.knowledge_graph import get_next_topics, get_prerequisites
from app.services.rag_service import retrieve_relevant_chunks


logger = logging.getLogger("learnease.agent.tools")


# ---- Curated Knowledge Templates for Zero-API-Key Deterministic Educational Help ----
TOPIC_KNOWLEDGE_BASE: Dict[str, Dict[str, Any]] = {
    "Python Programming": {
        "objective": "Understand Python variables, data types, conditions, loops, and write your first working script.",
        "intro": "Python is a readable, beginner-friendly programming language widely used for automation, web apps, data science, and AI.",
        "prereqs": ["Basic computer typing", "Logical step-by-step thinking"],
        "explanation": "In Python, you store data in named variables (no type declaration needed), make decisions with `if/elif/else`, repeat steps with `for`/`while` loops, and organize reusable logic inside `def` functions.",
        "analogy": "Think of a variable like a labelled kitchen jar: `sugar_grams = 500` puts 500 inside a jar labelled `sugar_grams`. You can update or check what's inside anytime.",
        "steps": [
            "Store a value: `name = 'Asha'` and `score = 85`.",
            "Show output: `print(f'Hello {name}, score: {score}')`.",
            "Make a decision: `if score >= 50: print('Pass')`.",
            "Repeat with a loop: `for i in range(1, 4): print(i)` prints 1, 2, 3.",
            "Wrap logic in a function: `def add(a, b): return a + b`.",
        ],
        "examples": [
            "```python\nmarks = [72, 85, 91]\ntotal = 0\nfor m in marks:\n    total += m\nprint('Average:', total / len(marks))  # Output: 82.666...\n```",
            "```python\ndef is_even(n):\n    return n % 2 == 0\n\nprint(is_even(8))  # True\nprint(is_even(7))  # False\n```",
        ],
        "visual": "Input -> Variables (Storage) -> Conditions/Loops (Logic) -> Output (print / return)",
        "guided": "Trace what `for i in range(3): print(i * 2)` prints on each step.",
        "independent": "Write a short Python snippet using a variable `price` and compute a 10% discount.",
        "check_q": "What is the output of `x = 5; x = x + 3; print(x)` in Python?",
        "next_topic": "Python Lists, Dictionaries & Functions",
    },
    "Java Recursion": {
        "objective": "Trace and write recursive Java methods safely using a clear base case and recursive step.",
        "intro": "Recursion occurs when a Java method calls itself to solve a smaller version of the same problem.",
        "prereqs": ["Java methods & parameters", "Call Stack (LIFO)"],
        "explanation": "Every valid recursive method needs two parts: (1) a Base Case that stops calling itself, and (2) a Recursive Step that moves the input strictly closer to the base case. Each call sits on the JVM Call Stack until the base case returns.",
        "analogy": "Opening nested Russian dolls: keep opening smaller dolls (recursive step) until you reach the smallest solid doll (base case), then close them back up in reverse order.",
        "steps": [
            "Identify the smallest solvable input (e.g., `n == 0` or `n == 1`).",
            "Write the base case `return` first so the method cannot loop forever.",
            "Reduce the problem size in the recursive call (e.g., `factorial(n - 1)`).",
            "Trace the JVM call stack frames going down and returning upward.",
        ],
        "examples": [
            "```java\npublic static int factorial(int n) {\n    if (n <= 1) return 1;            // Base case\n    return n * factorial(n - 1);     // Recursive step\n}\n// Trace: factorial(3) -> 3 * factorial(2) -> 3 * 2 * 1 = 6\n```",
        ],
        "visual": "factorial(3)\n  -> 3 * factorial(2)\n       -> 2 * factorial(1) [returns 1]\n  <- returns 6",
        "guided": "Trace `sum(3)` where `sum(n) = n + sum(n - 1)` and base case `n == 0` returns `0`.",
        "independent": "Write a recursive Java method to count down from `n` to `1`.",
        "check_q": "What runtime error happens in Java if a recursive method has no reachable base case?",
        "next_topic": "Divide & Conquer (Merge Sort & Binary Search)",
    },
    "Artificial Intelligence": {
        "objective": "Understand what AI and Machine Learning are, how models learn from data, and real-world uses.",
        "intro": "Artificial Intelligence (AI) refers to computer systems designed to perform tasks like understanding language, recognizing images, or making predictions.",
        "prereqs": ["Everyday familiarity with apps or recommendations"],
        "explanation": "Unlike traditional rules (`if-else` written manually by humans), Machine Learning (a core branch of AI) learns patterns from examples (data). Neural networks combine many simple mathematical layers to handle text, audio, and images.",
        "analogy": "Teaching a child to recognize mangoes: instead of writing 100 exact rules for shade and shape, you show many example photos until they spot patterns accurately.",
        "steps": [
            "Collect representative examples (Training Data).",
            "Extract features or patterns using an ML algorithm.",
            "Measure prediction errors using a Loss Function.",
            "Adjust model weights iteratively to reduce errors.",
            "Evaluate on unseen test data before real use.",
        ],
        "examples": [
            "Spam filter learning from emails marked 'Spam' vs 'Not Spam'.",
            "Regional-language voice assistant converting speech into Telugu or Hindi text.",
        ],
        "visual": "Examples (Data) -> Model Training -> Pattern Learning -> Predictions on New Data -> Evaluation",
        "guided": "Name one everyday phone feature that uses AI and state what data it learns from.",
        "independent": "Contrast rule-based software with machine learning using a weather example.",
        "check_q": "Why must an AI model be tested on unseen data rather than only training examples?",
        "next_topic": "Machine Learning Fundamentals (Supervised vs Unsupervised)",
    },
    "English Grammar": {
        "objective": "Build clear, grammatically accurate English sentences using core parts of speech and tenses.",
        "intro": "Grammar is simply the pattern of how words fit together so listeners understand your meaning effortlessly.",
        "prereqs": ["Basic English reading familiarity"],
        "explanation": "Most English statements follow **Subject + Verb + Object** (e.g., `Asha reads a book`). Tenses signal time: **Present** (`I study`), **Past** (`I studied`), and **Future** (`I will study`).",
        "analogy": "Think of a sentence like a train: Subject is the engine (who acts), Verb is the movement (action), and Object is the coach carrying what receives the action.",
        "steps": [
            "Pick the Subject (I, You, She, They, Ravi).",
            "Choose the Verb matching time (eats, ate, will eat).",
            "Match Singular/Plural subject-verb agreement (`She walks`, `They walk`).",
            "Add the Object or extra detail cleanly.",
        ],
        "examples": [
            "Present simple: `She studies Python every morning.` (Note `-s` with `She`).",
            "Past simple: `Yesterday, they visited the library.`",
        ],
        "visual": "[Subject: Who] + [Verb: Action & Time] + [Object: What/Whom]",
        "guided": "Correct this sentence: `He go to school every day.`",
        "independent": "Write 3 short sentences about your day: one past, one present, one future.",
        "check_q": "Which verb completes: 'My friends ___ cricket yesterday.' (play / played / plays)?",
        "next_topic": "Prepositions, Articles (a/an/the) & Clear Paragraph Writing",
    },
    "Operating Systems": {
        "objective": "Understand how an OS manages processes, CPU scheduling, memory, and files.",
        "intro": "An Operating System (Windows, Linux, Android) is the manager sitting between hardware and user applications.",
        "prereqs": ["Basic familiarity with apps and computer RAM/storage"],
        "explanation": "The OS handles four key duties: (1) Process Management (running programs safely), (2) CPU Scheduling (deciding who gets the CPU next), (3) Memory Management (allocating RAM & virtual memory), and (4) File Systems & Security.",
        "analogy": "An OS is like a busy restaurant manager coordinating chefs (CPU), tables (RAM), recipes (Files), and customer orders (Processes) so nothing collides.",
        "steps": [
            "A program on disk becomes a **Process** when loaded into RAM.",
            "The **Scheduler** switches CPU rapidly across processes (FCFS, SJF, Round Robin).",
            "**Virtual Memory / Paging** lets programs use more address space safely.",
            "**Deadlock** occurs when two processes wait forever on each other's locked resources.",
        ],
        "examples": [
            "Round Robin gives every ready process an equal time slice (quantum) for fair responsiveness.",
        ],
        "visual": "User Apps -> Operating System (Scheduler / Memory / Files) -> Hardware (CPU / RAM / Disk)",
        "guided": "Why does opening many browser tabs slow down RAM before the CPU hits 100%?",
        "independent": "Compare FCFS and Round Robin scheduling for a short interactive chat app.",
        "check_q": "What are the two main differences between a Program and a Process?",
        "next_topic": "CPU Scheduling Algorithms & Deadlock Prevention",
    },
    "Arithmetic Foundations": {
        "objective": "Build confident number sense covering addition, subtraction, multiplication, division, and ratios.",
        "intro": "Mathematics from zero begins with comfortable everyday numbers, place value, and inverse operations.",
        "prereqs": ["Recognizing digits 0–9"],
        "explanation": "Every complex formula builds on 4 operations: Addition (`+` combining), Subtraction (`-` finding difference), Multiplication (`×` repeated addition), and Division (`÷` equal sharing). Use place value (Ones, Tens, Hundreds) to compute accurately.",
        "analogy": "At a local market: buying 3 apples at ₹20 each is `3 × 20 = ₹60`, paying ₹100 gives change `100 - 60 = ₹40`, and sharing ₹40 equally between 2 friends is `40 ÷ 2 = ₹20`.",
        "steps": [
            "Group numbers by Ones, Tens, Hundreds.",
            "Check subtraction using addition (`7 - 3 = 4` because `4 + 3 = 7`).",
            "See multiplication as equal groups (`4 × 5 = 5+5+5+5 = 20`).",
            "Check division using multiplication (`20 ÷ 4 = 5` because `5 × 4 = 20`).",
        ],
        "examples": [
            "`24 + 19 = (24 + 20) - 1 = 43` (mental friendly step!).",
            "Share 24 notebooks among 6 students -> `24 ÷ 6 = 4` notebooks each.",
        ],
        "visual": "[Addition (+) <-> Subtraction (-)]   |   [Multiplication (×) <-> Division (÷)]",
        "guided": "Compute `36 + 29` by rounding `29` to `30` first, then subtracting `1`.",
        "independent": "A packet costs ₹15. Find the cost of 4 packets and the change left from ₹100.",
        "check_q": "If 5 pens cost ₹60 equally, what is the cost of 1 pen?",
        "next_topic": "Fractions, Percentages & Simple Linear Equations",
    },
    "Quantitative Aptitude & Reasoning": {
        "objective": "Build a repeatable competitive-exam study foundation for percentages, ratios, time-speed-distance, and reasoning.",
        "intro": "Competitive exams reward speed AND accuracy on core arithmetic and logical reasoning patterns.",
        "prereqs": ["Basic arithmetic operations"],
        "explanation": "Start with high-frequency pillars: Percentages -> Profit/Loss -> Ratios -> Averages -> Time & Work -> Number Series & Syllogisms. Practice short daily timed sets and log every calculation error.",
        "analogy": "Treat aptitude like cricket net practice: build clean technique slowly first, then introduce a timer gradually.",
        "steps": [
            "Memorize key fraction-percentage bridges (`1/2=50%`, `1/4=25%`, `1/5=20%`, `1/8=12.5%`).",
            "Solve 10 concept-only questions untimed to master logic.",
            "Log recurring mistakes (unit mismatch, base-value error).",
            "Switch to 10-minute timed drills and review solutions immediately.",
        ],
        "examples": [
            "25% of 240 = `1/4 × 240 = 60` (instant mental calculation!).",
            "If Speed = 60 km/h for 2.5 hours, Distance = `60 × 2.5 = 150 km`.",
        ],
        "visual": "Week 1: Percentages & Ratios -> Week 2: Time/Work & Speed -> Week 3: Reasoning -> Week 4: Timed Mocks",
        "guided": "Convert `1/5` and `3/4` to percentages mentally.",
        "independent": "Calculate the final price of an ₹800 item after a 15% discount.",
        "check_q": "A price goes from ₹100 up by 20%, then down by 20%. Is the final price ₹100 or ₹96?",
        "next_topic": "Ratios, Proportions & Data Interpretation",
    },
    "Linear Equations": {
        "objective": "Solve single-variable linear equations of the form ax + b = c by balancing both sides.",
        "intro": "A linear equation equates two algebraic expressions of degree 1 (highest power of x is 1).",
        "prereqs": ["Arithmetic operations", "Signed integers"],
        "explanation": "Keep the equation balanced like a weighing scale: subtract or add the constant term b on both sides, then divide both sides by the non-zero coefficient a to isolate x.",
        "analogy": "A two-pan balance scale: whatever weight you add or remove from the left pan must also be added or removed from the right pan.",
        "steps": [
            "Start with `3x + 7 = 22`.",
            "Subtract 7 from both sides: `3x = 22 - 7 = 15`.",
            "Divide both sides by 3: `x = 15 / 3 = 5`.",
            "Verify by substitution: `3(5) + 7 = 15 + 7 = 22` (matches RHS!).",
        ],
        "examples": [
            "`2x - 5 = 11` -> add 5 to both sides -> `2x = 16` -> `x = 8`.",
            "`5x + 10 = 35` -> subtract 10 -> `5x = 25` -> `x = 5`.",
        ],
        "visual": "3x + 7 = 22  --(-7)-->  3x = 15  --(/3)-->  x = 5",
        "guided": "Solve `4x - 3 = 17` step by step and verify by substituting x back.",
        "independent": "Solve `6x + 4 = 28` and check your answer.",
        "check_q": "What is the value of x in `2x + 6 = 14`?",
        "next_topic": "Linear Equations in Two Variables & Graphing Lines",
    },
    "Newton's Laws of Motion": {
        "objective": "Apply Newton's three laws of motion and F = m * a with SI units.",
        "intro": "Newton's laws describe how forces change the motion of everyday objects, vehicles, and planets.",
        "prereqs": ["Mass (kg)", "Velocity and Acceleration (m/s^2)"],
        "explanation": "First Law (Inertia): objects keep their velocity unless a net external force acts. Second Law: net force equals mass times acceleration (`F = m * a`, unit Newton `N`). Third Law: every action force has an equal and opposite reaction force.",
        "analogy": "Pushing an empty shopping cart vs a full cart with the same force: the lighter cart accelerates faster (`a = F / m`).",
        "steps": [
            "Identify mass `m` in kg and acceleration `a` in m/s^2.",
            "Compute net force `F = m * a` in Newtons (N).",
            "Check direction: net force and acceleration point in the same direction.",
        ],
        "examples": [
            "A 5 kg object accelerating at 3 m/s^2 experiences `F = 5 * 3 = 15 N`.",
        ],
        "visual": "Net Force (F) = Mass (m, kg) × Acceleration (a, m/s^2)",
        "guided": "If net force is 20 N on a 4 kg block, find acceleration `a`.",
        "independent": "Explain why passengers lean forward when a bus brakes suddenly (First Law).",
        "check_q": "What net force is needed to accelerate a 2 kg mass at 6 m/s^2?",
        "next_topic": "Work, Energy, Power & Conservation of Momentum",
    },
    "Atomic Structure": {
        "objective": "Identify protons, neutrons, electrons, atomic number (Z), and mass number (A).",
        "intro": "Every element is made of atoms containing a dense central nucleus surrounded by electrons.",
        "prereqs": ["Matter & elements"],
        "explanation": "Protons (+1 charge) and neutrons (0 charge) sit inside the nucleus. Electrons (-1 charge) occupy energy shells around the nucleus. Atomic number `Z = protons`, and mass number `A = protons + neutrons`.",
        "analogy": "Like a tiny solar system where the heavy nucleus sits at the center and light electrons move in shells around it.",
        "steps": [
            "Read atomic number `Z` to count protons (and electrons in a neutral atom).",
            "Subtract `A - Z` to find the number of neutrons.",
            "Distribute electrons into shells (2, 8, 8...).",
        ],
        "examples": [
            "Carbon-12 (`Z=6, A=12`): 6 protons, 6 electrons, `12 - 6 = 6` neutrons.",
        ],
        "visual": "[Nucleus: Protons(+) + Neutrons(0)] <--- Shells: Electrons(-)",
        "guided": "Find protons, neutrons, and electrons in Sodium (`Z=11, A=23`).",
        "independent": "Draw or list the shell distribution (2, 8, ...) for Oxygen (`Z=8`).",
        "check_q": "How many neutrons are in an atom with mass number 14 and atomic number 6?",
        "next_topic": "Chemical Bonding & Periodic Table Trends",
    },
    "Java Arrays": {
        "subject": "Programming",
        "objective": "Declare, index (0 to length - 1), and loop through Java arrays safely.",
        "intro": "An array in Java holds a fixed-size sequence of elements of the same type.",
        "explanation": "Java arrays use 0-based indexing: `int[] marks = {75, 82, 91};` has `marks[0] = 75` and `marks[2] = 91`. The last valid index is always `marks.length - 1`.",
        "analogy": "Think of numbered hostel lockers starting at Locker 0 instead of Locker 1.",
        "steps": [
            "Declare and initialize: `int[] arr = {10, 20, 30};`",
            "Read elements using 0-based indices (`arr[0]` is `10`, `arr[2]` is `30`).",
            "Loop safely with `for (int i = 0; i < arr.length; i++)`.",
        ],
        "examples": ["`int[] scores = {5, 10, 15}; System.out.println(scores[1]); // prints 10`"],
        "visual": "[Index 0: 10] -> [Index 1: 20] -> [Index 2: 30]  (length = 3, max index = 2)",
        "guided": "Trace `int[] a = {4, 8, 12};` and find `a[2]`.",
        "independent": "Write a Java `for` loop that prints all elements of `a` without exceeding `a.length - 1`.",
        "check_q": "In `int[] a = {4, 8, 12};`, what is `a[2]`?",
        "next_topic": "2D Arrays & Searching",
    },
    "English Grammar": {
        "subject": "English Grammar",
        "objective": "Apply subject-verb agreement and simple present tense accurately.",
        "intro": "Clear sentences match the subject (who acts) with the right verb form.",
        "explanation": "In simple present tense, singular third-person subjects (`he`, `she`, `it`) take `-s`/`-es` (`She reads`), while plural subjects and `I`/`you` use the base verb (`They read`).",
        "analogy": "Just like matching a plug to its socket, a singular subject pairs with a singular verb.",
        "steps": [
            "Identify the main subject (`She` vs `They`).",
            "Check if it is singular third-person (`he/she/it` or one name).",
            "Add `-s`/`-es` only for singular third-person in simple present.",
        ],
        "examples": ["Correct: `Ravi plays cricket.` | Incorrect: `They plays cricket.` -> `They play cricket.`"],
        "visual": "he / she / it -> verb + s | I / you / we / they -> base verb",
        "guided": "Choose the right verb: `She (go / goes) to college every day.`",
        "independent": "Write two sentences: one starting with `He` and one starting with `They`.",
        "check_q": "Should we write 'They goes' or 'They go'?",
        "next_topic": "Past & Future Tenses",
    },
    "Machine Learning": {
        "subject": "Data Science & AI",
        "objective": "Explain supervised learning and why train/test splitting prevents overfitting.",
        "intro": "Machine Learning discovers patterns from examples rather than hard-coded rules.",
        "explanation": "In supervised learning, models learn from labeled `(X, y)` pairs. Always evaluate on an unseen test set so you measure generalization, not memorization (overfitting).",
        "analogy": "Testing a student only on memorized textbook questions doesn't prove understanding; unseen exam questions do.",
        "steps": [
            "Collect labeled features `X` and targets `y`.",
            "Split into Training set (learn patterns) and Test set (evaluate generalization).",
            "Compare train vs test score to detect overfitting.",
        ],
        "examples": ["Classification: Email -> Spam / Not Spam | Regression: House area -> Price."],
        "visual": "Data -> [Train Split -> Fit Model] + [Test Split -> Measure Unseen Accuracy]",
        "guided": "Classify predicting house price vs classifying spam email.",
        "independent": "Explain in one sentence why testing on training data hides overfitting.",
        "check_q": "Why do we hold out a separate Test set in Machine Learning?",
        "next_topic": "Overfitting, Regularization & Cross-Validation",
    },
}


def get_knowledge_entry(topic: str) -> Optional[Dict[str, Any]]:
    t_low = (topic or "").lower()
    for key, val in TOPIC_KNOWLEDGE_BASE.items():
        if key.lower() == t_low or key.lower() in t_low or t_low in key.lower():
            return val
    return None


@dataclass
class ToolExecutionContext:
    db: Session
    user_id: int
    language: str
    subject: str
    topic: str
    teaching_level: str
    document_id: Optional[int] = None
    local_context: str = "everyday_life"


@dataclass
class RegisteredTool:
    name: str
    category: str
    description: str
    input_schema: Type[BaseModel]
    handler: Callable[[ToolExecutionContext, BaseModel], Any]
    modifies_state: bool = False


# ---- Input Schemas ----
class TopicInput(BaseModel):
    topic: str = Field(min_length=1, max_length=150)
    subject: Optional[str] = Field(default=None, max_length=120)
    level: Optional[str] = Field(default=None, max_length=40)


class SimplifyInput(BaseModel):
    topic: str = Field(min_length=1, max_length=150)
    text: Optional[str] = Field(default=None, max_length=3000)


class DocSearchInput(BaseModel):
    query: str = Field(min_length=1, max_length=1000)
    document_id: Optional[int] = None
    subject: Optional[str] = None
    top_k: int = Field(default=5, ge=1, le=10)


class EvalAnswerInput(BaseModel):
    topic: str = Field(min_length=1, max_length=150)
    question_text: str = Field(min_length=1, max_length=1000)
    student_answer: str = Field(min_length=1, max_length=1000)
    expected_answer: str = Field(min_length=1, max_length=1000)


class SaveProgressInput(BaseModel):
    topic: str = Field(min_length=1, max_length=150)
    subject: str = Field(default="General", max_length=120)
    summary: str = Field(min_length=1, max_length=1000)


class UpdateMasteryInput(BaseModel):
    topic: str = Field(min_length=1, max_length=150)
    subject: str = Field(default="General", max_length=120)
    correct: bool
    difficulty: int = Field(default=2, ge=1, le=5)


class TranslateInput(BaseModel):
    text: str = Field(min_length=1, max_length=3000)
    target_language: str = Field(default="te", pattern="^(en|te|hi)$")


class SpeechTextInput(BaseModel):
    text: str = Field(min_length=1, max_length=4000)


class PlanInput(BaseModel):
    topic: str = Field(min_length=1, max_length=150)
    daily_minutes: int = Field(default=30, ge=10, le=240)
    days: int = Field(default=7, ge=1, le=30)


class EmptyInput(BaseModel):
    pass


class MathVerifyInput(BaseModel):
    expression: str = Field(min_length=1, max_length=500)


class PythonRunInput(BaseModel):
    code: str = Field(min_length=1, max_length=4000)


def _verify_math_expression(ctx: ToolExecutionContext, args: MathVerifyInput) -> Dict[str, Any]:
    from app.services.agent.safe_verifier import verify_math

    return verify_math(args.expression)


def _run_python_safely(ctx: ToolExecutionContext, args: PythonRunInput) -> Dict[str, Any]:
    from app.services.agent.safe_verifier import run_python_safely

    return run_python_safely(args.code)


# ---- Real Backend Tool Implementations ----
def _explain_concept(ctx: ToolExecutionContext, args: TopicInput) -> Dict[str, Any]:
    entry = get_knowledge_entry(args.topic)
    if entry:
        return {
            "topic": args.topic,
            "explanation": entry["explanation"],
            "analogy": entry["analogy"],
            "level": args.level or ctx.teaching_level,
        }
    return {
        "topic": args.topic,
        "explanation": f"{args.topic} is a structured concept in {args.subject or ctx.subject}. Start from its core definition, trace one clear worked example, then verify understanding with a quick check question.",
        "analogy": f"Connect {args.topic} to a familiar {ctx.local_context.replace('_', ' ')} scenario before memorizing technical terms.",
        "level": args.level or ctx.teaching_level,
    }


def _simplify_explanation(ctx: ToolExecutionContext, args: SimplifyInput) -> Dict[str, Any]:
    entry = get_knowledge_entry(args.topic)
    if args.text:
        sents = [s.strip() for s in re.split(r"(?<=[.!?।])\s+", args.text) if s.strip()]
        short = " ".join(sents[:2])
        return {"topic": args.topic, "simplified": short, "tip": "Read one sentence at a time and test with one small example."}
    if entry:
        return {"topic": args.topic, "simplified": entry["intro"], "analogy": entry["analogy"]}
    return {"topic": args.topic, "simplified": f"Simply put, {args.topic} breaks a bigger problem into small, predictable steps.", "tip": "Try explaining it back in your own words."}


def _generate_examples(ctx: ToolExecutionContext, args: TopicInput) -> Dict[str, Any]:
    entry = get_knowledge_entry(args.topic)
    if entry:
        return {"topic": args.topic, "examples": entry["examples"]}
    return {"topic": args.topic, "examples": [f"Everyday ({ctx.local_context.replace('_', ' ')}) scenario illustrating {args.topic}."]}


def _generate_analogy(ctx: ToolExecutionContext, args: TopicInput) -> Dict[str, Any]:
    entry = get_knowledge_entry(args.topic)
    return {
        "topic": args.topic,
        "analogy": entry["analogy"] if entry else f"Think of {args.topic} like organizing items in your {ctx.local_context.replace('_', ' ')} routine — clear rules prevent confusion.",
    }


def _generate_lesson(ctx: ToolExecutionContext, args: TopicInput) -> Dict[str, Any]:
    entry = get_knowledge_entry(args.topic)
    if entry:
        return {"topic": args.topic, "subject": args.subject or ctx.subject, **entry}
    prereqs = get_prerequisites(args.topic)
    nxt = get_next_topics(args.topic)
    return {
        "topic": args.topic,
        "subject": args.subject or ctx.subject,
        "objective": f"Build foundational confidence in {args.topic} and apply it to simple problems.",
        "intro": f"{args.topic} is a key concept in {args.subject or ctx.subject}.",
        "prereqs": prereqs or ["Basic reading & curiosity"],
        "explanation": f"Break {args.topic} into definition, key rule/principle, and practical usage.",
        "analogy": f"Relate {args.topic} to a familiar {ctx.local_context.replace('_', ' ')} example.",
        "steps": [
            f"Understand the goal of {args.topic}.",
            "Identify the 2–3 essential terms or formulas.",
            "Trace one concrete worked example carefully.",
            "Solve one similar problem independently.",
        ],
        "examples": [f"Worked starter example applying {args.topic} step-by-step."],
        "visual": f"[Foundation] -> [{args.topic}] -> [{nxt[0] if nxt else 'Next Application'}]",
        "guided": f"In one sentence, what problem does {args.topic} help solve?",
        "independent": f"Write or say one everyday example of {args.topic}.",
        "check_q": f"What is the core idea or rule behind {args.topic}?",
        "next_topic": nxt[0] if nxt else f"Intermediate Practice in {args.topic}",
    }


def _generate_learning_plan(ctx: ToolExecutionContext, args: PlanInput) -> Dict[str, Any]:
    prereqs = get_prerequisites(args.topic)
    steps = []
    if prereqs:
        steps.append({"day": 1, "focus": f"Quick prerequisite check: {prereqs[-1]}", "minutes": args.daily_minutes})
    phases = [
        f"Understand core basics of {args.topic}",
        f"Worked examples & visual notes on {args.topic}",
        f"Guided practice (Beginner -> Intermediate)",
        f"Mistake review & Teach-Back in your own words",
        f"Mixed application problems",
        f"Spaced repetition revision sheet",
        f"Self-assessment & next topic planning",
    ]
    start_day = len(steps) + 1
    for i, phase in enumerate(phases[: max(1, args.days - len(steps))]):
        steps.append({"day": start_day + i, "focus": phase, "minutes": args.daily_minutes})
    return {"topic": args.topic, "daily_minutes": args.daily_minutes, "plan": steps}


def _generate_summary(ctx: ToolExecutionContext, args: TopicInput) -> Dict[str, Any]:
    entry = get_knowledge_entry(args.topic)
    if entry:
        return {"topic": args.topic, "summary": f"{entry['intro']} {entry['explanation']}"}
    return {"topic": args.topic, "summary": f"Core summary for {args.topic}: focus on its definition, key steps, and one real-world application."}


def _generate_flashcards(ctx: ToolExecutionContext, args: TopicInput) -> Dict[str, Any]:
    entry = get_knowledge_entry(args.topic)
    if entry:
        return {
            "topic": args.topic,
            "flashcards": [
                {"front": f"What is the core idea of {args.topic}?", "back": entry["intro"]},
                {"front": f"Real-world analogy for {args.topic}?", "back": entry["analogy"]},
                {"front": entry["check_q"], "back": entry["explanation"][:220]},
            ],
        }
    return {
        "topic": args.topic,
        "flashcards": [
            {"front": f"Define {args.topic} simply.", "back": f"Core principle inside {args.subject or ctx.subject}."},
            {"front": f"Give one example of {args.topic}.", "back": f"Everyday {ctx.local_context.replace('_', ' ')} application."},
        ],
    }


def _generate_mind_map(ctx: ToolExecutionContext, args: TopicInput) -> Dict[str, Any]:
    prereqs = get_prerequisites(args.topic)
    nxt = get_next_topics(args.topic)
    entry = get_knowledge_entry(args.topic)
    branches = []
    if prereqs:
        branches.append({"label": "Prerequisites", "children": prereqs[:3]})
    if entry:
        branches.append({"label": "Key Steps", "children": [s[:60] for s in entry["steps"][:3]]})
    branches.append({"label": "Next Topics", "children": nxt[:3] or [f"Practice {args.topic}"]})
    return {"root": args.topic, "branches": branches}


def _generate_practice_questions(ctx: ToolExecutionContext, args: TopicInput) -> Dict[str, Any]:
    qs = get_questions_for_selection(subject=args.subject or ctx.subject)
    topic_match = [q for q in qs if args.topic.lower() in q["topic"].lower() or args.topic.lower() in q["subject"].lower()]
    chosen = (topic_match or qs)[:3]
    out = [
        {
            "question_id": q["question_id"],
            "subject": q["subject"],
            "topic": q["topic"],
            "difficulty": q["difficulty"],
            "question_type": q["question_type"],
            "question_text": q["question_text"],
            "options": q.get("options", []),
            "expected_answer": q["expected_answer"],
            "hint": q.get("hint", ""),
            "explanation": q.get("explanation", ""),
        }
        for q in chosen
    ]
    if not out:
        entry = get_knowledge_entry(args.topic)
        out.append(
            {
                "question_id": f"agent-{re.sub(r'[^a-z0-9]+', '-', args.topic.lower())[:24]}-1",
                "subject": args.subject or ctx.subject,
                "topic": args.topic,
                "difficulty": 1,
                "question_type": "short_answer",
                "question_text": entry["check_q"] if entry else f"Explain {args.topic} in your own words with one simple example.",
                "options": [],
                "expected_answer": entry["explanation"][:180] if entry else f"Core idea and example of {args.topic}.",
                "hint": entry["analogy"][:140] if entry else "Start with the simplest real-life example you know.",
                "explanation": entry["explanation"] if entry else "Compare your answer with the core steps above.",
            }
        )
    return {"topic": args.topic, "questions": out}


def _assess_learner_knowledge(ctx: ToolExecutionContext, args: TopicInput) -> Dict[str, Any]:
    tm = ctx.db.scalar(
        select(TopicMastery).where(
            TopicMastery.user_id == ctx.user_id,
            TopicMastery.topic.ilike(args.topic),
        )
    )
    if tm is None or tm.attempt_count == 0:
        return {
            "topic": args.topic,
            "assessed": False,
            "estimated_mastery": 0.0,
            "mastery_confidence": 0.0,
            "demonstrated_level": None,
            "evidence": f"No assessed attempts recorded for {args.topic} yet.",
        }
    return {
        "topic": tm.topic,
        "assessed": True,
        "estimated_mastery": tm.estimated_mastery,
        "mastery_confidence": tm.mastery_confidence,
        "demonstrated_level": tm.knowledge_level,
        "attempt_count": tm.attempt_count,
        "evidence": tm.evidence_summary or build_mastery_evidence_summary(tm),
    }


def _evaluate_answer(ctx: ToolExecutionContext, args: EvalAnswerInput) -> Dict[str, Any]:
    is_correct = args.student_answer.strip().lower() == args.expected_answer.strip().lower()
    if is_correct:
        return {"correct": True, "feedback": f"Correct! Verified answer: {args.expected_answer}."}
    mistake = _classify_mistake(args.topic, args.question_text, args.student_answer, args.expected_answer)
    return {"correct": False, "mistake": mistake.model_dump()}


def _detect_misconception(ctx: ToolExecutionContext, args: EvalAnswerInput) -> Dict[str, Any]:
    analysis = _classify_mistake(args.topic, args.question_text, args.student_answer, args.expected_answer)
    return analysis.model_dump()


def _recommend_next_topic(ctx: ToolExecutionContext, args: TopicInput) -> Dict[str, Any]:
    nxt = get_next_topics(args.topic)
    prereqs = get_prerequisites(args.topic)
    return {"topic": args.topic, "prerequisites": prereqs, "next_topics": nxt}


def _search_uploaded_documents(ctx: ToolExecutionContext, args: DocSearchInput) -> Dict[str, Any]:
    docs = ctx.db.scalars(
        select(Document).where(
            Document.owner_id == ctx.user_id,
            Document.is_deleted.is_(False),
            (Document.title.ilike(f"%{args.query}%")) | (Document.subject.ilike(f"%{args.query}%")),
        ).limit(args.top_k)
    ).all()
    return {"documents": [{"id": d.id, "title": d.title, "subject": d.subject, "page_count": d.page_count} for d in docs]}


def _retrieve_document_context(ctx: ToolExecutionContext, args: DocSearchInput) -> Dict[str, Any]:
    hits, sufficient = retrieve_relevant_chunks(
        ctx.db,
        owner_id=ctx.user_id,
        query=args.query,
        document_id=args.document_id or ctx.document_id,
        subject=args.subject if not (args.document_id or ctx.document_id) else None,
        top_k=args.top_k,
    )
    return {
        "sufficient": sufficient,
        "hits": [
            {
                "document_id": h.chunk.document_id,
                "document_title": h.chunk.document_title,
                "chunk_id": h.chunk.chunk_id,
                "page_number": h.chunk.page_number,
                "chapter": h.chunk.chapter,
                "excerpt": h.chunk.content[:320],
                "relevance_score": h.rrf_score,
            }
            for h in hits
        ],
    }


def _summarize_document_section(ctx: ToolExecutionContext, args: DocSearchInput) -> Dict[str, Any]:
    if not (args.document_id or ctx.document_id):
        return {"summary": "No specific document selected.", "pages": 0}
    did = args.document_id or ctx.document_id
    doc = ctx.db.scalar(select(Document).where(Document.id == did, Document.owner_id == ctx.user_id, Document.is_deleted.is_(False)))
    if doc is None:
        return {"summary": "Document not found or access denied.", "pages": 0}
    pages = ctx.db.scalars(select(DocumentPage).where(DocumentPage.document_id == doc.id).order_by(DocumentPage.page_number).limit(3)).all()
    combined = " ".join(p.cleaned_text[:300] for p in pages)
    return {"document_title": doc.title, "pages": len(pages), "summary": combined[:650]}


def _extract_key_concepts(ctx: ToolExecutionContext, args: DocSearchInput) -> Dict[str, Any]:
    low = args.query.lower()
    terms = []
    for en, te, hi, _ in CONCEPT_LEXICON:
        if en.lower() in low or te.lower() in low or hi.lower() in low:
            terms.append({"en": en, "te": te, "hi": hi})
    return {"concepts": terms[:8]}


def _get_learning_history(ctx: ToolExecutionContext, _args: EmptyInput) -> Dict[str, Any]:
    tms = ctx.db.scalars(
        select(TopicMastery).where(TopicMastery.user_id == ctx.user_id).order_by(TopicMastery.updated_at.desc()).limit(10)
    ).all()
    return {
        "topics": [
            {
                "subject": t.subject,
                "topic": t.topic,
                "estimated_mastery": t.estimated_mastery,
                "confidence": t.mastery_confidence,
                "knowledge_level": t.knowledge_level,
                "attempts": t.attempt_count,
            }
            for t in tms
        ]
    }


def _get_topic_progress(ctx: ToolExecutionContext, args: TopicInput) -> Dict[str, Any]:
    return _assess_learner_knowledge(ctx, args)


def _save_learning_progress(ctx: ToolExecutionContext, args: SaveProgressInput) -> Dict[str, Any]:
    item = learning_memory.upsert_memory(
        ctx.db,
        user_id=ctx.user_id,
        memory_type="lesson_progress",
        subject=args.subject,
        topic=args.topic,
        memory_key=f"lesson:{args.topic.lower().replace(' ', '_')[:80]}",
        memory_value=args.summary,
        confidence=0.8,
        source_ref="learning_agent",
    )
    return {"saved": True, "memory_id": item.id, "topic": args.topic}


def _update_topic_mastery(ctx: ToolExecutionContext, args: UpdateMasteryInput) -> Dict[str, Any]:
    tm = get_or_create_topic_mastery(ctx.db, user_id=ctx.user_id, subject=args.subject, topic=args.topic)
    tm.attempt_count += 1
    if args.correct:
        tm.correct_count += 1
    else:
        tm.incorrect_count += 1
    score_ratio = 1.0 if args.correct else 0.0
    cum_acc = tm.correct_count / max(1, tm.attempt_count)
    tm.accuracy_score = round(0.5 * cum_acc + 0.5 * score_ratio, 4)
    tm.retention_score = round(min(1.0, 0.4 * tm.retention_score + 0.6 * score_ratio), 4)
    tm.consistency_score = round(min(1.0, tm.attempt_count / 5.0), 4)
    tm.estimated_mastery = compute_mastery_estimate(tm)
    tm.mastery_confidence = compute_mastery_confidence(tm)
    tm.knowledge_level = derive_topic_knowledge_level(tm)
    tm.evidence_summary = build_mastery_evidence_summary(tm)
    tm.last_assessed_at = datetime.now(timezone.utc)
    ctx.db.flush()
    return {
        "topic": tm.topic,
        "estimated_mastery": tm.estimated_mastery,
        "mastery_confidence": tm.mastery_confidence,
        "knowledge_level": tm.knowledge_level,
    }


def _recommend_revision(ctx: ToolExecutionContext, _args: EmptyInput) -> Dict[str, Any]:
    return {"recommendations": generate_learning_recommendations(ctx.db, ctx.user_id)}


def _simplify_reading_level(ctx: ToolExecutionContext, args: SimplifyInput) -> Dict[str, Any]:
    return _simplify_explanation(ctx, args)


def _prepare_text_for_speech(ctx: ToolExecutionContext, args: SpeechTextInput) -> Dict[str, Any]:
    # Strip markdown symbols and code fences for accessible TTS read-aloud
    clean = re.sub(r"```.*?```", " [code example shown on screen] ", args.text, flags=re.DOTALL)
    clean = re.sub(r"[*_#`]+", "", clean)
    clean = normalize_text(clean)
    return {"speech_text": clean[:2500], "language": ctx.language}


def _process_transcribed_question(ctx: ToolExecutionContext, args: SpeechTextInput) -> Dict[str, Any]:
    clean = normalize_text(args.text)
    return {"normalized_question": clean, "detected_language": detect_script_language(clean)}


def _translate_learning_content(ctx: ToolExecutionContext, args: TranslateInput) -> Dict[str, Any]:
    glossary = []
    low = args.text.lower()
    for en, te, hi, _ in CONCEPT_LEXICON:
        if en.lower() in low or te.lower() in low or hi.lower() in low:
            native = te if args.target_language == "te" else (hi if args.target_language == "hi" else en)
            glossary.append(f"{en} -> {native}")
    return {
        "target_language": args.target_language,
        "glossary_terms": glossary[:10],
        "note": "Exact full-sentence translation uses the configured live LLM when available; deterministic mode preserves verified bilingual terminology.",
    }


class ToolRegistry:
    """Central registry enforcing schemas, authorization, timeout, and safe logging for all agent tools."""

    def __init__(self) -> None:
        self._tools: Dict[str, RegisteredTool] = {}
        self._register_defaults()

    def register(self, tool: RegisteredTool) -> None:
        self._tools[tool.name] = tool

    def list_tools(self) -> List[Dict[str, Any]]:
        return [
            {
                "name": t.name,
                "category": t.category,
                "description": t.description,
                "modifies_state": t.modifies_state,
                "input_schema": t.input_schema.model_json_schema(),
            }
            for t in self._tools.values()
        ]

    def get(self, name: str) -> Optional[RegisteredTool]:
        return self._tools.get(name)

    def _register_defaults(self) -> None:
        defs = [
            # Learning tools (12)
            RegisteredTool("explain_concept", "learning", "Explain a concept tailored to topic level.", TopicInput, _explain_concept),
            RegisteredTool("simplify_explanation", "learning", "Rewrite an explanation in simpler words.", SimplifyInput, _simplify_explanation),
            RegisteredTool("generate_examples", "learning", "Provide worked or everyday examples.", TopicInput, _generate_examples),
            RegisteredTool("generate_analogy", "learning", "Provide a relatable analogy.", TopicInput, _generate_analogy),
            RegisteredTool("generate_learning_plan", "learning", "Create a multi-day study roadmap.", PlanInput, _generate_learning_plan),
            RegisteredTool("generate_lesson", "learning", "Build a structured teaching session.", TopicInput, _generate_lesson),
            RegisteredTool("generate_summary", "learning", "Generate a concise topic summary.", TopicInput, _generate_summary),
            RegisteredTool("generate_flashcards", "learning", "Generate question-answer flashcards.", TopicInput, _generate_flashcards),
            RegisteredTool("generate_mind_map", "learning", "Generate hierarchical concept map data.", TopicInput, _generate_mind_map),
            RegisteredTool("generate_practice_questions", "learning", "Fetch or build topic practice questions.", TopicInput, _generate_practice_questions),
            RegisteredTool("generate_quiz", "learning", "Create an assessment quiz set.", TopicInput, _generate_practice_questions),
            RegisteredTool("generate_revision_plan", "learning", "Build a revision-focused study plan.", PlanInput, _generate_learning_plan),
            # Assessment tools (6)
            RegisteredTool("assess_learner_knowledge", "assessment", "Inspect topic-specific mastery & confidence.", TopicInput, _assess_learner_knowledge),
            RegisteredTool("generate_diagnostic_questions", "assessment", "Fetch diagnostic check questions.", TopicInput, _generate_practice_questions),
            RegisteredTool("evaluate_answer", "assessment", "Grade an answer with misconception feedback.", EvalAnswerInput, _evaluate_answer),
            RegisteredTool("detect_misconception", "assessment", "Classify likely misconception pattern.", EvalAnswerInput, _detect_misconception),
            RegisteredTool("estimate_topic_mastery", "assessment", "Return confidence-aware mastery estimate.", TopicInput, _assess_learner_knowledge),
            RegisteredTool("recommend_next_topic", "assessment", "Traverse prerequisite & next topic graph.", TopicInput, _recommend_next_topic),
            # Document tools (5)
            RegisteredTool("search_uploaded_documents", "document", "Search authenticated user's uploaded docs.", DocSearchInput, _search_uploaded_documents),
            RegisteredTool("retrieve_document_context", "document", "Run hybrid FAISS+BM25 retrieval with ownership check.", DocSearchInput, _retrieve_document_context),
            RegisteredTool("summarize_document_section", "document", "Summarize leading pages of an owned doc.", DocSearchInput, _summarize_document_section),
            RegisteredTool("extract_key_concepts", "document", "Extract matched bilingual STEM concepts.", DocSearchInput, _extract_key_concepts),
            RegisteredTool("generate_document_questions", "document", "Generate practice questions from document context.", TopicInput, _generate_practice_questions),
            # Progress tools (5)
            RegisteredTool("get_learning_history", "progress", "Fetch user's recent topic history.", EmptyInput, _get_learning_history),
            RegisteredTool("get_topic_progress", "progress", "Fetch user's topic-specific mastery record.", TopicInput, _get_topic_progress),
            RegisteredTool("save_learning_progress", "progress", "Record structured lesson memory.", SaveProgressInput, _save_learning_progress, modifies_state=True),
            RegisteredTool("update_topic_mastery", "progress", "Record an assessed answer into topic mastery.", UpdateMasteryInput, _update_topic_mastery, modifies_state=True),
            RegisteredTool("recommend_revision", "progress", "Fetch adaptive spaced-repetition recommendations.", EmptyInput, _recommend_revision),
            # Accessibility tools (4)
            RegisteredTool("simplify_reading_level", "accessibility", "Reduce reading complexity cleanly.", SimplifyInput, _simplify_reading_level),
            RegisteredTool("prepare_text_for_speech", "accessibility", "Clean text/markdown for accessible TTS.", SpeechTextInput, _prepare_text_for_speech),
            RegisteredTool("process_transcribed_question", "accessibility", "Normalize transcribed speech input.", SpeechTextInput, _process_transcribed_question),
            RegisteredTool("translate_learning_content", "accessibility", "Map technical terms for Telugu/Hindi/English.", TranslateInput, _translate_learning_content),
            # Safe Verification tools (2)
            RegisteredTool("verify_math_expression", "verification", "Safely compute arithmetic or solve/verify linear equations via AST.", MathVerifyInput, _verify_math_expression),
            RegisteredTool("run_python_safely", "verification", "Validate AST and run small Python snippets in an isolated subprocess.", PythonRunInput, _run_python_safely),
        ]
        for tool in defs:
            self.register(tool)


class ToolExecutor:
    """Validates inputs, enforces ownership & timeouts, and runs approved registry tools."""

    def __init__(self, registry: ToolRegistry) -> None:
        self.registry = registry

    async def execute(
        self,
        *,
        ctx: ToolExecutionContext,
        tool_name: str,
        raw_args: Dict[str, Any],
        timeout_seconds: float = 10.0,
    ) -> tuple[Optional[Any], ToolCallRecord]:
        tool = self.registry.get(tool_name)
        if tool is None:
            return None, ToolCallRecord(
                tool_name=tool_name,
                status="error",
                summary=f"Rejected unknown tool '{tool_name}'.",
            )
        t0 = time.perf_counter()
        try:
            validated = tool.input_schema.model_validate(raw_args)
        except ValidationError as exc:
            logger.warning("Tool %s validation failed (%d errors)", tool_name, exc.error_count())
            return None, ToolCallRecord(
                tool_name=tool_name,
                status="error",
                duration_ms=round((time.perf_counter() - t0) * 1000.0, 2),
                summary=f"Invalid arguments for '{tool_name}'.",
            )

        try:
            result = await asyncio.wait_for(
                asyncio.to_thread(tool.handler, ctx, validated),
                timeout=timeout_seconds,
            )
            dt = round((time.perf_counter() - t0) * 1000.0, 2)
            return result, ToolCallRecord(
                tool_name=tool_name,
                status="success",
                duration_ms=dt,
                summary=f"Executed {tool.category} tool cleanly.",
            )
        except asyncio.TimeoutError:
            return None, ToolCallRecord(
                tool_name=tool_name,
                status="error",
                duration_ms=round((time.perf_counter() - t0) * 1000.0, 2),
                summary=f"Tool '{tool_name}' timed out.",
            )
        except Exception as exc:  # noqa: BLE001
            logger.warning("Tool %s execution error: %s", tool_name, type(exc).__name__)
            return None, ToolCallRecord(
                tool_name=tool_name,
                status="error",
                duration_ms=round((time.perf_counter() - t0) * 1000.0, 2),
                summary=f"Tool error ({type(exc).__name__}).",
            )


tool_registry = ToolRegistry()
tool_executor = ToolExecutor(tool_registry)
