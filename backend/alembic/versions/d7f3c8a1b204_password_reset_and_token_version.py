"""Add user token_version and password_reset_codes table.

Revision ID: d7f3c8a1b204
Revises: c4e9a1f2b810
Create Date: 2026-12-28 16:45:00.000000
"""

from alembic import op
import sqlalchemy as sa


revision = "d7f3c8a1b204"
down_revision = "c4e9a1f2b810"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    user_cols = {col["name"] for col in inspector.get_columns("users")}
    if "token_version" not in user_cols:
        with op.batch_alter_table("users") as batch_op:
            batch_op.add_column(sa.Column("token_version", sa.Integer(), nullable=False, server_default="1"))

    tables = set(inspector.get_table_names())
    if "password_reset_codes" not in tables:
        op.create_table(
            "password_reset_codes",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("code_hash", sa.String(length=128), nullable=False),
            sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("attempts", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("used", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        )
        op.create_index("ix_password_reset_codes_user_id", "password_reset_codes", ["user_id"])


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "password_reset_codes" in set(inspector.get_table_names()):
        op.drop_index("ix_password_reset_codes_user_id", table_name="password_reset_codes")
        op.drop_table("password_reset_codes")
    user_cols = {col["name"] for col in inspector.get_columns("users")}
    if "token_version" in user_cols:
        with op.batch_alter_table("users") as batch_op:
            batch_op.drop_column("token_version")
