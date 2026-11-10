-- Up Migration
--creating enums
create type txn_type as enum(
    'TRANSFER', 'DEPOSIT', 'WITHDRAWAL', 'REVERSAL'
);

create type txn_status as enum(
    'PENDING', 'COMPLETED', 'FAILED', 'REVERSED'
);

create type entry_type as enum(
    'CREDIT', 'DEBIT'
);

--transaction table bnate hai

create table transactions(
    id uuid primary key default gen_random_uuid(),
    idempotency_key text not null,
    initiated_by uuid not null references users(id),
    type txn_type not null,
    from_account_id uuid not null references accounts(id),
    to_account_id uuid not null references accounts(id),
    amount bigint not null check(amount>0),
    currency char(3) not null default 'INR',
    status txn_status not null default 'PENDING',
    failure_reason text,
    description text check(length(description)<=140),
    request_hash text not null,
    reversal_of uuid references transactions(id),
    created_at timestamptz not null default now(),
    completed_at timestamptz,
    constraint unique_idempotency_per_user
    unique(initiated_by, idempotency_key)
    ,
    constraint differenct_source_and_destination
    check(from_account_id != to_account_id)
);


--ledger table bnega ab
create table ledger_entries(
    id bigint generated always as identity primary key,
    transaction_id uuid not null references transactions(id) ,
    account_id uuid not null references accounts(id),
    entry_type entry_type not null,
    amount bigint not null check(amount>0),
    balance_after bigint not null,
    created_at timestamptz not null default now()
);

--transactions sent from an account
create index idx_transactions_from_account_created
on transactions(from_account_id, created_at DESC);

--. Transactions received by an account
CREATE INDEX idx_transactions_to_account_created
ON transactions(to_account_id, created_at DESC);


-- Ledger entries for an account, newest first
CREATE INDEX idx_ledger_entries_account_id
ON ledger_entries(account_id, id DESC);


--  Find ledger entries belonging to a transaction
CREATE INDEX idx_ledger_entries_transaction_id
ON ledger_entries(transaction_id);


-- Prevent a transaction from being reversed more than once
CREATE UNIQUE INDEX idx_transactions_unique_reversal
ON transactions(reversal_of)
WHERE reversal_of IS NOT NULL;



create function forbid_ledger_change()
returns trigger as $$
begin
raise exception 'Ledger entries cannot be updated, or deleted directly. They are created automatically when transactions are processed. (% blocked)',TG_OP;
end;
$$ language plpgsql;

create trigger ledger_entries_append_only
before update or delete on ledger_entries
for each row execute function forbid_ledger_change();

create function check_txn_balanced()
returns trigger as $$
declare
 diff bigint;
begin 
    select coalesce(sum(case when entry_type='CREDIT' then amount 
    when entry_type='DEBIT' then -amount end),0)
    into diff 
    from ledger_entries where transaction_id=NEW.transaction_id;

    if(diff!=0) then
        raise exception 'Transaction % is not balanced (off by %). Total credits and debits must be equal.',
            NEW.transaction_id, diff;
    end if;
    return null;
end;
$$ language plpgsql;

create constraint trigger ledger_must_balance
after insert on ledger_entries
deferrable initially deferred
for each row execute function check_txn_balanced();

create table refresh_tokens(
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references users(id) on delete cascade,
    token_hash text not null unique,
    family_id uuid not null,
    expires_at timestamptz not null,
    revoked_at timestamptz,
    created_at timestamptz not null default now()
);
create index idx_refresh_tokens_user_id
on refresh_tokens(user_id);

create table outbox_events(
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_type TEXT NOT NULL,
    payload JSONB NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    last_error TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    processed_at TIMESTAMPTZ
);

create index idx_outbox_events_unprocessed
on outbox_events(id)
where processed_at is null;

-- Down Migration

-- Down Migration

-- 1. Drop triggers first
DROP TRIGGER IF EXISTS ledger_must_balance ON ledger_entries;
DROP TRIGGER IF EXISTS ledger_entries_append_only ON ledger_entries;

-- 2. Drop trigger functions
DROP FUNCTION IF EXISTS check_txn_balanced();
DROP FUNCTION IF EXISTS forbid_ledger_change();

-- 3. Drop indexes
DROP INDEX IF EXISTS idx_outbox_events_unprocessed;
DROP INDEX IF EXISTS idx_refresh_tokens_user_id;
DROP INDEX IF EXISTS idx_transactions_unique_reversal;
DROP INDEX IF EXISTS idx_ledger_entries_transaction_id;
DROP INDEX IF EXISTS idx_ledger_entries_account_id;
DROP INDEX IF EXISTS idx_transactions_to_account_created;
DROP INDEX IF EXISTS idx_transactions_from_account_created;

-- 4. Drop tables (child/dependent tables first)
DROP TABLE IF EXISTS outbox_events;
DROP TABLE IF EXISTS refresh_tokens;
DROP TABLE IF EXISTS ledger_entries;
DROP TABLE IF EXISTS transactions;

-- 5. Drop enums
DROP TYPE IF EXISTS entry_type;
DROP TYPE IF EXISTS txn_status;
DROP TYPE IF EXISTS txn_type;