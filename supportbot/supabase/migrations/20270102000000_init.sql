-- SupportBot : schéma initial.
--
-- Règles de sécurité :
--   * toutes les tables ont RLS activé et des droits explicites ;
--   * un client connecté ne lit que ses lignes (owner_id = auth.uid()) ;
--   * quotas, abonnements, messages et index documentaire ne sont écrits que par
--     le serveur (service_role) : un client ne peut pas modifier sa formule.

create extension if not exists unaccent with schema extensions;
create extension if not exists pgcrypto with schema extensions;

revoke all on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- ---------------------------------------------------------------- Formules
create table public.plans (
  id text primary key,
  rank int not null,
  price_cents int not null,
  max_chatbots int not null,
  max_messages int not null,
  has_history boolean not null,
  has_advanced_stats boolean not null
);
insert into public.plans values
  ('free',     0,    0,  1,    50, false, false),
  ('pro',      1, 1999,  3,  2000, true,  true),
  ('business', 2, 4999, 10, 10000, true,  true);

-- ---------------------------------------------------------------- Comptes
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text not null,
  full_name text not null default '' check (char_length(full_name) <= 120),
  company_name text not null default '' check (char_length(company_name) <= 120),
  retention_days int not null default 365 check (retention_days between 30 and 1095),
  terms_accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.admins (
  user_id uuid primary key references auth.users on delete cascade
);

create table public.subscriptions (
  user_id uuid primary key references public.profiles on delete cascade,
  stripe_customer_id text unique not null,
  stripe_subscription_id text unique,
  plan text not null default 'free' references public.plans,
  status text not null default 'none',
  unit_amount int not null default 0,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  synced_at timestamptz not null default 'epoch'
);

create table public.usage_counters (
  owner_id uuid not null references public.profiles on delete cascade,
  period date not null,
  messages int not null default 0 check (messages >= 0),
  primary key (owner_id, period)
);

-- ---------------------------------------------------------------- Chatbots
create table public.chatbots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles on delete cascade,
  public_key text not null unique default 'sb_' || encode(extensions.gen_random_bytes(12), 'hex'),
  name text not null check (char_length(name) between 1 and 80),
  assistant_name text not null default 'Assistant' check (char_length(assistant_name) between 1 and 60),
  personality text not null default 'professionnel' check (personality in ('professionnel', 'chaleureux', 'concis', 'enthousiaste')),
  instructions text not null default '' check (char_length(instructions) <= 8000),
  company_info text not null default '' check (char_length(company_info) <= 8000),
  welcome_message text not null default 'Bonjour ! Comment puis-je vous aider ?' check (char_length(welcome_message) between 1 and 400),
  suggested_questions text[] not null default '{}' check (cardinality(suggested_questions) <= 4),
  color text not null default '#5b34f0' check (color ~ '^#[0-9a-f]{6}$'),
  logo_path text,
  position text not null default 'right' check (position in ('right', 'left')),
  hide_branding boolean not null default false,
  contact_email text not null default '' check (char_length(contact_email) <= 200),
  privacy_url text not null default '' check (privacy_url = '' or privacy_url ~ '^https?://'),
  allowed_domains text[] not null default '{}' check (cardinality(allowed_domains) <= 20),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.chatbots (owner_id, created_at);

