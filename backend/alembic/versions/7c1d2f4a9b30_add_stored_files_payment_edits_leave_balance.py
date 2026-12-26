"""add stored files, editable payment submissions and employee leave balance

Revision ID: 7c1d2f4a9b30
Revises: 016af5eb348e
Create Date: 2026-12-27 10:00:00

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = '7c1d2f4a9b30'
down_revision: Union[str, Sequence[str], None] = '016af5eb348e'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'stored_files',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('purpose', sa.String(length=30), nullable=False),
        sa.Column('filename', sa.String(length=255), nullable=False),
        sa.Column('content_type', sa.String(length=80), nullable=False),
        sa.Column('size_bytes', sa.Integer(), nullable=False),
        sa.Column('data', sa.LargeBinary(), nullable=False),
        sa.Column('uploaded_by', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['uploaded_by'], ['users.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_stored_files_purpose'), 'stored_files', ['purpose'])
    op.create_index(op.f('ix_stored_files_uploaded_by'), 'stored_files', ['uploaded_by'])

    op.add_column('payment_submissions', sa.Column('proof_file_id', postgresql.UUID(as_uuid=True), nullable=True))
    op.add_column('payment_submissions', sa.Column('payment_date', sa.Date(), nullable=True))
    # Server defaults keep existing rows valid, and let the previous release keep
    # inserting while the new one is still being deployed.
    op.add_column(
        'payment_submissions',
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.execute('UPDATE payment_submissions SET updated_at = COALESCE(verified_at, created_at)')
    op.create_foreign_key(
        'fk_payment_submissions_proof_file_id', 'payment_submissions', 'stored_files',
        ['proof_file_id'], ['id'], ondelete='SET NULL',
    )

    op.add_column(
        'employees',
        sa.Column('leave_balance_days', sa.Numeric(5, 1), server_default='15.0', nullable=False),
    )


def downgrade() -> None:
    op.drop_column('employees', 'leave_balance_days')
    op.drop_constraint('fk_payment_submissions_proof_file_id', 'payment_submissions', type_='foreignkey')
    op.drop_column('payment_submissions', 'updated_at')
    op.drop_column('payment_submissions', 'payment_date')
    op.drop_column('payment_submissions', 'proof_file_id')
    op.drop_index(op.f('ix_stored_files_uploaded_by'), table_name='stored_files')
    op.drop_index(op.f('ix_stored_files_purpose'), table_name='stored_files')
    op.drop_table('stored_files')
