-- ────────────────────────────────────────────────────────────────────────────
-- 002 Request rooms: structured briefs, offers, deposits and messages
-- Run this in: Supabase SQL Editor (safe to re-run)
--
-- Until this runs the app still accepts requests and shows their status, but
-- artists cannot send offers and neither side can message.
-- ────────────────────────────────────────────────────────────────────────────

alter table consultations add column if not exists brief           jsonb;
alter table consultations add column if not exists offer           jsonb;
alter table consultations add column if not exists client_decision text
  check (client_decision in ('accepted','declined'));
alter table consultations add column if not exists deposit_state   text
  check (deposit_state in ('due','sent','received'));

create table if not exists consultation_messages (
  id              uuid primary key default gen_random_uuid(),
  consultation_id uuid        not null references consultations (id) on delete cascade,
  author          text        not null check (author in ('artist','client')),
  body            text        not null check (char_length(body) between 1 and 2000),
  created_at      timestamptz not null default now()
);

create index if not exists consultation_messages_thread_idx
  on consultation_messages (consultation_id, created_at);

-- Only the server (service role, which bypasses RLS) reads or writes messages.
alter table consultation_messages enable row level security;
