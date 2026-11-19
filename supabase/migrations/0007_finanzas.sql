-- JOB RADAR 360 — 0007: movimientos bancarios importados desde Excel (dos cuentas).
create table if not exists bank_transactions (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  account smallint not null check (account in (1, 2)),
  occurred_on date not null,
  description text not null check (char_length(description) <= 300),
  amount numeric(12, 2) not null,
  balance numeric(12, 2),
  category text not null default 'otros',
  dedupe_key text not null,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index if not exists bank_tx_user_date_idx on bank_transactions (user_id, occurred_on desc);
alter table bank_transactions enable row level security;
create policy bank_tx_select on bank_transactions for select to authenticated using (user_id = auth.uid() and is_allowed());
create policy bank_tx_insert on bank_transactions for insert to authenticated with check (user_id = auth.uid() and is_allowed());
create policy bank_tx_delete on bank_transactions for delete to authenticated using (user_id = auth.uid() and is_allowed());
