-- Migration: Add income_adjustments table for per-month bonus/extra income
CREATE TABLE IF NOT EXISTS income_adjustments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount DECIMAL(10, 2) NOT NULL CHECK (amount > 0),
  label VARCHAR(255) NOT NULL DEFAULT 'Bonus',
  month DATE NOT NULL, -- stored as first day of the month e.g. 2026-04-01
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_income_adjustments_user_month ON income_adjustments(user_id, month);
