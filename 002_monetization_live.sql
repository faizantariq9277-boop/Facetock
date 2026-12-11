-- Social Connect part 2: monetization (coins/tips/payouts) + live streaming.
-- Run AFTER 001_schema.sql, once, in the Supabase SQL Editor.

-- ===== LIVE =====
create table live_streams (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references profiles on delete cascade,
  title text not null check (char_length(title) between 1 and 100),
  status text not null default 'live' check (status in ('live','ended')),
  started_at timestamptz default now(),
  ended_at timestamptz,
  last_ping timestamptz default now()
);
create unique index one_live_per_host on live_streams (host_id) where status = 'live';

create table live_comments (
  id uuid primary key default gen_random_uuid(),
  live_id uuid not null references live_streams on delete cascade,
  user_id uuid not null references profiles on delete cascade,
  content text not null check (char_length(content) between 1 and 300),
  created_at timestamptz default now()
);
create index live_comments_idx on live_comments (live_id, created_at);

create table live_gifts (
  id uuid primary key default gen_random_uuid(),
  live_id uuid not null references live_streams on delete cascade,
  sender_id uuid not null references profiles on delete cascade,
  amount int not null check (amount > 0),
  created_at timestamptz default now()
);

-- ===== WALLET / MONETIZATION =====
create table wallets (
  user_id uuid primary key references profiles on delete cascade,
  coins int not null default 0 check (coins >= 0),      -- spendable balance
  earnings int not null default 0 check (earnings >= 0), -- creator earnings (withdrawable)
  updated_at timestamptz default now()
);
insert into wallets (user_id) select id from profiles on conflict do nothing;

create table transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  kind text not null check (kind in ('purchase','tip_sent','tip_received','withdrawal','refund')),
  coins int not null,
  other_user_id uuid references profiles on delete set null,
  post_id uuid references posts on delete set null,
  live_id uuid references live_streams on delete set null,
  created_at timestamptz default now()
);
create index tx_user_idx on transactions (user_id, created_at desc);

create table coin_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  coins int not null check (coins between 1 and 1000000),
  reference text not null check (char_length(reference) between 3 and 120),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz default now()
);

create table withdrawal_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  coins int not null check (coins > 0),
  method text not null check (method in ('jazzcash','easypaisa','bank')),
  account text not null check (char_length(account) between 5 and 100),
  status text not null default 'pending' check (status in ('pending','paid','rejected')),
  created_at timestamptz default now()
);

-- every new user gets a wallet
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, username, full_name)
  values (new.id,
          lower(coalesce(new.raw_user_meta_data->>'username', 'user' || substr(new.id::text,1,8))),
          new.raw_user_meta_data->>'full_name');
  insert into wallets (user_id) values (new.id);
  return new;
end; $$;

-- notification types: add tip + live
alter table notifications drop constraint if exists notifications_type_check;
alter table notifications add constraint notifications_type_check
  check (type in ('like','comment','follow','message','story_view','tip','live'));

create or replace function notify_live() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into notifications (user_id, actor_id, type)
  select follower_id, new.host_id, 'live' from follows where following_id = new.host_id;
  return new;
end; $$;
create trigger t_live after insert on live_streams for each row execute function notify_live();

-- ===== MONEY FUNCTIONS (the only way to change wallets) =====
-- Send a tip: platform fee 20% (10% if the creator is Premium).
create or replace function send_tip(p_to uuid, p_amount int, p_post uuid default null, p_live uuid default null)
returns int language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); bal int; prem boolean; fee int; net int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not is_active() then raise exception 'account_suspended'; end if;
  if p_to is null or p_to = me then raise exception 'invalid_recipient'; end if;
  if p_amount is null or p_amount < 1 or p_amount > 10000 then raise exception 'invalid_amount'; end if;
  if not exists (select 1 from profiles where id = p_to) then raise exception 'invalid_recipient'; end if;

  update wallets set coins = coins - p_amount, updated_at = now()
   where user_id = me and coins >= p_amount returning coins into bal;
  if not found then raise exception 'insufficient_coins'; end if;

  select (is_premium and (premium_until is null or premium_until > now())) into prem from profiles where id = p_to;
  fee := floor(p_amount * (case when prem then 10 else 20 end) / 100.0);
  net := p_amount - fee;

  insert into wallets (user_id, earnings) values (p_to, net)
  on conflict (user_id) do update set earnings = wallets.earnings + net, updated_at = now();

  insert into transactions (user_id, kind, coins, other_user_id, post_id, live_id) values
    (me,  'tip_sent',     -p_amount, p_to, p_post, p_live),
    (p_to,'tip_received',  net,      me,   p_post, p_live);
  insert into notifications (user_id, actor_id, type, post_id) values (p_to, me, 'tip', p_post);
  if p_live is not null then
    insert into live_gifts (live_id, sender_id, amount) values (p_live, me, p_amount);
  end if;
  return bal;
