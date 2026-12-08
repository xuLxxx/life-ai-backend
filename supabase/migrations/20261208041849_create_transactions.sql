create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  amount numeric(14, 2) not null check (amount > 0),
  type text not null check (type in ('income', 'expense')),
  category text not null check (char_length(btrim(category)) between 1 and 80),
  note text check (char_length(note) <= 500),
  transaction_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.transactions enable row level security;

create policy "Users can view their own transactions"
on public.transactions for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can create their own transactions"
on public.transactions for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy "Users can update their own transactions"
on public.transactions for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users can delete their own transactions"
on public.transactions for delete
to authenticated
using ((select auth.uid()) = user_id);

create index transactions_user_date_created_idx
on public.transactions (user_id, transaction_date desc, created_at desc);

create index transactions_user_type_date_idx
on public.transactions (user_id, type, transaction_date desc);

create index transactions_user_category_date_idx
on public.transactions (user_id, category, transaction_date desc);
