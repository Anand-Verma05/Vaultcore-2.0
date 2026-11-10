-- Up Migration
--creating enum types
create type user_role as enum(
    'CUSTOMER',
    'ADMIN',
    'SYSTEM'
);

CREATE type account_status as enum(
    'ACTIVE',
    'FROZEN',
    'CLOSED'
);

--creating a trigger funtion that will update the updated_at
create function set_updated_at()
returns trigger as $$
begin
    new.updated_at:=now();
    return new;
end;
$$ language plpgsql;

--user table bnate hai
    create table users(
        id UUID primary key default gen_random_uuid(),
        name text not null,
        email text not null unique check(email=lower(email)),
        password_hash text not null ,
        role user_role not null default 'CUSTOMER',
        failed_logins int not null default 0,
        locked_until timestamptz ,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        constraint users_name_not_empty
        check (length(trim(name))>0)
    );

    create trigger users_set_updated_at
    before update on users
    for each row
    execute function set_updated_at();

create sequence account_number_seq 
start 100000000001;

--accoutn table bnate hai
create table accounts (
    id uuid primary key default gen_random_uuid(),
    account_number text not null unique default 'VC'|| nextval('account_number_seq'),
    user_id uuid not null references  users(id) on delete restrict
    ,
    currency char(3) not null default 'INR',
    status account_status not null default 'ACTIVE',
    balance bigint not null default 0,
    allow_negative boolean not null default false,
    created_at timestamptz not null default now()
    ,
    updated_at timestamptz  not null default now(),
    constraint balance_not_negative
    check (allow_negative OR balance>=0)

);

create index idx_accounts_user_id
on accounts(user_id);   

CREATE TRIGGER accounts_set_updated_at
BEFORE UPDATE ON accounts
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

-- Down Migration

--accoutn pehle drop kyuki it is referncing users table
DROP TABLE IF EXISTS accounts;

-- Remove sequence

DROP SEQUENCE IF EXISTS account_number_seq;

-- Remove users

DROP TABLE IF EXISTS users;

-- Remove trigger function

DROP FUNCTION IF EXISTS set_updated_at();

-- Remove ENUM types

DROP TYPE IF EXISTS account_status;
DROP TYPE IF EXISTS user_role;