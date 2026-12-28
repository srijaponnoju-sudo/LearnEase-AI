"""Add CustomCurriculumCourse and LearnerProfile leaderboard opt-in fields.

Revision ID: c4e9a1f2b810
Revises: b9d7e34f1a22
Create Date: 2026-12-28 16:20:00.000000
"""

from alembic import op
import sqlalchemy as sa


revision = "c4e9a1f2b810"
down_revision = "b9d7e34f1a22"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("learner_profiles") as batch_op:
        batch_op.add_column(
            sa.Column("leaderboard_opt_in", sa.Boolean(), nullable=False, server_default=sa.false())
        )
        batch_op.add_column(sa.Column("leaderboard_nickname", sa.String(length=60), nullable=True))

    op.create_table(
        "custom_curriculum_courses",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("stage_id", sa.String(length=40), nullable=False),
        sa.Column("board_or_branch", sa.String(length=80), nullable=False, server_default="General"),
        sa.Column("subject", sa.String(length=120), nullable=False),
        sa.Column("chapter_title", sa.String(length=180), nullable=False),
        sa.Column("concept_title", sa.String(length=180), nullable=False),
        sa.Column("prerequisites_json", sa.Text(), nullable=False, server_default="[]"),
        sa.Column("learning_objective", sa.Text(), nullable=False, server_default=""),
        sa.Column("lesson_content", sa.Text(), nullable=False),
        sa.Column("sample_question", sa.Text(), nullable=True),
        sa.Column("expected_answer", sa.String(length=200), nullable=True),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="draft"),
        sa.Column("created_by", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("approved_by", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_custom_curriculum_courses_stage_id", "custom_curriculum_courses", ["stage_id"])
    op.create_index("ix_custom_curriculum_courses_subject", "custom_curriculum_courses", ["subject"])
    op.create_index("ix_custom_curriculum_courses_status", "custom_curriculum_courses", ["status"])


def downgrade() -> None:
    op.drop_index("ix_custom_curriculum_courses_status", table_name="custom_curriculum_courses")
    op.drop_index("ix_custom_curriculum_courses_subject", table_name="custom_curriculum_courses")
    op.drop_index("ix_custom_curriculum_courses_stage_id", table_name="custom_curriculum_courses")
    op.drop_table("custom_curriculum_courses")

    with op.batch_alter_table("learner_profiles") as batch_op:
        batch_op.drop_column("leaderboard_nickname")
        batch_op.drop_column("leaderboard_opt_in")
