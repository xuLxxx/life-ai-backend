create table public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default '新会话' check (char_length(title) between 1 and 80),
  message_count integer not null default 0 check (message_count >= 0),
  token_count integer not null default 0 check (token_count >= 0),
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) between 1 and 200000),
  token_count integer not null default 0 check (token_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;

create policy "Users can view their own AI conversations"
on public.ai_conversations for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can create their own AI conversations"
on public.ai_conversations for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy "Users can update their own AI conversations"
on public.ai_conversations for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users can delete their own AI conversations"
on public.ai_conversations for delete
to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can view their own AI messages"
on public.ai_messages for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can create their own AI messages"
on public.ai_messages for insert
to authenticated
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1
    from public.ai_conversations
    where id = conversation_id
      and ai_conversations.user_id = (select auth.uid())
  )
);

create index ai_conversations_user_updated_id_idx
on public.ai_conversations (user_id, updated_at desc, id desc);

create index ai_messages_conversation_created_id_idx
on public.ai_messages (conversation_id, created_at desc, id desc);

create index ai_messages_user_updated_id_idx
on public.ai_messages (user_id, updated_at desc, id desc);

create function public.touch_ai_conversation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.ai_conversations
  set
    message_count = message_count + 1,
    token_count = token_count + new.token_count,
    last_message_at = greatest(coalesce(last_message_at, new.created_at), new.created_at),
    updated_at = greatest(updated_at, new.updated_at)
  where id = new.conversation_id
    and user_id = new.user_id;
  return new;
end;
$$;

create trigger on_ai_message_created
after insert on public.ai_messages
for each row execute procedure public.touch_ai_conversation();
