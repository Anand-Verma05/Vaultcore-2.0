-- Up Migration

-- Permanent record of every account status change: who, what, when and why.
-- Written in the same transaction as the status update itself.
CREATE TABLE account_status_changes (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  account_id   UUID NOT NULL REFERENCES accounts(id),
  changed_by   UUID NOT NULL REFERENCES users(id),
  from_status  account_status NOT NULL,
  to_status    account_status NOT NULL,
  reason       TEXT NOT NULL CHECK (length(trim(reason)) >= 3),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- "History of this account, newest first"
CREATE INDEX idx_account_status_changes_account
  ON account_status_changes (account_id, created_at DESC);

-- Down Migration

DROP TABLE IF EXISTS account_status_changes;
