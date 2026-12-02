"""profiles table with RLS

Revision ID: 0002
Revises: 0001
Create Date: 2026-11-30
"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "profiles",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("display_name", sa.String(80)),
        sa.Column("skill_level", sa.String(20)),
        sa.Column("timezone", sa.String(64), nullable=False, server_default="UTC"),
        sa.Column("reminder_time", sa.Time()),
        sa.Column("quiet_hours_start", sa.Time()),
        sa.Column("quiet_hours_end", sa.Time()),
        sa.Column("hours_per_day", sa.Numeric(4, 2)),
        sa.Column("working_days", postgresql.ARRAY(sa.Integer())),
        sa.Column("notif_enabled", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("onboarding_completed", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.ForeignKeyConstraint(["id"], ["auth.users.id"], ondelete="CASCADE"),
        sa.CheckConstraint(
            "skill_level IS NULL OR skill_level IN ('beginner','intermediate','advanced')",
            name="ck_profiles_skill_level",
        ),
        sa.CheckConstraint(
            "hours_per_day IS NULL OR (hours_per_day >= 0.5 AND hours_per_day <= 16)",
            name="ck_profiles_hours",
        ),
    )
    # RLS is a backstop: the API connects as the table owner (bypasses RLS), while direct
    # PostgREST access with the anon/user key is restricted to the owner's own row.
    op.execute("ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY")
    op.execute(
        "CREATE POLICY profiles_owner ON public.profiles FOR ALL TO authenticated "
        "USING (id = auth.uid()) WITH CHECK (id = auth.uid())"
    )


def downgrade() -> None:
    op.execute("DROP POLICY IF EXISTS profiles_owner ON public.profiles")
    op.drop_table("profiles")
