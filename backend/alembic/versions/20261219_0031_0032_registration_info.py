"""Registration info: client IP and sign-up channel for admin notices.

Revision ID: 0032
Revises: 0031
"""
from alembic import op
import sqlalchemy as sa

revision = "0032"
down_revision = "0031"
branch_labels = None
depends_on = None


def upgrade() -> None:
    columns = {column["name"] for column in sa.inspect(op.get_bind()).get_columns("users")}
    if "registration_ip" not in columns:
        op.add_column("users", sa.Column("registration_ip", sa.String(45), nullable=True))
    if "registration_channel" not in columns:
        op.add_column("users", sa.Column("registration_channel", sa.String(16), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "registration_channel")
    op.drop_column("users", "registration_ip")