end; $$;

-- Ask for a payout of your earnings (minimum 500 coins; change here if you want).
create or replace function request_withdrawal(p_coins int, p_method text, p_account text)
returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); rid uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not is_active() then raise exception 'account_suspended'; end if;
  if p_coins is null or p_coins < 500 then raise exception 'below_minimum'; end if;
  update wallets set earnings = earnings - p_coins, updated_at = now()
   where user_id = me and earnings >= p_coins;
  if not found then raise exception 'insufficient_earnings'; end if;
  insert into withdrawal_requests (user_id, coins, method, account)
  values (me, p_coins, p_method, trim(p_account)) returning id into rid;
  insert into transactions (user_id, kind, coins) values (me, 'withdrawal', -p_coins);
  return rid;
end; $$;

-- Admin: approve/reject coin purchase requests.
create or replace function admin_decide_coin_request(p_id uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = public as $$
declare r coin_requests%rowtype;
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  select * into r from coin_requests where id = p_id and status = 'pending' for update;
  if not found then raise exception 'not_found'; end if;
  update coin_requests set status = case when p_approve then 'approved' else 'rejected' end where id = p_id;
  if p_approve then
    insert into wallets (user_id, coins) values (r.user_id, r.coins)
    on conflict (user_id) do update set coins = wallets.coins + r.coins, updated_at = now();
    insert into transactions (user_id, kind, coins) values (r.user_id, 'purchase', r.coins);
  end if;
end; $$;

-- Admin: mark payout as paid, or reject (earnings are returned to the creator).
create or replace function admin_decide_withdrawal(p_id uuid, p_paid boolean)
returns void language plpgsql security definer set search_path = public as $$
declare r withdrawal_requests%rowtype;
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  select * into r from withdrawal_requests where id = p_id and status = 'pending' for update;
  if not found then raise exception 'not_found'; end if;
  update withdrawal_requests set status = case when p_paid then 'paid' else 'rejected' end where id = p_id;
  if not p_paid then
    update wallets set earnings = earnings + r.coins, updated_at = now() where user_id = r.user_id;
    insert into transactions (user_id, kind, coins) values (r.user_id, 'refund', r.coins);
  end if;
end; $$;

revoke execute on function send_tip(uuid,int,uuid,uuid) from public, anon;
revoke execute on function request_withdrawal(int,text,text) from public, anon;
revoke execute on function admin_decide_coin_request(uuid,boolean) from public, anon;
revoke execute on function admin_decide_withdrawal(uuid,boolean) from public, anon;
grant execute on function send_tip(uuid,int,uuid,uuid) to authenticated;
grant execute on function request_withdrawal(int,text,text) to authenticated;
grant execute on function admin_decide_coin_request(uuid,boolean) to authenticated;
grant execute on function admin_decide_withdrawal(uuid,boolean) to authenticated;

-- ===== RLS =====
alter table live_streams enable row level security;
alter table live_comments enable row level security;
alter table live_gifts enable row level security;
alter table wallets enable row level security;
alter table transactions enable row level security;
alter table coin_requests enable row level security;
alter table withdrawal_requests enable row level security;

create policy live_read on live_streams for select using (true);
create policy live_insert on live_streams for insert with check (auth.uid() = host_id and is_active());
create policy live_update on live_streams for update using (auth.uid() = host_id or is_admin());
create policy live_delete on live_streams for delete using (is_admin());

create policy lc_read on live_comments for select using (true);
create policy lc_insert on live_comments for insert with check (
  auth.uid() = user_id and is_active()
  and exists (select 1 from live_streams s where s.id = live_id and s.status = 'live')
);
create policy lc_delete on live_comments for delete using (is_admin());

create policy lg_read on live_gifts for select using (true); -- inserts only via send_tip()

-- wallets / transactions: read-only for clients (no insert/update/delete policies)
create policy wallets_read on wallets for select using (auth.uid() = user_id or is_admin());
create policy tx_read on transactions for select using (auth.uid() = user_id or is_admin());

create policy cr_insert on coin_requests for insert with check (auth.uid() = user_id and status = 'pending' and is_active());
create policy cr_read on coin_requests for select using (auth.uid() = user_id or is_admin());
create policy wd_read on withdrawal_requests for select using (auth.uid() = user_id or is_admin());

alter publication supabase_realtime add table live_streams, live_comments, live_gifts;