create table public.auto_replies (
  id uuid primary key default gen_random_uuid(),
  chatbot_id uuid not null references public.chatbots on delete cascade,
  owner_id uuid not null default auth.uid() references public.profiles on delete cascade,
  keywords text[] not null check (cardinality(keywords) between 1 and 10),
  response text not null check (char_length(response) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index on public.auto_replies (chatbot_id, created_at);
create index on public.auto_replies (owner_id);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  chatbot_id uuid not null references public.chatbots on delete cascade,
  owner_id uuid not null references public.profiles on delete cascade,
  kind text not null check (kind in ('pdf', 'text')),
  title text not null check (char_length(title) between 1 and 200),
  status text not null default 'pending' check (status in ('pending', 'ready', 'error')),
  error text,
  storage_path text,
  char_count int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.documents (chatbot_id, created_at);
create index on public.documents (owner_id);

create function public.fr_tsv(p_text text) returns tsvector
language sql immutable parallel safe set search_path = '' as $$
  select to_tsvector('pg_catalog.french', extensions.unaccent('extensions.unaccent', p_text))
$$;

create table public.document_chunks (
  id bigint generated always as identity primary key,
  document_id uuid not null references public.documents on delete cascade,
  chatbot_id uuid not null references public.chatbots on delete cascade,
  owner_id uuid not null references public.profiles on delete cascade,
  position int not null,
  content text not null,
  tsv tsvector generated always as (public.fr_tsv(content)) stored
);
create index on public.document_chunks (document_id, position);
create index on public.document_chunks (chatbot_id);
create index on public.document_chunks (owner_id);
create index on public.document_chunks using gin (tsv);

-- ---------------------------------------------------------------- Conversations
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  chatbot_id uuid not null references public.chatbots on delete cascade,
  owner_id uuid not null references public.profiles on delete cascade,
  token_hash text not null,
  status text not null default 'open' check (status in ('open', 'needs_human', 'resolved')),
  handoff_at timestamptz,
  handoff_reason text check (handoff_reason in ('unknown_answer', 'visitor_request', 'complaint', 'contact_form')),
  visitor_name text check (char_length(visitor_name) <= 120),
  visitor_email text check (char_length(visitor_email) <= 200),
  page_url text check (char_length(page_url) <= 500),
  consent_at timestamptz not null,
  is_test boolean not null default false,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);
create index on public.conversations (owner_id, last_message_at desc);
create index on public.conversations (chatbot_id, last_message_at desc);

create table public.messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.conversations on delete cascade,
  chatbot_id uuid not null references public.chatbots on delete cascade,
  owner_id uuid not null references public.profiles on delete cascade,
  role text not null check (role in ('visitor', 'assistant')),
  source text not null check (source in ('visitor', 'ai', 'auto_reply', 'form')),
  content text not null,
  unanswered boolean not null default false,
  input_tokens int,
  output_tokens int,
  created_at timestamptz not null default now()
);
create index on public.messages (conversation_id, id);
create index on public.messages (owner_id, created_at desc);
create index on public.messages (chatbot_id);

-- ---------------------------------------------------------------- Exploitation
create table public.error_logs (
  id bigint generated always as identity primary key,
  source text not null,
  message text not null,
  owner_id uuid references public.profiles on delete set null,
  created_at timestamptz not null default now()
);
create index on public.error_logs (created_at desc);
create index on public.error_logs (owner_id);

create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits int not null default 1,
  primary key (key, window_start)
);

-- ---------------------------------------------------------------- Fonctions
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name, company_name, terms_accepted_at)
  values (
    new.id, new.email,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120),
    left(coalesce(new.raw_user_meta_data ->> 'company_name', ''), 120),
    case when new.raw_user_meta_data ->> 'terms_accepted' = 'true' then now() end
  );
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.handle_user_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end $$;
create trigger on_auth_user_email after update of email on auth.users
  for each row when (old.email is distinct from new.email) execute function public.handle_user_email();

-- Formule effective. past_due garde l'accès pendant les relances de Stripe ;
-- Stripe passe ensuite l'abonnement à canceled ou unpaid.
create function public.plan_of(p_owner uuid) returns public.plans
language sql stable security definer set search_path = '' as $$
  select p from public.plans p
  where p.id = coalesce(
    (select s.plan from public.subscriptions s
      where s.user_id = p_owner and s.status in ('active', 'trialing', 'past_due')),
    'free')
$$;

create function public.my_plan() returns public.plans
language sql stable security definer set search_path = '' as $$
  select public.plan_of((select auth.uid()))
$$;

create function public.my_plan_has_history() returns boolean
language sql stable security definer set search_path = '' as $$
  select (public.plan_of((select auth.uid()))).has_history
$$;

