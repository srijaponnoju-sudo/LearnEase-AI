"""Adaptive TeachingPlanner separating initial onboarding preference from demonstrated topic mastery."""

from dataclasses import dataclass, field
from typing import List

from app.services.agent.context_manager import LearnerContext
from app.services.agent.intent_classifier import ClassifiedIntent
from app.services.agent.schemas import TeachingLevelLabel


@dataclass
class TeachingPlan:
    teaching_level: TeachingLevelLabel
    difficulty_numeric: int
    difficulty_reason: str
    selected_tools: List[str] = field(default_factory=list)
    use_structured_lesson: bool = False
    should_retrieve_docs: bool = False
    grounding_mode: str = "general_knowledge"


class TeachingPlanner:
    """Determines topic-specific teaching depth, reason, and approved backend tool sequence."""

    def plan(
        self,
        *,
        ctx: LearnerContext,
        classified: ClassifiedIntent,
        action_hint: str | None = None,
    ) -> TeachingPlan:
        level, numeric, reason = self._resolve_topic_level(ctx, classified.topic)

        tools: List[str] = []
        use_lesson = False
        retrieve = classified.wants_document
        grounding = "general_knowledge"

        if classified.intent == "clarification":
            return TeachingPlan(
                teaching_level=level,
                difficulty_numeric=numeric,
                difficulty_reason=reason,
                selected_tools=[],
                use_structured_lesson=False,
                should_retrieve_docs=False,
                grounding_mode="clarification",
            )

        if classified.intent == "document_qa":
            tools = ["retrieve_document_context", "extract_key_concepts"]
            retrieve = True
            grounding = "uploaded_document"
        elif classified.intent == "mixed_qa":
            tools = ["retrieve_document_context", "explain_concept", "generate_examples"]
            retrieve = True
            grounding = "mixed"
        elif classified.intent == "progress_query":
            tools = ["get_topic_progress", "get_learning_history", "recommend_revision"]
            retrieve = False
            grounding = "learner_records"
        elif classified.intent == "assessment_request":
            tools = ["assess_learner_knowledge", "generate_diagnostic_questions", "generate_practice_questions"]
            retrieve = classified.wants_document
            grounding = "mixed" if classified.wants_document else "general_knowledge"
        elif classified.intent == "learning_plan":
            tools = ["get_topic_progress", "generate_learning_plan", "recommend_next_topic"]
            retrieve = False
            grounding = "general_knowledge"
        elif classified.intent == "learning_activity":
            if action_hint == "flashcards":
                tools = ["generate_flashcards"]
            elif action_hint == "mind_map":
                tools = ["generate_mind_map"]
            elif action_hint == "summarize":
                tools = ["summarize_document_section" if classified.wants_document else "generate_summary"]
            else:
                tools = ["generate_summary", "generate_flashcards", "generate_mind_map"]
            retrieve = classified.wants_document
            grounding = "mixed" if classified.wants_document else "general_knowledge"
        elif classified.intent == "lesson_request":
            use_lesson = True
            tools = ["get_topic_progress", "generate_lesson", "generate_analogy", "generate_practice_questions", "save_learning_progress"]
            retrieve = classified.wants_document
            grounding = "mixed" if classified.wants_document else "general_knowledge"
        else:
            if action_hint == "simpler":
                tools = ["simplify_explanation", "generate_analogy"]
            elif action_hint == "example":
                tools = ["generate_examples"]
            elif action_hint == "visual":
                tools = ["explain_concept", "generate_mind_map"]
            elif action_hint == "translate":
                tools = ["translate_learning_content"]
            else:
                tools = ["explain_concept", "generate_examples"]
            grounding = "general_knowledge"

        if ctx.preferred_language in ("te", "hi") and "translate_learning_content" not in tools:
            tools.append("prepare_text_for_speech")

        return TeachingPlan(
            teaching_level=level,
            difficulty_numeric=numeric,
            difficulty_reason=reason,
            selected_tools=tools,
            use_structured_lesson=use_lesson,
            should_retrieve_docs=retrieve,
            grounding_mode=grounding,
        )

    @staticmethod
    def _resolve_topic_level(ctx: LearnerContext, topic: str) -> tuple[TeachingLevelLabel, int, str]:
        """Use demonstrated topic mastery when available; never conflate global onboarding preference with mastery."""
        if ctx.topic_demonstrated_level and (ctx.topic_attempt_count > 0 or ctx.topic_mastery_confidence > 0):
            demo = ctx.topic_demonstrated_level
            level_map: dict[str, tuple[TeachingLevelLabel, int]] = {
                "start_from_zero": ("start_from_zero", 1),
                "beginner": ("beginner", 1),
                "intermediate": ("intermediate", 3),
                "advanced": ("advanced", 4),
                "expert": ("expert", 5),
            }
            lbl, num = level_map.get(demo, ("beginner", 2))
            pct = round(ctx.topic_mastery_estimate * 100)
            conf = round(ctx.topic_mastery_confidence * 100)
            if ctx.initial_preference_level in ("advanced", "intermediate") and lbl in ("start_from_zero", "beginner"):
                reason = (
                    f"Adapted to {lbl.replace('_', ' ')} for {topic} because practice shows {pct}% estimated mastery "
                    f"across {ctx.topic_attempt_count} question(s) (confidence {conf}%), even though your general preference is {ctx.initial_preference_level}."
                )
            else:
                reason = (
                    f"Selected {lbl.replace('_', ' ')} for {topic} from demonstrated topic mastery "
                    f"({pct}% est., {ctx.topic_attempt_count} attempt(s), confidence {conf}%)."
                )
            return lbl, num, reason

        pref = ctx.initial_preference_level
        if pref == "start_from_zero":
            return (
                "start_from_zero",
                1,
                f"Starting from absolute basics for {topic} based on your initial preference (no assessed attempts recorded yet).",
            )
        if pref == "intermediate":
            return (
                "intermediate",
                3,
                f"Using intermediate explanations for {topic} from your initial preference — will adapt automatically as you practise.",
            )
        if pref == "advanced":
            return (
                "advanced",
                4,
                f"Using advanced depth for {topic} from your initial preference (topic mastery is not yet verified by assessment).",
            )
        if pref == "assess_my_level":
            return (
                "beginner",
                2,
                f"Starting with accessible beginner depth for {topic} while assessing your topic-specific knowledge.",
            )
        return (
            "beginner",
            1,
            f"Using beginner-friendly step-by-step pacing for {topic} (no prior assessment recorded for this topic).",
        )


teaching_planner = TeachingPlanner()
