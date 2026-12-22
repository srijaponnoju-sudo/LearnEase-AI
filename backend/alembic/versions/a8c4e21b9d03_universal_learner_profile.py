"""universal_learner_profile

Revision ID: a8c4e21b9d03
Revises: f115a439dc7c
Create Date: 2026-12-22 23:12:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a8c4e21b9d03"
down_revision: Union[str, None] = "f115a439dc7c"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _cols(table_name: str) -> set[str]:
    insp = sa.inspect(op.get_bind())
    return {c["name"] for c in insp.get_columns(table_name)}


def upgrade() -> None:
    lp_cols = _cols("learner_profiles")
    with op.batch_alter_table("learner_profiles", schema=None) as batch_op:
        # Allow missing academic classification so any learner can start immediately
        batch_op.alter_column(
            "education_level_id",
            existing_type=sa.String(length=40),
            nullable=True,
        )
        batch_op.alter_column(
            "education_level",
            existing_type=sa.String(length=80),
            nullable=True,
        )

        if "learner_identity" not in lp_cols:
            batch_op.add_column(sa.Column("learner_identity", sa.String(length=50), nullable=True))
        if "topics_of_interest_json" not in lp_cols:
            batch_op.add_column(
                sa.Column("topics_of_interest_json", sa.Text(), nullable=False, server_default="[]")
            )
        if "short_term_goal" not in lp_cols:
            batch_op.add_column(sa.Column("short_term_goal", sa.String(length=300), nullable=True))
        if "long_term_goal" not in lp_cols:
            batch_op.add_column(sa.Column("long_term_goal", sa.String(length=300), nullable=True))
        if "existing_knowledge" not in lp_cols:
            batch_op.add_column(sa.Column("existing_knowledge", sa.Text(), nullable=True))
        if "learning_pace" not in lp_cols:
            batch_op.add_column(
                sa.Column("learning_pace", sa.String(length=30), nullable=False, server_default="moderate")
            )
        if "knowledge_level" not in lp_cols:
            batch_op.add_column(
                sa.Column("knowledge_level", sa.String(length=40), nullable=False, server_default="beginner")
            )
        if "teaching_preferences_json" not in lp_cols:
            batch_op.add_column(
                sa.Column(
                    "teaching_preferences_json",
                    sa.Text(),
                    nullable=False,
                    server_default='["simple_explanations"]',
                )
            )
        if "preferred_teaching_mode" not in lp_cols:
            batch_op.add_column(
                sa.Column("preferred_teaching_mode", sa.String(length=30), nullable=False, server_default="patient")
            )
        if "onboarding_path" not in lp_cols:
            batch_op.add_column(sa.Column("onboarding_path", sa.String(length=30), nullable=True))
        if "diagnostic_skipped" not in lp_cols:
            batch_op.add_column(
                sa.Column("diagnostic_skipped", sa.Boolean(), nullable=False, server_default=sa.false())
            )


def downgrade() -> None:
    op.execute(sa.text("UPDATE learner_profiles SET education_level_id = 'school_6_10' WHERE education_level_id IS NULL"))
    op.execute(sa.text("UPDATE learner_profiles SET education_level = 'Class 6 to Class 10' WHERE education_level IS NULL"))

    lp_cols = _cols("learner_profiles")
    with op.batch_alter_table("learner_profiles", schema=None) as batch_op:
        for col_name in (
            "diagnostic_skipped",
            "onboarding_path",
            "preferred_teaching_mode",
            "teaching_preferences_json",
            "knowledge_level",
            "learning_pace",
            "existing_knowledge",
            "long_term_goal",
            "short_term_goal",
            "topics_of_interest_json",
            "learner_identity",
        ):
            if col_name in lp_cols:
                batch_op.drop_column(col_name)

        batch_op.alter_column(
            "education_level",
            existing_type=sa.String(length=80),
            nullable=False,
        )
        batch_op.alter_column(
            "education_level_id",
            existing_type=sa.String(length=40),
            nullable=False,
        )
