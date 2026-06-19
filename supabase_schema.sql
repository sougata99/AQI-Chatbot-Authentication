-- Run this in Supabase SQL Editor after creating your free Supabase project.

create table if not exists public.chat_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'New Chat',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.chat_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'ai')),
  content text not null,
  html text,
  created_at timestamptz not null default now()
);

create index if not exists idx_chat_sessions_user_updated
on public.chat_sessions(user_id, updated_at desc);

create index if not exists idx_chat_messages_session_created
on public.chat_messages(session_id, created_at asc);

alter table public.chat_sessions enable row level security;
alter table public.chat_messages enable row level security;

create policy "Users can read own chat sessions"
on public.chat_sessions for select
to authenticated
using (auth.uid() = user_id);

create policy "Users can create own chat sessions"
on public.chat_sessions for insert
to authenticated
with check (auth.uid() = user_id);

create policy "Users can update own chat sessions"
on public.chat_sessions for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can delete own chat sessions"
on public.chat_sessions for delete
to authenticated
using (auth.uid() = user_id);

create policy "Users can read own chat messages"
on public.chat_messages for select
to authenticated
using (auth.uid() = user_id);

create policy "Users can create own chat messages"
on public.chat_messages for insert
to authenticated
with check (auth.uid() = user_id);

create policy "Users can delete own chat messages"
on public.chat_messages for delete
to authenticated
using (auth.uid() = user_id);
