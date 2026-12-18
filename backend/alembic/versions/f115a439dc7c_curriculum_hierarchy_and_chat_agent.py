"""curriculum_hierarchy_and_chat_agent

Revision ID: f115a439dc7c
Revises: 96dce80917c3
Create Date: 2026-12-19 01:06:33.640212
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "f115a439dc7c"
down_revision: Union[str, None] = "96dce80917c3"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _cols(table_name: str) -> set[str]:
    insp = sa.inspect(op.get_bind())
    return {c["name"] for c in insp.get_columns(table_name)}


def _indexes(table_name: str) -> set[str]:
    insp = sa.inspect(op.get_bind())
    return {i["name"] for i in insp.get_indexes(table_name)}


def upgrade() -> None:
    cm_cols = _cols("chat_messages")
    if "helpful_feedback" not in cm_cols:
        with op.batch_alter_table("chat_messages", schema=None) as batch_op:
            batch_op.add_column(sa.Column("helpful_feedback", sa.Integer(), nullable=True))

    dc_cols = _cols("document_chunks")
    dc_idx = _indexes("document_chunks")
    with op.batch_alter_table("document_chunks", schema=None) as batch_op:
        if "subject" not in dc_cols:
            batch_op.add_column(sa.Column("subject", sa.String(length=120), nullable=False, server_default="General"))
        if "topic" not in dc_cols:
            batch_op.add_column(sa.Column("topic", sa.String(length=150), nullable=True))
        if "ix_document_chunks_subject" not in dc_idx:
            batch_op.create_index(batch_op.f("ix_document_chunks_subject"), ["subject"], unique=False)

    doc_cols = _cols("documents")
    doc_idx = _indexes("documents")
    with op.batch_alter_table("documents", schema=None) as batch_op:
        if "education_level_id" not in doc_cols:
            batch_op.add_column(sa.Column("education_level_id", sa.String(length=40), nullable=True))
        if "board_id" not in doc_cols:
            batch_op.add_column(sa.Column("board_id", sa.String(length=60), nullable=True))
        if "stream_id" not in doc_cols:
            batch_op.add_column(sa.Column("stream_id", sa.String(length=60), nullable=True))
        if "subject_id" not in doc_cols:
            batch_op.add_column(sa.Column("subject_id", sa.String(length=80), nullable=True))
        if "source_type" not in doc_cols:
            batch_op.add_column(
                sa.Column("source_type", sa.String(length=40), nullable=False, server_default="uploaded_student")
            )
        if "processing_status" not in doc_cols:
            batch_op.add_column(
                sa.Column("processing_status", sa.String(length=30), nullable=False, server_default="indexed")
            )
        if "ix_documents_education_level_id" not in doc_idx:
            batch_op.create_index(batch_op.f("ix_documents_education_level_id"), ["education_level_id"], unique=False)
        if "ix_documents_subject_id" not in doc_idx:
            batch_op.create_index(batch_op.f("ix_documents_subject_id"), ["subject_id"], unique=False)

    lp_cols = _cols("learner_profiles")
    with op.batch_alter_table("learner_profiles", schema=None) as batch_op:
        if "preferred_name" not in lp_cols:
            batch_op.add_column(sa.Column("preferred_name", sa.String(length=120), nullable=True))
        if "additional_languages_json" not in lp_cols:
            batch_op.add_column(
                sa.Column("additional_languages_json", sa.Text(), nullable=False, server_default='["en"]')
            )
        if "education_level_id" not in lp_cols:
            batch_op.add_column(
                sa.Column("education_level_id", sa.String(length=40), nullable=False, server_default="school_6_10")
            )
        if "board_id" not in lp_cols:
            batch_op.add_column(sa.Column("board_id", sa.String(length=60), nullable=True))
        if "class_or_year" not in lp_cols:
            batch_op.add_column(sa.Column("class_or_year", sa.String(length=40), nullable=True))
        if "stream_id" not in lp_cols:
            batch_op.add_column(sa.Column("stream_id", sa.String(length=60), nullable=True))
        if "selected_subjects_json" not in lp_cols:
            batch_op.add_column(sa.Column("selected_subjects_json", sa.Text(), nullable=False, server_default="[]"))
        batch_op.alter_column(
            "education_level",
            existing_type=sa.VARCHAR(length=50),
            type_=sa.String(length=80),
            existing_nullable=False,
        )
        batch_op.alter_column(
            "subject_goal",
            existing_type=sa.VARCHAR(length=120),
            type_=sa.String(length=200),
            existing_nullable=False,
        )

    ls_cols = _cols("learning_sessions")
    with op.batch_alter_table("learning_sessions", schema=None) as batch_op:
        if "title" not in ls_cols:
            batch_op.add_column(sa.Column("title", sa.String(length=180), nullable=False, server_default="Study Session"))
        if "subject" not in ls_cols:
            batch_op.add_column(sa.Column("subject", sa.String(length=120), nullable=True))
        if "topic" not in ls_cols:
            batch_op.add_column(sa.Column("topic", sa.String(length=150), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("learning_sessions", schema=None) as batch_op:
        batch_op.drop_column("topic")
        batch_op.drop_column("subject")
        batch_op.drop_column("title")

    with op.batch_alter_table("learner_profiles", schema=None) as batch_op:
        batch_op.alter_column(
            "subject_goal",
            existing_type=sa.String(length=200),
            type_=sa.VARCHAR(length=120),
            existing_nullable=False,
        )
        batch_op.alter_column(
            "education_level",
            existing_type=sa.String(length=80),
            type_=sa.VARCHAR(length=50),
            existing_nullable=False,
        )
        batch_op.drop_column("selected_subjects_json")
        batch_op.drop_column("stream_id")
        batch_op.drop_column("class_or_year")
        batch_op.drop_column("board_id")
        batch_op.drop_column("education_level_id")
        batch_op.drop_column("additional_languages_json")
        batch_op.drop_column("preferred_name")

    with op.batch_alter_table("documents", schema=None) as batch_op:
        batch_op.drop_index(batch_op.f("ix_documents_subject_id"))
        batch_op.drop_index(batch_op.f("ix_documents_education_level_id"))
        batch_op.drop_column("processing_status")
        batch_op.drop_column("source_type")
        batch_op.drop_column("subject_id")
        batch_op.drop_column("stream_id")
        batch_op.drop_column("board_id")
        batch_op.drop_column("education_level_id")

    with op.batch_alter_table("document_chunks", schema=None) as batch_op:
        batch_op.drop_index(batch_op.f("ix_document_chunks_subject"))
        batch_op.drop_column("topic")
        batch_op.drop_column("subject")

    with op.batch_alter_table("chat_messages", schema=None) as batch_op:
        batch_op.drop_column("helpful_feedback")
