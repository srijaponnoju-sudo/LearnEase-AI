"""Intent, subject, topic, and language classifier for universal learning requests."""

import re
from dataclasses import dataclass
from typing import Optional

from app.services.agent.schemas import AgentIntent
from app.services.cross_lingual import detect_script_language


TOPIC_CATALOG = [
    ("python", "Computer Science", "Python Programming"),
    ("java array", "Programming", "Java Arrays"),
    ("arrays", "Programming", "Java Arrays"),
    ("java recursion", "Computer Science", "Java Recursion"),
    ("recursion", "Computer Science", "Recursion"),
    ("stack", "Computer Science", "Stacks and Queues"),
    ("queue", "Computer Science", "Stacks and Queues"),
    ("data structure", "Computer Science", "Data Structures"),
    ("operating system", "Computer Science", "Operating Systems"),
    ("process scheduling", "Computer Science", "Operating Systems"),
    ("database", "Database Management Systems", "Database Fundamentals"),
    ("dbms", "Database Management Systems", "Database Fundamentals"),
    ("normalization", "Database Management Systems", "Database Fundamentals"),
    ("sql", "Database Management Systems", "Database Fundamentals"),
    ("machine learning", "Artificial Intelligence", "Machine Learning"),
    ("artificial intelligence", "Artificial Intelligence", "Artificial Intelligence"),
    ("neural network", "Artificial Intelligence", "Artificial Intelligence"),
    ("algorithm", "Computer Science", "Algorithms"),
    ("java loop", "Computer Science", "Java Loops"),
    ("for loop", "Computer Science", "Loops & Iteration"),
    ("while loop", "Computer Science", "Loops & Iteration"),
    ("loop", "Computer Science", "Loops & Iteration"),
    ("linear equation", "Mathematics", "Linear Equations"),
    ("algebra", "Mathematics", "Algebra"),
    ("calculus", "Mathematics", "Calculus"),
    ("percentage", "Mathematics", "Percentages"),
    ("ratio", "Mathematics", "Ratios"),
    ("fraction", "Mathematics", "Fractions"),
    ("math", "Mathematics", "Arithmetic Foundations"),
    ("newton", "Physics", "Newton's Laws of Motion"),
    ("ohm", "Physics", "Ohm's Law"),
    ("voltage", "Physics", "Ohm's Law"),
    ("resistance", "Physics", "Ohm's Law"),
    ("circuit", "Physics", "Series & Parallel Circuits"),
    ("thermodynamic", "Physics", "Thermodynamics"),
    ("physics", "Physics", "Newton's Laws of Motion"),
    ("atom", "Chemistry", "Atomic Structure"),
    ("acid", "Chemistry", "Acids and Bases"),
    ("chemistry", "Chemistry", "Atomic Structure"),
    ("photosynthesis", "Biology", "Photosynthesis"),
    ("chlorophyll", "Biology", "Photosynthesis"),
    ("digestive", "Biology", "Human Digestive System"),
    ("biology", "Biology", "Human Digestive System"),
    ("english grammar", "Languages", "English Grammar"),
    ("grammar", "Languages", "English Grammar"),
    ("tense", "Languages", "English Grammar"),
    ("freedom movement", "History", "Indian Freedom Movement"),
    ("history", "History", "Indian Freedom Movement"),
    ("water cycle", "Geography", "Water Cycle"),
    ("geography", "Geography", "Water Cycle"),
    ("competitive exam", "Competitive Exams", "Quantitative Aptitude & Reasoning"),
    ("aptitude", "Competitive Exams", "Quantitative Aptitude & Reasoning"),
    ("logic gate", "Digital Electronics", "Digital Logic Gates"),
    ("strength of materials", "Mechanical Engineering", "Strength of Materials"),
    # Telugu / Hindi topic keywords
    ("పైథాన్", "Computer Science", "Python Programming"),
    ("స్టాక్", "Computer Science", "Stacks and Queues"),
    ("పునరావృతం", "Computer Science", "Recursion"),
    ("కిరణజన్య", "Biology", "Photosynthesis"),
    ("శాతం", "Mathematics", "Percentages"),
    ("సమీకరణం", "Mathematics", "Linear Equations"),
    ("నిరోధం", "Physics", "Ohm's Law"),
    ("బలం", "Physics", "Newton's Laws of Motion"),
    ("గణితం", "Mathematics", "Arithmetic Foundations"),
    ("వ్యాకరణం", "Languages", "English Grammar"),
    ("प्रकाश संश्लेषण", "Biology", "Photosynthesis"),
    ("प्रतिरोध", "Physics", "Ohm's Law"),
    ("प्रतिशत", "Mathematics", "Percentages"),
    ("परमाणु", "Chemistry", "Atomic Structure"),
    ("पायथन", "Computer Science", "Python Programming"),
    ("डेटाबेस", "Database Management Systems", "Database Fundamentals"),
    ("जल चक्र", "Geography", "Water Cycle"),
    ("व्याकरण", "Languages", "English Grammar"),
    ("ऑपरेटिंग सिस्टम", "Computer Science", "Operating Systems"),
]