create function public.enforce_chatbot_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_max int;
begin
  perform pg_advisory_xact_lock(hashtextextended(new.owner_id::text, 0));
  v_max := (public.plan_of(new.owner_id)).max_chatbots;
  if (select count(*) from public.chatbots where owner_id = new.owner_id) >= v_max then
    raise exception 'chatbot_limit_reached' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger chatbots_limit before insert on public.chatbots
  for each row execute function public.enforce_chatbot_limit();

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger chatbots_touch before update on public.chatbots
  for each row execute function public.touch_updated_at();

-- Après un passage à une formule inférieure, seuls les N plus anciens chatbots répondent.
create function public.chatbot_in_plan(p_chatbot uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select count(*) from public.chatbots o
           where o.owner_id = c.owner_id and (o.created_at, o.id) < (c.created_at, c.id))
         < (public.plan_of(c.owner_id)).max_chatbots
  from public.chatbots c where c.id = p_chatbot
$$;

create function public.current_period() returns date
language sql stable set search_path = '' as $$
  select date_trunc('month', now() at time zone 'Europe/Paris')::date
$$;

-- Réserve un message, de façon atomique : deux requêtes simultanées ne peuvent pas
-- franchir la limite ensemble. Renvoie la période débitée, ou null si le quota est épuisé.
create function public.consume_message(p_owner uuid) returns date
language plpgsql security definer set search_path = '' as $$
declare
  v_max int := (public.plan_of(p_owner)).max_messages;
  v_period date := public.current_period();
begin
  insert into public.usage_counters (owner_id, period) values (p_owner, v_period)
    on conflict do nothing;
  update public.usage_counters set messages = messages + 1
    where owner_id = p_owner and period = v_period and messages < v_max;
  return case when found then v_period end;
end $$;

-- Rend le message si l'IA n'a pas pu répondre.
create function public.refund_message(p_owner uuid, p_period date) returns void
language sql security definer set search_path = '' as $$
  update public.usage_counters set messages = greatest(messages - 1, 0)
   where owner_id = p_owner and period = p_period
$$;

create function public.hit_rate_limit(p_key text, p_max int, p_window_seconds int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_hits int;
begin
  insert into public.rate_limits as r (key, window_start)
  values (p_key, to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds))
  on conflict (key, window_start) do update set hits = r.hits + 1
  returning hits into v_hits;
  return v_hits <= p_max;
end $$;

-- Recherche plein texte : tout passage contenant au moins un mot de la question, les
-- plus pertinents d'abord.
create function public.search_chunks(p_chatbot uuid, p_query text, p_limit int default 12)
returns table (title text, content text)
language sql stable security definer set search_path = '' as $$
  with q as (
    select string_agg(quote_literal(lexeme), ' | ')::tsquery as tsq
    from unnest(public.fr_tsv(p_query))
  )
  select d.title, c.content
  from q, public.document_chunks c join public.documents d on d.id = c.document_id
  where c.chatbot_id = p_chatbot and c.tsv @@ q.tsq
  order by ts_rank_cd(c.tsv, q.tsq, 1) desc, c.id
  limit p_limit
$$;

-- N'écrase jamais un état plus récent quand deux webhooks Stripe arrivent ensemble.
create function public.sync_subscription(
  p_customer text, p_subscription text, p_plan text, p_status text, p_unit_amount int,
  p_period_end timestamptz, p_cancel_at_period_end boolean, p_synced_at timestamptz
) returns void
language sql security definer set search_path = '' as $$
  update public.subscriptions set
    stripe_subscription_id = p_subscription, plan = p_plan, status = p_status,
    unit_amount = p_unit_amount, current_period_end = p_period_end,
    cancel_at_period_end = p_cancel_at_period_end, synced_at = p_synced_at
  where stripe_customer_id = p_customer and synced_at <= p_synced_at
$$;

