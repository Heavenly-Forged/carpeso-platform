"""add email verification

Revision ID: a3e8b5c61d42
Revises: 7c1d2f4a9b30
Create Date: 2026-12-28 09:00:00

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = 'a3e8b5c61d42'
down_revision: Union[str, Sequence[str], None] = '7c1d2f4a9b30'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('users', sa.Column('email_verified_at', sa.DateTime(timezone=True), nullable=True))
    # Accounts that existed before this feature keep working without a code.
    op.execute('UPDATE users SET email_verified_at = created_at')

    op.create_table(
        'email_verification_codes',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('code_hash', sa.String(length=64), nullable=False),
        sa.Column('attempts', sa.Integer(), nullable=False),
        sa.Column('ip_address', sa.String(length=64), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    for column in ('user_id', 'ip_address', 'created_at'):
        op.create_index(op.f(f'ix_email_verification_codes_{column}'), 'email_verification_codes', [column])


def downgrade() -> None:
    op.drop_table('email_verification_codes')
    op.drop_column('users', 'email_verified_at')