@dataclass
class ClassifiedIntent:
    intent: AgentIntent
    subject: str
    topic: str
    detected_language: str
    explicit_target_language: Optional[str]
    needs_clarification: bool
    wants_document: bool
    wants_general: bool
    confidence: float


class IntentClassifier:
    """Deterministic multilingual intent & subject router for universal learning conversations."""

    def classify(
        self,
        *,
        message: str,
        explicit_document_id: Optional[int] = None,
        explicit_subject: Optional[str] = None,
        explicit_topic: Optional[str] = None,
        action_hint: Optional[str] = None,
        fallback_topic: Optional[str] = None,
        fallback_subject: Optional[str] = None,
    ) -> ClassifiedIntent:
        text = (message or "").strip()
        low = text.lower()
        script_lang = detect_script_language(text)

        target_lang: Optional[str] = None
        if any(k in low for k in ("in telugu", "telugu lo", "తెలుగులో")):
            target_lang = "te"
        elif any(k in low for k in ("in hindi", "hindi mein", "हिन्दी में", "हिंदी में")):
            target_lang = "hi"
        elif any(k in low for k in ("in english", "english lo")):
            target_lang = "en"

        subject = explicit_subject or fallback_subject or ""
        topic = explicit_topic or ""
        for kw, mapped_subj, mapped_topic in TOPIC_CATALOG:
            if kw in low:
                subject = explicit_subject or mapped_subj
                topic = explicit_topic or mapped_topic
                break

        if not topic:
            topic = fallback_topic or ""
        if not subject:
            subject = "General"

        # Detect references to uploaded documents
        doc_markers = (
            "uploaded", "my textbook", "my document", "my pdf", "my notes",
            "chapter", "page ", "this file", "from the book", "this document",
            "అప్‌లోడ్", "పుస్తకంలో", "అధ్యాయం", "अपलोड", "पुस्तक", "अध्याय",
        )
        mentions_doc = any(m in low for m in doc_markers)
        wants_document = explicit_document_id is not None or mentions_doc

        # Vague confusion without any active topic or document -> ask gentle clarification
        vague_phrases = (
            "i do not understand this", "i don't understand this", "don't understand",
            "confused", "help me", "teach me something", "not clear",
        )
        if (
            not topic
            and not wants_document
            and (len(text.split()) <= 6 or any(vp in low for vp in vague_phrases))
            and not any(k in low for k in ("progress", "mastery", "history", "revision", "quiz", "test", "plan", "useful today"))
        ):
            if any(vp in low for vp in ("i do not understand this", "i don't understand this", "don't understand", "confused", "not clear")):
                return ClassifiedIntent(
                    intent="clarification",
                    subject=subject or "General",
                    topic="General",
                    detected_language=script_lang,
                    explicit_target_language=target_lang,
                    needs_clarification=True,
                    wants_document=False,
                    wants_general=False,
                    confidence=0.85,
                )

        # Teach me something useful today
        if "something useful today" in low or "surprise me" in low:
            return ClassifiedIntent(
                intent="lesson_request",
                subject=subject if subject != "General" else "Mathematics",
                topic=topic or "Percentages",
                detected_language=script_lang,
                explicit_target_language=target_lang,
                needs_clarification=False,
                wants_document=False,
                wants_general=True,
                confidence=0.8,
            )

        # Explicit action hint takes top priority
        if action_hint == "test_me":
            intent: AgentIntent = "assessment_request"
        elif action_hint == "plan":
            intent = "learning_plan"
        elif action_hint in ("flashcards", "mind_map", "summarize"):
            intent = "learning_activity"
        elif action_hint == "lesson":
            intent = "lesson_request"
        # Progress / history queries
        elif any(
            k in low
            for k in (
                "my progress", "my mastery", "how am i doing", "weak topic",
                "learning history", "what did i study", "revision due", "my score",
                "నా పురోగతి", "मेरी प्रगति",
            )
        ):
            intent = "progress_query"
        # Assessment / quiz requests
        elif any(
            k in low
            for k in (
                "test my knowledge", "quiz me", "practice question", "diagnostic",
                "assess my", "give me a quiz", "give me questions", "test me",
                "పరీక్ష", "క్విజ్", "प्रश्नों", "क्विज़", "टेस्ट",
            )
        ):
            intent = "assessment_request"
        # Study plan / roadmap requests
        elif any(
            k in low
            for k in (
                "learning plan", "study plan", "roadmap", "prepare for", "schedule",
                "plan to learn", "how should i study", "ప్రణాళిక", "अध्ययन योजना",
            )
        ):
            intent = "learning_plan"
        # Learning activity generators
        elif any(
            k in low
            for k in (
                "flashcard", "mind map", "concept map", "summary", "summarize",
                "revision sheet", "notes on", "make notes", "analogy", "cheat sheet",
            )
        ):
            intent = "learning_activity"
        # Full structured lesson requests
        elif any(
            k in low
            for k in (
                "teach me", "i want to learn", "from zero", "from scratch",
                "step by step lesson", "complete lesson", "start learning",
                "నేర్పించండి", "నేర్చుకోవాలి", "सिखाएं", "सीखना चाहता", "सीखना चाहती",
            )
        ):
            intent = "lesson_request"
        elif mentions_doc and any(k in low for k in ("practical example", "real world", "also explain", "in simple")):
            intent = "mixed_qa"
        elif mentions_doc or (explicit_document_id is not None and not topic):
            intent = "document_qa"
        elif explicit_document_id is not None:
            intent = "mixed_qa"
        else:
            intent = "general_explanation"

        # If asking about a document AND asking general knowledge concepts together
        if intent == "document_qa" and any(k in low for k in ("compare with", "outside", "real-world example")):
            intent = "mixed_qa"

        resolved_topic = topic or (self._extract_free_topic(text) if intent in ("lesson_request", "assessment_request", "learning_plan", "general_explanation") else "General")
        wants_general = intent in ("general_explanation", "lesson_request", "mixed_qa", "learning_plan", "learning_activity")

        return ClassifiedIntent(
            intent=intent,
            subject=subject or "General",
            topic=resolved_topic or "General",
            detected_language=script_lang,
            explicit_target_language=target_lang,
            needs_clarification=False,
            wants_document=wants_document or intent in ("document_qa", "mixed_qa"),
            wants_general=wants_general,
            confidence=0.82 if topic else 0.65,
        )

    @staticmethod
    def _extract_free_topic(text: str) -> str:
        cleaned = re.sub(
            r"(?i)^(teach me|i want to learn|explain|help me understand|what is|test my knowledge of|quiz me on|create a study plan for|give me a lesson on|tell me about)\s+",
            "",
            text.strip(),
        )
        cleaned = re.sub(r"(?i)\s+(in telugu|in hindi|in english|from zero|from scratch|with examples?|in simple language|step by step)[?.!]*$", "", cleaned)
        cleaned = cleaned.strip(" ?.!,:;")
        if not cleaned:
            return "General"
        return cleaned[:60].title()
