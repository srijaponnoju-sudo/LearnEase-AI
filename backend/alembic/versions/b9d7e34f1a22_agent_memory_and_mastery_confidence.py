"""agent_memory_and_mastery_confidence

Revision ID: b9d7e34f1a22
Revises: a8c4e21b9d03
Create Date: 2026-12-22 23:45:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b9d7e34f1a22"
down_revision: Union[str, None] = "a8c4e21b9d03"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _cols(table_name: str) -> set[str]:
    insp = sa.inspect(op.get_bind())
    return {c["name"] for c in insp.get_columns(table_name)}


def _tables() -> set[str]:
    insp = sa.inspect(op.get_bind())
    return set(insp.get_table_names())


def upgrade() -> None:
    cm_cols = _cols("chat_messages")
    if "metadata_json" not in cm_cols:
        with op.batch_alter_table("chat_messages", schema=None) as batch_op:
            batch_op.add_column(sa.Column("metadata_json", sa.Text(), nullable=True))

    tm_cols = _cols("topic_mastery")
    with op.batch_alter_table("topic_mastery", schema=None) as batch_op:
        if "mastery_confidence" not in tm_cols:
            batch_op.add_column(
                sa.Column("mastery_confidence", sa.Float(), nullable=False, server_default="0.0")
            )
        if "knowledge_level" not in tm_cols:
            batch_op.add_column(
                sa.Column("knowledge_level", sa.String(length=30), nullable=False, server_default="beginner")
            )
        if "evidence_summary" not in tm_cols:
            batch_op.add_column(sa.Column("evidence_summary", sa.Text(), nullable=True))
        if "last_assessed_at" not in tm_cols:
            batch_op.add_column(sa.Column("last_assessed_at", sa.DateTime(timezone=True), nullable=True))

    existing_tables = _tables()
    if "learner_memory_items" not in existing_tables:
        op.create_table(
            "learner_memory_items",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("user_id", sa.Integer(), nullable=False),
            sa.Column("memory_type", sa.String(length=40), nullable=False),
            sa.Column("subject", sa.String(length=120), nullable=True),
            sa.Column("topic", sa.String(length=150), nullable=True),
            sa.Column("memory_key", sa.String(length=180), nullable=False),
            sa.Column("memory_value", sa.Text(), nullable=False),
            sa.Column("confidence", sa.Float(), nullable=False, server_default="0.5"),
            sa.Column("source_ref", sa.String(length=120), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("user_id", "memory_key", name="uq_memory_user_key"),
        )
        with op.batch_alter_table("learner_memory_items", schema=None) as batch_op:
            batch_op.create_index(batch_op.f("ix_learner_memory_items_id"), ["id"], unique=False)
            batch_op.create_index(batch_op.f("ix_learner_memory_items_user_id"), ["user_id"], unique=False)
            batch_op.create_index(batch_op.f("ix_learner_memory_items_memory_type"), ["memory_type"], unique=False)
            batch_op.create_index(batch_op.f("ix_learner_memory_items_topic"), ["topic"], unique=False)

    if "agent_action_logs" not in existing_tables:
        op.create_table(
            "agent_action_logs",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("user_id", sa.Integer(), nullable=False),
            sa.Column("session_id", sa.Integer(), nullable=True),
            sa.Column("intent", sa.String(length=50), nullable=False),
            sa.Column("subject", sa.String(length=120), nullable=True),
            sa.Column("topic", sa.String(length=150), nullable=True),
            sa.Column("selected_tools_json", sa.Text(), nullable=False, server_default="[]"),
            sa.Column(
                "provider_mode",
                sa.String(length=40),
                nullable=False,
                server_default="deterministic_development",
            ),
            sa.Column(
                "ai_mode",
                sa.String(length=30),
                nullable=False,
                server_default="deterministic_fallback",
            ),
            sa.Column("latency_ms", sa.Float(), nullable=False, server_default="0.0"),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.ForeignKeyConstraint(["session_id"], ["learning_sessions.id"], ondelete="SET NULL"),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
        )
        with op.batch_alter_table("agent_action_logs", schema=None) as batch_op:
            batch_op.create_index(batch_op.f("ix_agent_action_logs_id"), ["id"], unique=False)
            batch_op.create_index(batch_op.f("ix_agent_action_logs_user_id"), ["user_id"], unique=False)
            batch_op.create_index(batch_op.f("ix_agent_action_logs_intent"), ["intent"], unique=False)


def downgrade() -> None:
    existing_tables = _tables()
    if "agent_action_logs" in existing_tables:
        op.drop_table("agent_action_logs")
    if "learner_memory_items" in existing_tables:
        op.drop_table("learner_memory_items")

    tm_cols = _cols("topic_mastery")
    with op.batch_alter_table("topic_mastery", schema=None) as batch_op:
        for col_name in ("last_assessed_at", "evidence_summary", "knowledge_level", "mastery_confidence"):
            if col_name in tm_cols:
                batch_op.drop_column(col_name)

    cm_cols = _cols("chat_messages")
    if "metadata_json" in cm_cols:
        with op.batch_alter_table("chat_messages", schema=None) as batch_op:
            batch_op.drop_column("metadata_json")