-- Statistiques du client connecté (les conversations de test sont exclues). Renvoie la
-- période demandée, la période précédente de même durée et le détail par jour.
create function public.dashboard_stats(p_days int default 7, p_chatbot uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_owner uuid := auth.uid();
  v_today date := (now() at time zone 'Europe/Paris')::date;
  v_result jsonb;
begin
  if v_owner is null then raise exception 'not_authenticated'; end if;
  if p_days not in (7, 30, 90, 365) then raise exception 'invalid_range'; end if;
  if (p_days > 7 or p_chatbot is not null) and not (public.plan_of(v_owner)).has_advanced_stats then
    raise exception 'plan_required';
  end if;

  with conv as (
    select c.id, (c.created_at at time zone 'Europe/Paris')::date as day, c.status, c.handoff_at is not null as handed,
           exists (select 1 from public.messages m where m.conversation_id = c.id and m.role = 'assistant') as answered
    from public.conversations c
    where c.owner_id = v_owner and not c.is_test and (p_chatbot is null or c.chatbot_id = p_chatbot)
  ), msg as (
    select (m.created_at at time zone 'Europe/Paris')::date as day, m.role
    from public.messages m join conv on conv.id = m.conversation_id
  ), days as (
    select d::date as day from generate_series(v_today - (2 * p_days - 1), v_today, interval '1 day') d
  ), per_day as (
    select days.day,
      coalesce(c.conversations, 0) as conversations, coalesce(c.answered, 0) as answered,
      coalesce(c.resolved, 0) as resolved, coalesce(c.handed, 0) as handed,
      coalesce(m.received, 0) as received, coalesce(m.replies, 0) as replies
    from days
    left join (select day, count(*) conversations, count(*) filter (where answered) answered,
                 count(*) filter (where answered and not handed) resolved, count(*) filter (where handed) handed
               from conv group by day) c using (day)
    left join (select day, count(*) filter (where role = 'visitor') received,
                 count(*) filter (where role = 'assistant') replies
               from msg group by day) m using (day)
  ), sums as (
    select day > v_today - p_days as is_current, jsonb_build_object(
      'conversations', sum(conversations), 'answered', sum(answered), 'resolved', sum(resolved),
      'handed', sum(handed), 'received', sum(received), 'replies', sum(replies)) as v
    from per_day group by 1
  )
  select jsonb_build_object(
    'current', (select v from sums where is_current),
    'previous', (select v from sums where not is_current),
    'total_conversations', (select count(*) from conv),
    'needs_human', (select count(*) from conv where status = 'needs_human'),
    'daily', (select jsonb_agg(to_jsonb(per_day) order by day) from per_day where day > v_today - p_days)
  ) into v_result;
  return v_result;
end $$;

-- Questions restées sans réponse : ce qu'il manque dans la base de connaissances.
create function public.unanswered_questions(p_days int default 30)
returns table (conversation_id uuid, chatbot_id uuid, question text, asked_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.plan_of(auth.uid())).has_advanced_stats then raise exception 'plan_required'; end if;
  return query
    select a.conversation_id, a.chatbot_id, v.content, v.created_at
    from public.messages a
    join public.conversations c on c.id = a.conversation_id and not c.is_test
    cross join lateral (
      select m.content, m.created_at from public.messages m
      where m.conversation_id = a.conversation_id and m.id < a.id and m.role = 'visitor'
      order by m.id desc limit 1) v
    where a.owner_id = auth.uid() and a.unanswered
      and a.created_at >= now() - make_interval(days => least(p_days, 90))
    order by a.id desc limit 50;
end $$;

-- security invoker : les règles RLS de l'appelant s'appliquent.
create function public.search_conversations(
  p_query text default '', p_status text default null, p_chatbot uuid default null,
  p_from date default null, p_to date default null, p_limit int default 25, p_offset int default 0
) returns table (
  id uuid, chatbot_id uuid, chatbot_name text, status text, handoff_reason text,
  visitor_name text, visitor_email text, is_test boolean, created_at timestamptz,
  last_message_at timestamptz, preview text, message_count bigint, total bigint
)
language sql stable security invoker set search_path = '' as $$
  with pat as (
    select '%' || replace(replace(replace(p_query, '\', '\\'), '%', '\%'), '_', '\_') || '%' as p
  )
  select c.id, c.chatbot_id, b.name, c.status, c.handoff_reason, c.visitor_name, c.visitor_email,
         c.is_test, c.created_at, c.last_message_at,
         (select left(m.content, 160) from public.messages m
           where m.conversation_id = c.id and m.role = 'visitor' order by m.id limit 1),
         (select count(*) from public.messages m where m.conversation_id = c.id),
         count(*) over ()
  from pat, public.conversations c join public.chatbots b on b.id = c.chatbot_id
  where c.owner_id = (select auth.uid())
    and (p_status is null or c.status = p_status)
    and (p_chatbot is null or c.chatbot_id = p_chatbot)
    and (p_from is null or c.last_message_at >= p_from::timestamp at time zone 'Europe/Paris')
    and (p_to is null or c.last_message_at < (p_to + 1)::timestamp at time zone 'Europe/Paris')
    and (p_query = '' or c.visitor_name ilike pat.p or c.visitor_email ilike pat.p
         or exists (select 1 from public.messages m where m.conversation_id = c.id and m.content ilike pat.p))
  order by c.last_message_at desc, c.id
  limit least(p_limit, 100) offset greatest(p_offset, 0)
$$;

create function public.admin_stats() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'users_30d', (select count(*) from public.profiles where created_at >= now() - interval '30 days'),
    'chatbots', (select count(*) from public.chatbots),
    'conversations', (select count(*) from public.conversations where not is_test),
    'messages', (select count(*) from public.messages m join public.conversations c on c.id = m.conversation_id where not c.is_test),
    'needs_human', (select count(*) from public.conversations where status = 'needs_human' and not is_test),
    'errors_24h', (select count(*) from public.error_logs where created_at >= now() - interval '24 hours'),
    'mrr_cents', (select coalesce(sum(unit_amount), 0) from public.subscriptions where status in ('active', 'past_due')),
    'subscriptions', (select coalesce(jsonb_object_agg(plan, n), '{}') from (
        select plan, count(*) n from public.subscriptions where status in ('active', 'trialing', 'past_due') group by plan) s),
    'tokens_30d', (select jsonb_build_object('input', coalesce(sum(input_tokens), 0), 'output', coalesce(sum(output_tokens), 0))
        from public.messages where created_at >= now() - interval '30 days'),
    'daily_signups', (select jsonb_agg(jsonb_build_object('day', d::date, 'count',
        (select count(*) from public.profiles where (created_at at time zone 'Europe/Paris')::date = d::date)) order by d)
        from generate_series((now() at time zone 'Europe/Paris')::date - 29, (now() at time zone 'Europe/Paris')::date, interval '1 day') d)
  )
$$;

create function public.admin_users(p_query text default '', p_limit int default 50, p_offset int default 0)
returns table (id uuid, email text, full_name text, company_name text, created_at timestamptz,
  plan text, status text, chatbots bigint, messages_used int, total bigint)
language sql stable security definer set search_path = '' as $$
  select p.id, p.email, p.full_name, p.company_name, p.created_at,
    (public.plan_of(p.id)).id, coalesce(s.status, 'none'),
    (select count(*) from public.chatbots c where c.owner_id = p.id),
    coalesce((select u.messages from public.usage_counters u where u.owner_id = p.id and u.period = public.current_period()), 0),
    count(*) over ()
  from public.profiles p left join public.subscriptions s on s.user_id = p.id
  where p_query = '' or position(lower(p_query) in lower(p.email || ' ' || p.full_name || ' ' || p.company_name)) > 0
  order by p.created_at desc limit least(p_limit, 100) offset greatest(p_offset, 0)
$$;

-- Tâche quotidienne : durée de conservation (RGPD) et ménage technique.
create function public.purge_expired_data() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_conv int; v_err int;
begin
  delete from public.conversations c using public.profiles p
   where p.id = c.owner_id and c.last_message_at < now() - make_interval(days => p.retention_days);
  get diagnostics v_conv = row_count;
  delete from public.error_logs where created_at < now() - interval '90 days';
  get diagnostics v_err = row_count;
  delete from public.rate_limits where window_start < now() - interval '2 days';
  return jsonb_build_object('conversations', v_conv, 'error_logs', v_err);
end $$;

-- ---------------------------------------------------------------- Droits et RLS
alter table public.plans enable row level security;
alter table public.profiles enable row level security;
alter table public.admins enable row level security;
alter table public.subscriptions enable row level security;
alter table public.usage_counters enable row level security;
alter table public.chatbots enable row level security;
alter table public.auto_replies enable row level security;
alter table public.documents enable row level security;
alter table public.document_chunks enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.error_logs enable row level security;
alter table public.rate_limits enable row level security;

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant usage on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

grant select on public.plans to anon, authenticated;
create policy "lecture publique" on public.plans for select to anon, authenticated using (true);

grant select, update (full_name, company_name, retention_days) on public.profiles to authenticated;
create policy "lire son profil" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "modifier son profil" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

grant select on public.subscriptions to authenticated;
create policy "lire son abonnement" on public.subscriptions for select to authenticated using (user_id = (select auth.uid()));

grant select on public.usage_counters to authenticated;
create policy "lire son usage" on public.usage_counters for select to authenticated using (owner_id = (select auth.uid()));

-- logo_path, public_key, owner_id et created_at ne sont pas modifiables par le client :
-- created_at décide quels chatbots restent actifs après un changement de formule.
grant select, delete on public.chatbots to authenticated;
grant insert (name, assistant_name, personality, instructions, company_info, welcome_message,
  suggested_questions, color, position, hide_branding, contact_email, privacy_url, allowed_domains, is_active)
  on public.chatbots to authenticated;
grant update (name, assistant_name, personality, instructions, company_info, welcome_message,
  suggested_questions, color, position, hide_branding, contact_email, privacy_url, allowed_domains, is_active)
  on public.chatbots to authenticated;
create policy "lire ses chatbots" on public.chatbots for select to authenticated using (owner_id = (select auth.uid()));
create policy "créer ses chatbots" on public.chatbots for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "modifier ses chatbots" on public.chatbots for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "supprimer ses chatbots" on public.chatbots for delete to authenticated using (owner_id = (select auth.uid()));

grant select, delete, insert (chatbot_id, keywords, response) on public.auto_replies to authenticated;
create policy "lire ses réponses" on public.auto_replies for select to authenticated using (owner_id = (select auth.uid()));
create policy "créer ses réponses" on public.auto_replies for insert to authenticated with check (
  owner_id = (select auth.uid())
  and exists (select 1 from public.chatbots c where c.id = chatbot_id and c.owner_id = (select auth.uid())));
create policy "supprimer ses réponses" on public.auto_replies for delete to authenticated using (owner_id = (select auth.uid()));

grant select on public.documents to authenticated;
create policy "lire ses documents" on public.documents for select to authenticated using (owner_id = (select auth.uid()));

-- L'historique complet est réservé aux formules payantes. En formule FREE, seules les
-- conversations transmises à un humain restent lisibles : une demande de contact n'est jamais perdue.
grant select, delete, update (status) on public.conversations to authenticated;
create policy "lire ses conversations" on public.conversations for select to authenticated using (
  owner_id = (select auth.uid()) and (handoff_at is not null or (select public.my_plan_has_history())));
create policy "changer le statut" on public.conversations for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "supprimer ses conversations" on public.conversations for delete to authenticated using (owner_id = (select auth.uid()));

grant select on public.messages to authenticated;
create policy "lire ses messages" on public.messages for select to authenticated using (
  owner_id = (select auth.uid())
  and exists (select 1 from public.conversations c where c.id = conversation_id)); -- RLS de conversations

-- admins, document_chunks, error_logs, rate_limits : aucune règle, donc serveur uniquement.

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.my_plan(), public.my_plan_has_history(), public.current_period(),
  public.dashboard_stats(int, uuid), public.unanswered_questions(int),
  public.search_conversations(text, text, uuid, date, date, int, int) to authenticated;
-- fr_tsv sert à une colonne générée : évaluée avec les droits de qui écrit (service_role).

-- ---------------------------------------------------------------- Fichiers
-- Aucune règle d'écriture : les envois passent par des URL signées émises par le serveur.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('documents', 'documents', false, 10485760, array['application/pdf']),
  ('logos', 'logos', true, 1048576, array['image/png', 'image/jpeg', 'image/webp']);
