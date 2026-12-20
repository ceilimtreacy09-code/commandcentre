-- Who has paid, and for which plan. Written only by the whop-webhook function (service role).
create table public.memberships (
  email text primary key,
  plan text not null check (plan in ('command','wellness','combined')),
  status text not null default 'active' check (status in ('active','inactive')),
  whop_membership_id text,
  whop_plan_id text,
  note text,
  updated_at timestamptz not null default now()
);
alter table public.memberships enable row level security;
create policy "read own membership" on public.memberships for select to authenticated
  using (lower(email) = lower((select auth.jwt()) ->> 'email'));

-- Maps each Whop plan ID to a plan. Fill in once the Whop plans exist:
-- insert into public.whop_plans values ('plan_xxx','command','monthly');
create table public.whop_plans (
  whop_plan_id text primary key,
  plan text not null check (plan in ('command','wellness','combined')),
  period text check (period in ('monthly','yearly'))
);
alter table public.whop_plans enable row level security;

-- founder access
insert into public.memberships (email, plan, status, note) values ('ceilimtreacy09@gmail.com','combined','active','founder');
